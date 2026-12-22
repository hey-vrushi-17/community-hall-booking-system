import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAdminOnly } from '@/lib/auth/admin-auth';
import { rethrowNextControlFlowError } from '@/lib/supabase/config';
import {
  getBookingChangeHistory,
  listCancellationRequests,
  reviewCancellationRequest,
} from '@/lib/services/cancellation-request-store';
import {
  notifyCustomerBookingCancelledByAdmin,
  notifyCustomerBookingChangedByAdmin,
  notifyCustomerWaitlistSlotOpen,
} from '@/lib/services/in-app-notification-service';
import { notifyNextWaitlistForOpenedSlot } from '@/lib/services/waitlist-store';
import { sendWaitlistSlotOpenEmail } from '@/lib/services/email-service';
import { getHallById } from '@/lib/services/hall-service';

const reviewSchema = z.object({
  requestId: z.string().trim().min(1),
  decision: z.enum(['APPROVED', 'REJECTED']),
  decisionNotes: z.string().trim().max(500).optional(),
});

export async function GET(request: NextRequest) {
  try {
    const session = await requireAdminOnly();
    if (!session.isAuthenticated || !session.user) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 403 });
    }

    const bookingId = new URL(request.url).searchParams.get('bookingId')?.trim() || undefined;
    const [requests, changeHistory] = await Promise.all([
      listCancellationRequests(),
      getBookingChangeHistory(bookingId),
    ]);

    return NextResponse.json(
      { requests, changeHistory },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    return NextResponse.json({ error: 'Failed to load cancellation requests.' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await requireAdminOnly();
    if (!session.isAuthenticated || !session.user) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 403 });
    }

    const body = await request.json().catch(() => ({}));
    const parsed = reviewSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid cancellation review request.' },
        { status: 422 }
      );
    }

    const result = await reviewCancellationRequest({
      requestId: parsed.data.requestId,
      decision: parsed.data.decision,
      actorEmail: session.user.email,
      actorId: session.user.id,
      decisionNotes: parsed.data.decisionNotes,
    });

    if (!result.success || !result.request) {
      return NextResponse.json(
        { error: result.error || 'Unable to process cancellation decision.' },
        { status: result.statusCode || 400 }
      );
    }

    if (result.booking) {
      if (parsed.data.decision === 'APPROVED') {
        await notifyCustomerBookingCancelledByAdmin(
          result.booking,
          result.request.decisionNotes || undefined
        ).catch(() => undefined);

        try {
          const nextWaitlist = await notifyNextWaitlistForOpenedSlot({
            hallId: result.booking.hallId,
            startTimeIso: result.booking.startTime,
            endTimeIso: result.booking.endTime,
          });
          if (nextWaitlist) {
            await notifyCustomerWaitlistSlotOpen(nextWaitlist).catch(() => undefined);
            const hall = await getHallById(result.booking.hallId);
            await sendWaitlistSlotOpenEmail({
              entry: nextWaitlist,
              hallSlug: hall?.slug,
            }).catch(() => undefined);
          }
        } catch {
          // Non-blocking waitlist notification
        }
      } else {
        await notifyCustomerBookingChangedByAdmin(
          result.booking,
          `cancellation-rejected-${result.request.id}`,
          `Cancellation request (${result.request.requestReference}) was declined. Your approved reservation remains active.`
        ).catch(() => undefined);
      }
    }

    return NextResponse.json({
      success: true,
      request: result.request,
      booking: result.booking,
      message:
        parsed.data.decision === 'APPROVED'
          ? `Cancellation ${result.request.requestReference} approved and slot released.`
          : `Cancellation ${result.request.requestReference} declined; booking remains approved.`,
    });
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    return NextResponse.json(
      { error: 'Unexpected error while reviewing cancellation request.' },
      { status: 500 }
    );
  }
}
