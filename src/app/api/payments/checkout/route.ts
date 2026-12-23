import { NextRequest, NextResponse } from 'next/server';
import Stripe from 'stripe';
import { createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured, rethrowNextControlFlowError } from '@/lib/supabase/config';
import { getBookingById } from '@/lib/services/booking-store';
import { getHallById } from '@/lib/services/hall-service';
import { getPaymentForBooking, recordCheckoutInitiated } from '@/lib/services/payment-store';
import { createRazorpayOrder, isRazorpayConfigured } from '@/lib/services/razorpay-service';

export async function POST(request: NextRequest) {
  try {
    const razorpayReady = isRazorpayConfigured();
    const stripeKey = process.env.STRIPE_SECRET_KEY?.trim();
    if (!razorpayReady && !stripeKey) {
      return NextResponse.json(
        {
          error:
            'Online payment provider is not configured. Set RAZORPAY_KEY_ID & RAZORPAY_KEY_SECRET (or STRIPE_SECRET_KEY) in server environment variables.',
        },
        { status: 503 }
      );
    }

    if (!isSupabaseConfigured()) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    }

    const supabase = await createClient();
    const { data: authData } = supabase ? await supabase.auth.getUser() : { data: { user: null } };
    const user = authData?.user;
    if (!user) {
      return NextResponse.json({ error: 'Please sign in to pay for your booking.' }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const bookingId = typeof body.bookingId === 'string' ? body.bookingId.trim() : '';
    const payType = body.payType === 'DEPOSIT' ? 'DEPOSIT' : 'FULL';

    if (!bookingId) {
      return NextResponse.json({ error: 'bookingId is required.' }, { status: 422 });
    }

    const booking = await getBookingById(bookingId);
    if (!booking) {
      return NextResponse.json({ error: 'Booking not found.' }, { status: 404 });
    }

    const isOwner =
      (booking.userId && booking.userId === user.id) ||
      (user.email && user.email.toLowerCase() === booking.requesterEmail.toLowerCase());
    if (!isOwner) {
      return NextResponse.json(
        { error: 'Forbidden: Only the booking owner can initiate payment.' },
        { status: 403 }
      );
    }

    if (booking.status !== 'APPROVED') {
      return NextResponse.json(
        { error: 'Payments are only enabled after staff approve the booking request.' },
        { status: 422 }
      );
    }

    const hall = await getHallById(booking.hallId);
    const payment = await getPaymentForBooking(booking, hall);

    if (payment.balanceDue <= 0) {
      return NextResponse.json({ error: 'This booking has no remaining balance due.' }, { status: 422 });
    }

    const amountInRupees =
      payType === 'DEPOSIT' && payment.amountPaid === 0 && payment.depositAmount > 0
        ? Math.min(payment.depositAmount, payment.balanceDue)
        : payment.balanceDue;

    if (razorpayReady) {
      const order = await createRazorpayOrder({
        amountPaise: Math.round(amountInRupees * 100),
        currency: 'INR',
        receipt: booking.referenceNumber,
        notes: {
          bookingId: booking.id,
          bookingReference: booking.referenceNumber,
          payType,
        },
      });

      await recordCheckoutInitiated({
        booking,
        hall,
        sessionId: order.id,
        provider: 'razorpay',
      });

      return NextResponse.json({
        success: true,
        provider: 'razorpay',
        orderId: order.id,
        amount: order.amount,
        currency: order.currency,
        keyId: process.env.RAZORPAY_KEY_ID?.trim(),
        amountInRupees,
        bookingId: booking.id,
        bookingReference: booking.referenceNumber,
        hallName: booking.hallName || 'Community Hall',
        customerName: booking.requesterName,
        customerEmail: booking.requesterEmail,
      });
    }

    const stripe = new Stripe(stripeKey!);
    const siteBase =
      process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/$/, '') || 'http://localhost:3000';

    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      customer_email: booking.requesterEmail,
      line_items: [
        {
          price_data: {
            currency: 'inr',
            product_data: {
              name: `${booking.hallName || 'Community Hall'} (${booking.referenceNumber})`,
              description:
                payType === 'DEPOSIT'
                  ? `Refundable Security Deposit for ${booking.eventName}`
                  : `Venue Booking Balance for ${booking.eventName}`,
            },
            unit_amount: Math.round(amountInRupees * 100),
          },
          quantity: 1,
        },
      ],
      metadata: {
        bookingId: booking.id,
        bookingReference: booking.referenceNumber,
        paidRupees: String(amountInRupees),
        payType,
      },
      success_url: `${siteBase}/my-requests?payment=success&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${siteBase}/my-requests?payment=cancelled`,
    });

    await recordCheckoutInitiated({
      booking,
      hall,
      sessionId: session.id,
    });

    return NextResponse.json({
      success: true,
      checkoutUrl: session.url,
      sessionId: session.id,
      amountInRupees,
    });
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    console.error('Payment checkout error:', err);
    return NextResponse.json({ error: 'Failed to create payment session.' }, { status: 500 });
  }
}
