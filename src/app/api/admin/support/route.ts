import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getAdminSession } from '@/lib/auth/admin-auth';
import { rethrowNextControlFlowError } from '@/lib/supabase/config';
import {
  listAllSupportTickets,
  respondToSupportTicket,
} from '@/lib/services/support-store';
import { sendSupportReplyEmail } from '@/lib/services/email-service';

const updateSchema = z.object({
  id: z.string().trim().min(1),
  status: z.enum(['OPEN', 'IN_REVIEW', 'RESOLVED']),
  staffResponse: z.string().trim().min(2, 'Please enter a response message').max(2000),
});

export async function GET() {
  try {
    const session = await getAdminSession();
    if (!session.isAuthenticated || !session.user) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 403 });
    }

    const tickets = await listAllSupportTickets();
    return NextResponse.json({ tickets }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    return NextResponse.json({ error: 'Failed to load support tickets.' }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const session = await getAdminSession();
    if (!session.isAuthenticated || !session.user) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 403 });
    }

    const body = await request.json().catch(() => ({}));
    const parsed = updateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid support update.' },
        { status: 422 }
      );
    }

    const ticket = await respondToSupportTicket({
      id: parsed.data.id,
      status: parsed.data.status,
      staffResponse: parsed.data.staffResponse,
      staffEmail: session.user.email,
    });

    const emailNotification = await sendSupportReplyEmail(ticket).catch(() => ({
      sent: false,
      reason: 'EMAIL_DISPATCH_ERROR',
    }));

    return NextResponse.json({ success: true, ticket, emailNotification });
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    const message = err instanceof Error ? err.message : 'Failed to update support ticket.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
