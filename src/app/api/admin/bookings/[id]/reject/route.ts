import { NextRequest, NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/auth/admin-auth';
import { rejectBooking, getBookingById } from '@/lib/services/booking-store';
import { getHallById } from '@/lib/services/hall-service';
import {
  sendBookingNotificationEmail,
  sendWaitlistSlotOpenEmail,
} from '@/lib/services/email-service';
import { notifyNextWaitlistForOpenedSlot } from '@/lib/services/waitlist-store';
import { notifyCustomerBookingRejected } from '@/lib/services/in-app-notification-service';

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getAdminSession();
    if (!session.isAuthenticated || !session.user) {
      return NextResponse.json(
        { error: 'Unauthorized: Administrator or Staff permissions required.' },
        { status: 403 }
      );
    }

    const { id } = await context.params;
    const body = await request.json().catch(() => ({}));
    const decisionNotes = typeof body.decisionNotes === 'string' ? body.decisionNotes.trim() : '';

    if (decisionNotes.length < 3) {
      return NextResponse.json(
        { error: 'Please provide a brief rejection reason (at least 3 characters).' },
        { status: 422 }
      );
    }

    const booking = await getBookingById(id);
    if (!booking) {
      return NextResponse.json(
        { error: `Booking request with ID "${id}" was not found.` },
        { status: 404 }
      );
    }

    const result = await rejectBooking(
      id,
      session.user.email,
      decisionNotes,
      session.user.id
    );

    if (!result.success) {
      return NextResponse.json(
        { error: result.error || 'Failed to update booking status.' },
        { status: 400 }
      );
    }

    if (result.booking && result.booking.status === 'REJECTED') {
      await notifyCustomerBookingRejected(result.booking, decisionNotes).catch(() => undefined);
    }

    const emailResult =
      result.booking && result.booking.status === 'REJECTED'
        ? await sendBookingNotificationEmail('DECLINED', result.booking, decisionNotes)
        : { sent: false, reason: 'BOOKING_NOT_REJECTED' };

    if (booking.status === 'APPROVED') {
      try {
        const nextWaitlist = await notifyNextWaitlistForOpenedSlot({
          hallId: booking.hallId,
          startTimeIso: booking.startTime,
          endTimeIso: booking.endTime,
        });
        if (nextWaitlist) {
          const hall = await getHallById(booking.hallId);
          await sendWaitlistSlotOpenEmail({
            entry: nextWaitlist,
            hallSlug: hall?.slug,
          });
        }
      } catch {
        // Non-blocking
      }
    }

    return NextResponse.json({
      success: true,
      booking: result.booking,
      emailNotification: emailResult,
      message: `Booking request ${booking.referenceNumber} has been declined.`,
    });
  } catch (err: unknown) {
    console.error('Admin rejection error:', err);
    return NextResponse.json(
      { error: 'An unexpected server error occurred during booking rejection.' },
      { status: 500 }
    );
  }
}
