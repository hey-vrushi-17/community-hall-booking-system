import { NextRequest, NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/auth/admin-auth';
import { bookingStore, getBookingById } from '@/lib/services/booking-store';
import { sendBookingNotificationEmail } from '@/lib/services/email-service';

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getAdminSession();
    if (!session.isAuthenticated || !session.user) {
      return NextResponse.json(
        { error: 'Unauthorized: Administrator permissions required.' },
        { status: 403 }
      );
    }

    const { id } = await context.params;
    const booking = await getBookingById(id);
    if (!booking) {
      return NextResponse.json(
        { error: `Booking request with ID "${id}" was not found.` },
        { status: 404 }
      );
    }

    if (booking.status !== 'APPROVED' && booking.status !== 'REJECTED') {
      return NextResponse.json(
        { error: 'Only approved or declined bookings can have decision emails resent.' },
        { status: 422 }
      );
    }

    const event = booking.status === 'APPROVED' ? 'APPROVED' : 'DECLINED';
    const emailResult = await sendBookingNotificationEmail(
      event,
      booking,
      booking.decisionNotes || undefined
    );

    if (!emailResult.sent) {
      try {
        await bookingStore.recordAuditEvent({
          actorId: session.user.id || null,
          actorEmail: session.user.email,
          action: 'EMAIL_DELIVERY_FAILED',
          entityType: 'Booking',
          entityId: booking.id,
          summary: `Resend ${event.toLowerCase()} email failed for ${booking.referenceNumber} (${emailResult.reason || 'UNKNOWN_ERROR'})`,
          metadata: {
            event,
            reason: emailResult.reason || 'UNKNOWN_ERROR',
            provider: emailResult.provider || null,
          },
        });
      } catch {
        // Non-blocking
      }

      return NextResponse.json(
        {
          success: false,
          emailNotification: emailResult,
          error: `Email delivery failed (${emailResult.reason || 'check server email credentials'}). The booking remains ${booking.status}.`,
        },
        { status: 502 }
      );
    }

    try {
      await bookingStore.recordAuditEvent({
        actorId: session.user.id || null,
        actorEmail: session.user.email,
        action: 'EMAIL_DELIVERY_RESENT',
        entityType: 'Booking',
        entityId: booking.id,
        summary: `Resent ${event.toLowerCase()} email for ${booking.referenceNumber}`,
        metadata: {
          event,
          provider: emailResult.provider || null,
        },
      });
    } catch {
      // Non-blocking
    }

    return NextResponse.json({
      success: true,
      emailNotification: emailResult,
      message: `Notification email resent for ${booking.referenceNumber}.`,
    });
  } catch (err: unknown) {
    console.error('Resend booking email error:', err);
    return NextResponse.json(
      { error: 'An unexpected server error occurred while resending the email.' },
      { status: 500 }
    );
  }
}
