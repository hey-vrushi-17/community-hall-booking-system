import { NextRequest, NextResponse } from 'next/server';
import Stripe from 'stripe';
import { getBookingById } from '@/lib/services/booking-store';
import { getHallById } from '@/lib/services/hall-service';
import { confirmProviderPayment } from '@/lib/services/payment-store';
import { sendBookingReceiptEmail } from '@/lib/services/email-service';

export async function POST(request: NextRequest) {
  const stripeKey = process.env.STRIPE_SECRET_KEY?.trim();
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET?.trim();

  if (!stripeKey || !webhookSecret) {
    return NextResponse.json(
      { error: 'Stripe webhook secret or API key not configured.' },
      { status: 503 }
    );
  }

  const signature = request.headers.get('stripe-signature');
  if (!signature) {
    return NextResponse.json({ error: 'Missing stripe-signature header.' }, { status: 400 });
  }

  const rawBody = await request.text();
  const stripe = new Stripe(stripeKey);

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(rawBody, signature, webhookSecret);
  } catch (err: unknown) {
    console.error('Stripe webhook signature verification failed:', err);
    return NextResponse.json({ error: 'Invalid webhook signature.' }, { status: 400 });
  }

  if (event.type === 'checkout.session.completed') {
    const session = event.data.object as Stripe.Checkout.Session;
    if (session.payment_status === 'paid' && session.metadata?.bookingId) {
      const booking = await getBookingById(session.metadata.bookingId);
      if (booking) {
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
          paymentMethod: session.payment_method_types?.[0]?.toUpperCase() || 'Stripe Online',
        });

        if (newlyConfirmed) {
          await sendBookingReceiptEmail(booking, hall, undefined, record);
        }
      }
    }
  }

  return NextResponse.json({ received: true });
}
