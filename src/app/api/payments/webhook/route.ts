import { NextRequest, NextResponse } from 'next/server';
import Stripe from 'stripe';
import { getBookingById } from '@/lib/services/booking-store';
import { getHallById } from '@/lib/services/hall-service';
import { confirmProviderPayment, recordFailedPayment } from '@/lib/services/payment-store';
import { sendBookingReceiptEmail } from '@/lib/services/email-service';
import { verifyRazorpayWebhookSignature } from '@/lib/services/razorpay-service';

export async function POST(request: NextRequest) {
  const razorpaySig = request.headers.get('x-razorpay-signature');
  if (razorpaySig) {
    const rawBody = await request.text();
    const valid = verifyRazorpayWebhookSignature({ rawBody, signature: razorpaySig });
    if (!valid) {
      return NextResponse.json({ error: 'Invalid Razorpay webhook signature.' }, { status: 400 });
    }

    const payload = JSON.parse(rawBody || '{}') as {
      event?: string;
      payload?: {
        payment?: {
          entity?: {
            id?: string;
            order_id?: string;
            amount?: number;
            method?: string;
            error_description?: string;
            notes?: { bookingId?: string };
          };
        };
      };
    };

    const entity = payload.payload?.payment?.entity;
    const bookingId = entity?.notes?.bookingId;
    if (bookingId && entity?.id) {
      const booking = await getBookingById(bookingId);
      if (booking) {
        if (payload.event === 'payment.captured') {
          const hall = await getHallById(booking.hallId);
          const paidRupees = entity.amount ? Math.round(entity.amount / 100) : 0;
          const { record, newlyConfirmed } = await confirmProviderPayment({
            booking,
            hall,
            paidDelta: paidRupees,
            paymentIntentId: entity.id,
            sessionId: entity.order_id || entity.id,
            paymentMethod: entity.method ? `Razorpay (${entity.method.toUpperCase()})` : 'Razorpay Online',
            provider: 'razorpay',
          });
          if (newlyConfirmed) {
            await sendBookingReceiptEmail(booking, hall, undefined, record);
          }
        } else if (payload.event === 'payment.failed') {
          await recordFailedPayment({
            bookingId: booking.id,
            bookingReference: booking.referenceNumber,
            provider: 'razorpay',
            paymentId: entity.id,
            reason: entity.error_description || 'Payment failed at provider.',
          });
        }
      }
    }

    return NextResponse.json({ received: true });
  }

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
