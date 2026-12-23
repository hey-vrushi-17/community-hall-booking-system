import { NextRequest, NextResponse } from 'next/server';
import Stripe from 'stripe';
import { requireAdminOnly } from '@/lib/auth/admin-auth';
import { getBookingById } from '@/lib/services/booking-store';
import { getHallById } from '@/lib/services/hall-service';
import { getPaymentForBooking, recordProviderRefund } from '@/lib/services/payment-store';
import { sendBookingReceiptEmail } from '@/lib/services/email-service';
import { isRazorpayConfigured, issueRazorpayRefund } from '@/lib/services/razorpay-service';

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireAdminOnly();
    if (!session.isAuthenticated || !session.user) {
      return NextResponse.json(
        { error: 'Unauthorized: Administrator permissions required.' },
        { status: 403 }
      );
    }

    const razorpayReady = isRazorpayConfigured();
    const stripeKey = process.env.STRIPE_SECRET_KEY?.trim();
    if (!razorpayReady && !stripeKey) {
      return NextResponse.json(
        { error: 'Payment provider is not configured (RAZORPAY_KEY_SECRET or STRIPE_SECRET_KEY missing).' },
        { status: 503 }
      );
    }

    const { id } = await context.params;
    const body = await request.json().catch(() => ({}));
    const amount = Number(body.amount);
    const reason =
      typeof body.reason === 'string' && body.reason.trim().length >= 3
        ? body.reason.trim()
        : 'Refund issued by facility administration';

    const booking = await getBookingById(id);
    if (!booking) {
      return NextResponse.json({ error: 'Booking not found.' }, { status: 404 });
    }

    const hall = await getHallById(booking.hallId);
    const payment = await getPaymentForBooking(booking, hall);
    const refundableRemaining = payment.amountPaid - payment.refundedAmount;

    if (refundableRemaining <= 0 || !payment.providerPaymentIntentId) {
      return NextResponse.json(
        { error: 'No confirmed online payment balance available to refund.' },
        { status: 422 }
      );
    }

    const refundAmount = Number.isFinite(amount) && amount > 0 ? amount : refundableRemaining;
    if (refundAmount > refundableRemaining) {
      return NextResponse.json(
        { error: `Refund amount exceeds refundable balance (₹${refundableRemaining}).` },
        { status: 422 }
      );
    }

    let refundId = '';
    const provider: 'razorpay' | 'stripe' =
      payment.provider === 'razorpay' || (razorpayReady && !stripeKey) ? 'razorpay' : 'stripe';

    if (provider === 'razorpay') {
      const rzpRefund = await issueRazorpayRefund({
        paymentId: payment.providerPaymentIntentId,
        amountPaise: Math.round(refundAmount * 100),
        notes: {
          bookingId: booking.id,
          bookingReference: booking.referenceNumber,
          adminReason: reason,
        },
      });
      refundId = rzpRefund.id;
    } else {
      const stripe = new Stripe(stripeKey!);
      const refund = await stripe.refunds.create({
        payment_intent: payment.providerPaymentIntentId,
        amount: Math.round(refundAmount * 100),
        reason: 'requested_by_customer',
        metadata: {
          bookingId: booking.id,
          bookingReference: booking.referenceNumber,
          adminReason: reason,
        },
      });
      refundId = refund.id;
    }

    const updatedPayment = await recordProviderRefund({
      booking,
      hall,
      refundAmount,
      refundId,
      reason,
      actorEmail: session.user.email,
      provider,
    });

    await sendBookingReceiptEmail(
      booking,
      hall,
      `Refund processed: ₹${refundAmount.toLocaleString('en-IN')} (${reason})`,
      updatedPayment
    );

    return NextResponse.json({
      success: true,
      payment: updatedPayment,
      refundId,
      message: `Refund of ₹${refundAmount.toLocaleString('en-IN')} processed for ${booking.referenceNumber}.`,
    });
  } catch (err: unknown) {
    console.error('Admin refund error:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to process refund.' },
      { status: 500 }
    );
  }
}
