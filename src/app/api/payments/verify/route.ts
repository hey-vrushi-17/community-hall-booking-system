import { NextRequest, NextResponse } from 'next/server';
import Stripe from 'stripe';
import { createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured, rethrowNextControlFlowError } from '@/lib/supabase/config';
import { getBookingById } from '@/lib/services/booking-store';
import { getHallById } from '@/lib/services/hall-service';
import { confirmProviderPayment } from '@/lib/services/payment-store';
import { sendBookingReceiptEmail } from '@/lib/services/email-service';
import {
  fetchRazorpayOrder,
  isRazorpayConfigured,
  verifyRazorpayPaymentSignature,
} from '@/lib/services/razorpay-service';

export async function POST(request: NextRequest) {
  try {
    const razorpayReady = isRazorpayConfigured();
    const stripeKey = process.env.STRIPE_SECRET_KEY?.trim();
    if (!razorpayReady && !stripeKey) {
      return NextResponse.json(
        { error: 'Payment provider is not configured on the server.' },
        { status: 503 }
      );
    }

    if (isSupabaseConfigured()) {
      const supabase = await createClient();
      const { data: authData } = supabase ? await supabase.auth.getUser() : { data: { user: null } };
      if (!authData?.user) {
        return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
      }
    }

    const body = await request.json().catch(() => ({}));

    if (body.provider === 'razorpay' && razorpayReady) {
      const bookingId = typeof body.bookingId === 'string' ? body.bookingId.trim() : '';
      const orderId = typeof body.razorpayOrderId === 'string' ? body.razorpayOrderId.trim() : '';
      const paymentId = typeof body.razorpayPaymentId === 'string' ? body.razorpayPaymentId.trim() : '';
      const signature = typeof body.razorpaySignature === 'string' ? body.razorpaySignature.trim() : '';

      if (!bookingId || !orderId || !paymentId || !signature) {
        return NextResponse.json(
          { error: 'Missing Razorpay verification fields.' },
          { status: 422 }
        );
      }

      const validSig = verifyRazorpayPaymentSignature({ orderId, paymentId, signature });
      if (!validSig) {
        return NextResponse.json(
          { confirmed: false, error: 'Invalid Razorpay payment signature.' },
          { status: 400 }
        );
      }

      const booking = await getBookingById(bookingId);
      if (!booking) {
        return NextResponse.json({ error: 'Booking not found.' }, { status: 404 });
      }

      const order = await fetchRazorpayOrder(orderId);
      const paidRupees = Math.round(order.amount / 100);
      const hall = await getHallById(booking.hallId);

      const { record, newlyConfirmed } = await confirmProviderPayment({
        booking,
        hall,
        paidDelta: paidRupees,
        paymentIntentId: paymentId,
        sessionId: orderId,
        paymentMethod: 'Razorpay Online (INR)',
        provider: 'razorpay',
      });

      if (newlyConfirmed) {
        await sendBookingReceiptEmail(booking, hall, undefined, record);
      }

      return NextResponse.json({
        confirmed: true,
        payment: record,
        message: `Razorpay payment of ₹${paidRupees.toLocaleString('en-IN')} confirmed for ${booking.referenceNumber}.`,
      });
    }

    const sessionId = typeof body.sessionId === 'string' ? body.sessionId.trim() : '';
    if (!sessionId || !stripeKey) {
      return NextResponse.json({ error: 'sessionId is required.' }, { status: 422 });
    }

    const stripe = new Stripe(stripeKey);
    const session = await stripe.checkout.sessions.retrieve(sessionId);

    // Strictly mark paid ONLY after Stripe confirms payment_status === 'paid'
    if (session.payment_status !== 'paid') {
      return NextResponse.json(
        {
          confirmed: false,
          paymentStatus: session.payment_status,
          error: 'Transaction has not been confirmed as paid by the payment provider.',
        },
        { status: 402 }
      );
    }

    const bookingId = session.metadata?.bookingId;
    if (!bookingId) {
      return NextResponse.json({ error: 'Missing booking metadata on session.' }, { status: 400 });
    }

    const booking = await getBookingById(bookingId);
    if (!booking) {
      return NextResponse.json({ error: 'Booking not found.' }, { status: 404 });
    }

    const hall = await getHallById(booking.hallId);
    const paidRupees = session.amount_total ? Math.round(session.amount_total / 100) : 0;
    const paymentIntentId =
      typeof session.payment_intent === 'string'
        ? session.payment_intent
        : session.payment_intent?.id || session.id;

    const { record, newlyConfirmed } = await confirmProviderPayment({
      booking,
      hall,
      paidDelta: paidRupees,
      paymentIntentId,
      sessionId: session.id,
      paymentMethod: session.payment_method_types?.[0]?.toUpperCase() || 'Stripe Card / Online',
    });

    if (newlyConfirmed) {
      await sendBookingReceiptEmail(booking, hall, undefined, record);
    }

    return NextResponse.json({
      confirmed: true,
      payment: record,
      message: `Payment of ₹${paidRupees.toLocaleString('en-IN')} confirmed for ${booking.referenceNumber}.`,
    });
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    console.error('Payment verification error:', err);
    return NextResponse.json({ error: 'Unable to verify payment with provider.' }, { status: 500 });
  }
}
