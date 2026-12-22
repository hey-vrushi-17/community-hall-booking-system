import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getAdminSession } from '@/lib/auth/admin-auth';
import { rethrowNextControlFlowError } from '@/lib/supabase/config';
import {
  listAllReviewsForModeration,
  moderateHallReview,
} from '@/lib/services/hall-review-service';

const moderateSchema = z.object({
  reviewId: z.string().trim().min(1),
  moderationStatus: z.enum(['PUBLISHED', 'HIDDEN', 'FLAGGED']),
  moderationNote: z.string().trim().max(500).optional(),
});

export async function GET() {
  try {
    const session = await getAdminSession();
    if (!session.isAuthenticated || !session.user) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 403 });
    }

    const reviews = await listAllReviewsForModeration();
    return NextResponse.json({ reviews }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    return NextResponse.json({ error: 'Failed to load reviews.' }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const session = await getAdminSession();
    if (!session.isAuthenticated || !session.user) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 403 });
    }

    const body = await request.json().catch(() => ({}));
    const parsed = moderateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid moderation request.' },
        { status: 422 }
      );
    }

    const result = await moderateHallReview({
      reviewId: parsed.data.reviewId,
      moderationStatus: parsed.data.moderationStatus,
      moderationNote: parsed.data.moderationNote,
      staffEmail: session.user.email,
      staffId: session.user.id,
    });

    if (!result.success) {
      return NextResponse.json(
        { error: result.error || 'Unable to moderate review.' },
        { status: 400 }
      );
    }

    return NextResponse.json({ success: true, review: result.review });
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    return NextResponse.json({ error: 'Failed to moderate review.' }, { status: 500 });
  }
}
