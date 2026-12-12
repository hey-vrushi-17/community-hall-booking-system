import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured, rethrowNextControlFlowError } from '@/lib/supabase/config';
import { getBookingByReference } from '@/lib/services/booking-store';
import {
  getFeedbackByReference,
  getFeedbackForUser,
  isBookingEligibleForFeedback,
  submitEventFeedback,
} from '@/lib/services/feedback-store';

const ratingSchema = z.number().int().min(1).max(5);

const createFeedbackSchema = z.object({
  referenceNumber: z.string().trim().min(1, 'Booking reference is required'),
  cleanlinessRating: ratingSchema,
  accessibilityRating: ratingSchema,
  facilitiesRating: ratingSchema,
  bookingProcessRating: ratingSchema,
  comments: z.string().trim().max(2000).optional(),
});

export async function GET(request: NextRequest) {
  try {
    const searchParams = new URL(request.url).searchParams;
    const ref = searchParams.get('ref')?.trim();
    const userOnly = searchParams.get('userOnly') === 'true';

    if (userOnly) {
      if (!isSupabaseConfigured()) {
        return NextResponse.json({ feedback: [] });
      }
      const supabase = await createClient();
      const { data: authData } = supabase
        ? await supabase.auth.getUser()
        : { data: { user: null } };
      if (!authData?.user) {
        return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
      }
      const feedback = await getFeedbackForUser(authData.user.id, authData.user.email);
      return NextResponse.json({ feedback }, { headers: { 'Cache-Control': 'no-store' } });
    }

    if (!ref) {
      return NextResponse.json({ error: 'Booking reference is required.' }, { status: 400 });
    }

    const booking = await getBookingByReference(ref);
    if (!booking) {
      return NextResponse.json({ error: 'Booking reference not found.' }, { status: 404 });
    }

    const [existingFeedback, eligibility] = await Promise.all([
      getFeedbackByReference(booking.referenceNumber),
      isBookingEligibleForFeedback(booking),
    ]);

    return NextResponse.json(
      {
        bookingSummary: {
          referenceNumber: booking.referenceNumber,
          hallName: booking.hallName || 'Community Hall',
          eventName: booking.eventName,
          startTime: booking.startTime,
          endTime: booking.endTime,
          status: booking.status,
          eligible: eligibility.eligible,
          eligibilityReason: eligibility.reason,
        },
        feedback: existingFeedback,
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    console.error('Feedback GET error:', err);
    return NextResponse.json({ error: 'Failed to load feedback.' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const parsed = createFeedbackSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid feedback submission.' },
        { status: 422 }
      );
    }

    let userId: string | null = null;
    if (isSupabaseConfigured()) {
      const supabase = await createClient();
      const { data: authData } = supabase
        ? await supabase.auth.getUser()
        : { data: { user: null } };
      userId = authData?.user?.id || null;
    }

    const feedback = await submitEventFeedback({
      ...parsed.data,
      userId,
    });

    return NextResponse.json({ success: true, feedback }, { status: 201 });
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    const message = err instanceof Error ? err.message : 'Failed to submit feedback.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
