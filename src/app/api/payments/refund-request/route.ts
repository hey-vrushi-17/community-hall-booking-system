import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { isSupabaseConfigured, rethrowNextControlFlowError } from '@/lib/supabase/config';
import { createClient } from '@/lib/supabase/server';
import { bookingStore, getBookingById } from '@/lib/services/booking-store';
import { getHallById } from '@/lib/services/hall-service';
import { getPaymentForBooking } from '@/lib/services/payment-store';
import { createInAppNotification } from '@/lib/services/in-app-notification-service';

const refundRequestSchema = z.object({
  bookingId: z.string().trim().min(1),
  reason: z.string().trim().min(5, 'Please provide a brief reason for your refund request.').max(500),
});

export async function POST(request: NextRequest) {
  try {
    if (!isSupabaseConfigured()) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    }
    const supabase = await createClient();
    const { data: authData } = supabase ? await supabase.auth.getUser() : { data: { user: null } };
    const user = authData?.user;
    if (!user || !user.email) {
      return NextResponse.json({ error: 'Please sign in to request a refund.' }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const parsed = refundRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid refund request.' },
        { status: 422 }
      );
    }

    const booking = await getBookingById(parsed.data.bookingId);
    if (!booking) {
      return NextResponse.json({ error: 'Booking not found.' }, { status: 404 });
    }

    const isOwner =
      (booking.userId && booking.userId === user.id) ||
      booking.requesterEmail.toLowerCase() === user.email.toLowerCase();
    if (!isOwner) {
      return NextResponse.json(
        { error: 'Forbidden: Only the booking owner can request a refund.' },
        { status: 403 }
      );
    }

    const hall = await getHallById(booking.hallId);
    const payment = await getPaymentForBooking(booking, hall);
    const refundableRemaining = payment.amountPaid - payment.refundedAmount;

    if (refundableRemaining <= 0) {
      return NextResponse.json(
        { error: 'No refundable payment balance is available for this booking.' },
        { status: 422 }
      );
    }

    await bookingStore.recordAuditEvent({
      actorId: user.id,
      actorEmail: user.email,
      action: 'PAYMENT_REFUND_REQUESTED',
      entityType: 'Payment',
      entityId: booking.id,
      summary: `Customer requested refund of up to Rs. ${refundableRemaining.toLocaleString('en-IN')} for ${booking.referenceNumber}: ${parsed.data.reason}`,
      metadata: {
        bookingReference: booking.referenceNumber,
        refundableRemaining,
        reason: parsed.data.reason,
      },
    });

    await createInAppNotification({
      eventKey: `refund-req:${booking.id}:${Date.now()}`,
      recipientUserId: null,
      recipientRole: 'ADMIN',
      notificationType: 'ADMIN_NEW_BOOKING_REQUEST',
      title: 'Refund Request Submitted',
      message: `${booking.referenceNumber} requested a refund review (up to Rs. ${refundableRemaining.toLocaleString('en-IN')}).`,
      linkHref: '/admin/payments',
      bookingId: booking.id,
      referenceNumber: booking.referenceNumber,
    }).catch(() => undefined);

    return NextResponse.json(
      {
        success: true,
        message: `Refund request submitted for ${booking.referenceNumber}. An administrator will review your request.`,
      },
      { status: 201 }
    );
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    return NextResponse.json({ error: 'Failed to submit refund request.' }, { status: 500 });
  }
}
