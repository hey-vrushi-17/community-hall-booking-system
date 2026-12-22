import { NextRequest, NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/auth/admin-auth';
import {
  approveBookingWithConcurrencyCheck,
  bookingStore,
  getBookingById,
} from '@/lib/services/booking-store';
import { getHallById } from '@/lib/services/hall-service';
import { sendBookingReceiptEmail } from '@/lib/services/email-service';
import { notifyCustomerBookingApproved } from '@/lib/services/in-app-notification-service';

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
    const decisionNotes =
      typeof body.decisionNotes === 'string' && body.decisionNotes.trim()
        ? body.decisionNotes.trim()
        : 'Approved by municipal facility administrator.';

    const booking = await getBookingById(id);
    if (!booking) {
      return NextResponse.json(
        { error: `Booking request with ID "${id}" was not found.` },
        { status: 404 }
      );
    }

    const result = await approveBookingWithConcurrencyCheck(
      id,
      session.user.email,
      decisionNotes,
      session.user.id
    );

    if (!result.success) {
      return NextResponse.json(
        {
          error: result.error || 'Cannot approve booking: A scheduling conflict was detected.',
          details:
            'Another event or maintenance window occupies this facility time slot. Approval was blocked to prevent double-booking.',
        },
        { status: 409 }
      );
    }

    const hall = result.booking ? await getHallById(result.booking.hallId) : null;
    if (result.booking && result.booking.status === 'APPROVED') {
      await notifyCustomerBookingApproved(result.booking).catch(() => undefined);
    }
    const emailResult =
      result.booking && result.booking.status === 'APPROVED'
        ? await sendBookingReceiptEmail(result.booking, hall, decisionNotes)
        : { sent: false, reason: 'BOOKING_NOT_APPROVED' };

    if (result.booking && !emailResult.sent) {
      try {
        await bookingStore.recordAuditEvent({
          actorId: session.user.id || null,
          actorEmail: session.user.email,
          action: 'EMAIL_DELIVERY_FAILED',
          entityType: 'Booking',
          entityId: result.booking.id,
          summary: `Approval email delivery failed for ${result.booking.referenceNumber} (${emailResult.reason || 'UNKNOWN_ERROR'})`,
          metadata: {
            event: 'APPROVED',
            reason: emailResult.reason || 'UNKNOWN_ERROR',
            provider: emailResult.provider || null,
          },
        });
      } catch {
        // Non-blocking: booking remains approved
      }
    }

    return NextResponse.json({
      success: true,
      booking: result.booking,
      emailNotification: emailResult,
      message: emailResult.sent
        ? `Booking request ${booking.referenceNumber} approved and confirmation email sent.`
        : emailResult.reason === 'EMAIL_NOT_CONFIGURED'
        ? `Booking request ${booking.referenceNumber} approved. Email not sent because RESEND_API_KEY / SMTP credentials are not configured on the server.`
        : `Booking request ${booking.referenceNumber} approved, but email delivery failed (${emailResult.reason || 'error'}).`,
    });
  } catch (err: unknown) {
    console.error('Admin approval error:', err);
    return NextResponse.json(
      { error: 'An unexpected server error occurred during booking approval.' },
      { status: 500 }
    );
  }
}
