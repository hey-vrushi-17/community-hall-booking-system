import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { getAdminSession } from '@/lib/auth/admin-auth';
import { isSupabaseConfigured, rethrowNextControlFlowError } from '@/lib/supabase/config';
import { getBookingByReference } from '@/lib/services/booking-store';
import {
  createSupportTicket,
  getSupportTicketByReference,
  getSupportTicketsForUser,
} from '@/lib/services/support-store';

const createTicketSchema = z.object({
  bookingReference: z.string().trim().optional(),
  requesterName: z.string().trim().min(2, 'Full name is required').max(120),
  requesterEmail: z.string().trim().email('Valid email address is required'),
  category: z.enum([
    'BOOKING_CHANGE',
    'PAYMENT_REFUND',
    'ACCESSIBILITY_SETUP',
    'TECHNICAL',
    'OTHER',
  ]),
  subject: z.string().trim().min(3, 'Subject is required').max(160),
  message: z.string().trim().min(10, 'Please describe your question (min 10 characters)').max(2000),
});

export async function GET(request: NextRequest) {
  try {
    const searchParams = new URL(request.url).searchParams;
    const ref = searchParams.get('ref')?.trim();
    const verifyEmail = searchParams.get('email')?.trim().toLowerCase();
    const userOnly = searchParams.get('userOnly') === 'true';

    let userId: string | null = null;
    let userEmail: string | null = null;
    if (isSupabaseConfigured()) {
      const supabase = await createClient();
      const { data: authData } = supabase
        ? await supabase.auth.getUser()
        : { data: { user: null } };
      userId = authData?.user?.id || null;
      userEmail = authData?.user?.email?.toLowerCase() || null;
    }

    if (userOnly) {
      if (!userId) {
        return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
      }
      const tickets = await getSupportTicketsForUser(userId, userEmail);
      return NextResponse.json({ tickets }, { headers: { 'Cache-Control': 'no-store' } });
    }

    if (!ref) {
      return NextResponse.json({ error: 'Ticket reference is required.' }, { status: 400 });
    }

    const ticket = await getSupportTicketByReference(ref);
    if (!ticket) {
      return NextResponse.json(
        { error: `No support ticket found matching "${ref}".` },
        { status: 404 }
      );
    }

    const adminSession = await getAdminSession();
    const isAdmin = Boolean(adminSession.isAuthenticated && adminSession.user);
    const isOwnerByAuth = Boolean(
      (userId && ticket.userId && userId === ticket.userId) ||
        (userEmail && userEmail === ticket.requesterEmail.toLowerCase())
    );
    const isOwnerByEmail = Boolean(
      verifyEmail && verifyEmail === ticket.requesterEmail.toLowerCase()
    );
    const isAuthorizedViewer = isAdmin || isOwnerByAuth || isOwnerByEmail;

    if (!isAuthorizedViewer) {
      return NextResponse.json(
        {
          isAuthorizedViewer: false,
          ticket: {
            id: ticket.id,
            ticketReference: ticket.ticketReference,
            category: ticket.category,
            status: ticket.status,
            createdAt: ticket.createdAt,
            updatedAt: ticket.updatedAt,
            respondedAt: ticket.respondedAt,
          },
        },
        { headers: { 'Cache-Control': 'no-store' } }
      );
    }

    let linkedBooking: {
      referenceNumber: string;
      hallName?: string;
      eventName: string;
      status: string;
      startTime: string;
      endTime: string;
    } | null = null;

    if (ticket.bookingReference) {
      const b = await getBookingByReference(ticket.bookingReference);
      if (b) {
        const canViewLinkedBooking =
          isAdmin ||
          Boolean(userId && b.userId && userId === b.userId) ||
          Boolean(userEmail && userEmail === b.requesterEmail.toLowerCase()) ||
          Boolean(verifyEmail && verifyEmail === b.requesterEmail.toLowerCase());

        if (canViewLinkedBooking) {
          linkedBooking = {
            referenceNumber: b.referenceNumber,
            hallName: b.hallName,
            eventName: b.eventName,
            status: b.status,
            startTime: b.startTime,
            endTime: b.endTime,
          };
        }
      }
    }

    return NextResponse.json(
      {
        isAuthorizedViewer: true,
        ticket,
        linkedBooking,
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    return NextResponse.json({ error: 'Failed to load support ticket.' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const parsed = createTicketSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid support request details.' },
        { status: 422 }
      );
    }

    let userId: string | null = null;
    if (isSupabaseConfigured()) {
      const supabase = await createClient();
      const { data: authData } = supabase
        ? await supabase.auth.getUser()
        : { data: { user: null } };
      userId = authData?.user?.id || null;
    }

    const ticket = await createSupportTicket({
      ...parsed.data,
      userId,
    });

    return NextResponse.json({ success: true, ticket }, { status: 201 });
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    const message = err instanceof Error ? err.message : 'Failed to submit support request.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
