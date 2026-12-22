import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { canAccessHall, getAdminSession } from '@/lib/auth/admin-auth';
import { rethrowNextControlFlowError } from '@/lib/supabase/config';
import {
  checkOutBooking,
  completeEventAndInspect,
  listApprovedBookingsWithCheckIn,
  lookupBookingForCheckIn,
  markBookingCheckedIn,
  toggleFollowUpTask,
} from '@/lib/services/checkin-store';
import { getBookingByReference } from '@/lib/services/booking-store';
import { sendFeedbackInvitationEmail } from '@/lib/services/email-service';
import { redactBookingCustomerContact } from '@/lib/services/staff-service';

const followUpTaskSchema = z.object({
  id: z.string().min(1),
  title: z.string().trim().min(1),
  assignee: z.string().trim().optional(),
  dueDate: z.string().trim().optional(),
  completed: z.boolean(),
  completedAt: z.string().nullable().optional(),
});

const postSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('CHECK_IN'),
    referenceNumber: z.string().trim().min(1),
    verifiedVia: z.enum(['REFERENCE', 'QR_CODE', 'LIST']).default('REFERENCE'),
    notes: z.string().trim().optional(),
  }),
  z.object({
    action: z.literal('CHECK_OUT'),
    referenceNumber: z.string().trim().min(1),
    notes: z.string().trim().optional(),
  }),
  z.object({
    action: z.literal('COMPLETE_INSPECT'),
    referenceNumber: z.string().trim().min(1),
    hallInspected: z.boolean(),
    inspectionSummary: z.string().trim().optional(),
    followUpTasks: z.array(followUpTaskSchema).default([]),
  }),
  z.object({
    action: z.literal('TOGGLE_TASK'),
    referenceNumber: z.string().trim().min(1),
    taskId: z.string().trim().min(1),
    completed: z.boolean(),
  }),
]);

export async function GET(request: NextRequest) {
  try {
    const session = await getAdminSession();
    if (!session.isAuthenticated || !session.user) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 403 });
    }

    const query = new URL(request.url).searchParams.get('q')?.trim();
    if (query) {
      const result = await lookupBookingForCheckIn(query);
      if (!result) {
        return NextResponse.json(
          { error: 'No booking found matching that reference or QR code.' },
          { status: 404 }
        );
      }
      if (!canAccessHall(session.user, result.booking.hallId)) {
        return NextResponse.json(
          { error: 'Forbidden: You are not assigned to this hall.' },
          { status: 403 }
        );
      }
      if (session.user.role === 'STAFF') {
        return NextResponse.json(
          {
            ...result,
            booking: redactBookingCustomerContact(result.booking),
            checkIn: { ...result.checkIn, requesterEmail: 'Protected' },
          },
          { headers: { 'Cache-Control': 'no-store' } }
        );
      }
      return NextResponse.json(result, { headers: { 'Cache-Control': 'no-store' } });
    }

    const allItems = await listApprovedBookingsWithCheckIn();
    const items =
      session.user.role === 'STAFF'
        ? allItems
            .filter((item) => canAccessHall(session.user, item.booking.hallId))
            .map((item) => ({
              booking: redactBookingCustomerContact(item.booking),
              checkIn: { ...item.checkIn, requesterEmail: 'Protected' },
            }))
        : allItems;
    return NextResponse.json({ items }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    console.error('Check-in GET error:', err);
    return NextResponse.json({ error: 'Failed to load check-in records.' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getAdminSession();
    if (!session.isAuthenticated || !session.user) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 403 });
    }

    const body = await request.json().catch(() => ({}));
    const parsed = postSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid check-in request.' },
        { status: 422 }
      );
    }

    const staffEmail = session.user.email;
    const payload = parsed.data;

    if (session.user.role === 'STAFF') {
      const targetBooking = await getBookingByReference(payload.referenceNumber);
      if (targetBooking && !canAccessHall(session.user, targetBooking.hallId)) {
        return NextResponse.json(
          { error: 'Forbidden: You are not assigned to this hall.' },
          { status: 403 }
        );
      }
    }

    if (payload.action === 'CHECK_IN') {
      const record = await markBookingCheckedIn({
        referenceNumber: payload.referenceNumber,
        verifiedVia: payload.verifiedVia,
        staffEmail,
        notes: payload.notes,
      });
      return NextResponse.json({ success: true, checkIn: record });
    }

    if (payload.action === 'CHECK_OUT') {
      const record = await checkOutBooking({
        referenceNumber: payload.referenceNumber,
        staffEmail,
        notes: payload.notes,
      });
      return NextResponse.json({ success: true, checkIn: record });
    }

    if (payload.action === 'COMPLETE_INSPECT') {
      const record = await completeEventAndInspect({
        referenceNumber: payload.referenceNumber,
        staffEmail,
        hallInspected: payload.hallInspected,
        inspectionSummary: payload.inspectionSummary,
        followUpTasks: payload.followUpTasks,
      });

      let feedbackInviteSent = false;
      try {
        const booking = await getBookingByReference(payload.referenceNumber);
        if (booking) {
          const emailRes = await sendFeedbackInvitationEmail({ booking });
          feedbackInviteSent = emailRes.sent;
        }
      } catch {
        // Non-blocking
      }

      return NextResponse.json({ success: true, checkIn: record, feedbackInviteSent });
    }

    const record = await toggleFollowUpTask({
      referenceNumber: payload.referenceNumber,
      taskId: payload.taskId,
      completed: payload.completed,
      staffEmail,
    });
    return NextResponse.json({ success: true, checkIn: record });
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    const message = err instanceof Error ? err.message : 'Check-in operation failed.';
    const status =
      message.includes('Duplicate check-in') ||
      message.includes('Duplicate check-out') ||
      message.includes('window') ||
      message.includes('not open yet')
        ? 409
        : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
