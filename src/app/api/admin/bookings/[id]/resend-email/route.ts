import { NextRequest, NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/auth/admin-auth';
import { bookingStore, getBookingById } from '@/lib/services/booking-store';
import { getHallById } from '@/lib/services/hall-service';
import {
  sendBookingNotificationEmail,
  sendBookingReceiptEmail,
} from '@/lib/services/email-service';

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

    if (booking.status === 'CANCELLED') {
      return NextResponse.json(
        { error: 'Cancelled bookings cannot have receipts resent.' },
        { status: 422 }
      );
    }

    const event =
      booking.status === 'APPROVED'
        ? 'APPROVED_RECEIPT'
        : booking.status === 'PENDING'
        ? 'PENDING_RECEIPT'
        : 'DECLINED';

    const hall = await getHallById(booking.hallId);
    const emailResult =
      booking.status === 'REJECTED'
        ? await sendBookingNotificationEmail('DECLINED', booking, booking.decisionNotes || undefined)
        : await sendBookingReceiptEmail(booking, hall, booking.decisionNotes || undefined);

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

      const friendlyError =
        emailResult.reason === 'EMAIL_NOT_CONFIGURED'
          ? `Email service is not configured. Add RESEND_API_KEY (or SMTP_HOST, SMTP_USER, SMTP_PASS) and EMAIL_FROM to your server environment variables, then redeploy. The booking remains ${booking.status}.`
          : `Email delivery failed (${emailResult.reason || 'provider error'}). The booking remains ${booking.status}.`;

      return NextResponse.json(
        {
          success: false,
          emailNotification: emailResult,
          error: friendlyError,
        },
        { status: emailResult.reason === 'EMAIL_NOT_CONFIGURED' ? 503 : 502 }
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
