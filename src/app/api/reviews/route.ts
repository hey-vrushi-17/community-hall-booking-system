import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured, rethrowNextControlFlowError } from '@/lib/supabase/config';
import { getUserBookings } from '@/lib/services/booking-store';
import {
  createCustomerHallReview,
  getPublishedReviewsForHall,
  getReviewsByUser,
  isBookingEligibleForHallReview,
  updateCustomerHallReview,
} from '@/lib/services/hall-review-service';

const createReviewSchema = z.object({
  bookingId: z.string().trim().min(1, 'Booking ID is required'),
  rating: z.coerce.number().int().min(1).max(5),
  comment: z
    .string()
    .trim()
    .min(10, 'Please write at least 10 characters of feedback')
    .max(1500, 'Feedback cannot exceed 1500 characters'),
});

const updateReviewSchema = z.object({
  reviewId: z.string().trim().min(1, 'Review ID is required'),
  rating: z.coerce.number().int().min(1).max(5),
  comment: z
    .string()
    .trim()
    .min(10, 'Please write at least 10 characters of feedback')
    .max(1500, 'Feedback cannot exceed 1500 characters'),
});

export async function GET(request: NextRequest) {
  try {
    const searchParams = new URL(request.url).searchParams;
    const hallId = searchParams.get('hallId')?.trim();
    const userOnly = searchParams.get('userOnly') === 'true';

    let viewerUserId: string | null = null;
    let viewerEmail: string | null = null;
    if (isSupabaseConfigured()) {
      const supabase = await createClient();
      const { data } = supabase ? await supabase.auth.getUser() : { data: { user: null } };
      viewerUserId = data?.user?.id || null;
      viewerEmail = data?.user?.email || null;
    }

    if (userOnly) {
      if (!viewerUserId) {
        return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
      }
      const reviews = await getReviewsByUser(viewerUserId);
      return NextResponse.json({ reviews }, { headers: { 'Cache-Control': 'no-store' } });
    }

    if (!hallId) {
      return NextResponse.json({ error: 'hallId is required.' }, { status: 400 });
    }

    const result = await getPublishedReviewsForHall(hallId, viewerUserId);

    let eligibleBookings: Array<{
      id: string;
      referenceNumber: string;
      eventName: string;
      endTime: string;
    }> = [];

    if (viewerUserId) {
      try {
        const userBookings = await getUserBookings(viewerUserId);
        const reviewedBookingIds = new Set(
          result.reviews.filter((r) => r.isOwner).map((r) => r.bookingId)
        );
        eligibleBookings = userBookings
          .filter(
            (b) =>
              b.hallId === hallId &&
              !reviewedBookingIds.has(b.id) &&
              isBookingEligibleForHallReview(b, viewerUserId!, viewerEmail).eligible
          )
          .map((b) => ({
            id: b.id,
            referenceNumber: b.referenceNumber,
            eventName: b.eventName,
            endTime: b.endTime,
          }));
      } catch {
        eligibleBookings = [];
      }
    }

    return NextResponse.json(
      { ...result, eligibleBookings },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    console.error('Reviews GET error:', err);
    return NextResponse.json({ error: 'Failed to load hall reviews.' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    if (!isSupabaseConfigured()) {
      return NextResponse.json(
        { error: 'Authentication is required to submit a review.' },
        { status: 401 }
      );
    }

    const supabase = await createClient();
    const { data: authData } = supabase
      ? await supabase.auth.getUser()
      : { data: { user: null } };

    if (!authData?.user?.id) {
      return NextResponse.json(
        { error: 'Please sign in to submit a review.' },
        { status: 401 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const parsed = createReviewSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid review submission.' },
        { status: 422 }
      );
    }

    const result = await createCustomerHallReview({
      bookingId: parsed.data.bookingId,
      userId: authData.user.id,
      userEmail: authData.user.email,
      rating: parsed.data.rating,
      comment: parsed.data.comment,
    });

    if (!result.success) {
      return NextResponse.json(
        { error: result.error || 'Unable to save review.' },
        { status: result.statusCode || 400 }
      );
    }

    return NextResponse.json({ success: true, review: result.review }, { status: 201 });
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    console.error('Reviews POST error:', err);
    return NextResponse.json({ error: 'Failed to submit review.' }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    if (!isSupabaseConfigured()) {
      return NextResponse.json(
        { error: 'Authentication is required to edit a review.' },
        { status: 401 }
      );
    }

    const supabase = await createClient();
    const { data: authData } = supabase
      ? await supabase.auth.getUser()
      : { data: { user: null } };

    if (!authData?.user?.id) {
      return NextResponse.json(
        { error: 'Please sign in to edit your review.' },
        { status: 401 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const parsed = updateReviewSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid review update.' },
        { status: 422 }
      );
    }

    const result = await updateCustomerHallReview({
      reviewId: parsed.data.reviewId,
      userId: authData.user.id,
      rating: parsed.data.rating,
      comment: parsed.data.comment,
    });

    if (!result.success) {
      return NextResponse.json(
        { error: result.error || 'Unable to update review.' },
        { status: result.statusCode || 400 }
      );
    }

    return NextResponse.json({ success: true, review: result.review });
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    console.error('Reviews PATCH error:', err);
    return NextResponse.json({ error: 'Failed to update review.' }, { status: 500 });
  }
}
