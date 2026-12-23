import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getAdminSession } from '@/lib/auth/admin-auth';
import { rethrowNextControlFlowError } from '@/lib/supabase/config';
import { getBookingById } from '@/lib/services/booking-store';
import {
  canReviewerActOnStage,
  getBookingApprovalProgress,
  listApprovalWorkflowStages,
  reviewBookingStage,
} from '@/lib/services/approval-workflow-service';

const reviewSchema = z.object({
  decision: z.enum(['APPROVED', 'REJECTED']),
  decisionNotes: z.string().trim().max(500).optional(),
});

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getAdminSession();
    if (!session.isAuthenticated || !session.user) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 403 });
    }

    const { id } = await context.params;
    const booking = await getBookingById(id);
    if (!booking) {
      return NextResponse.json({ error: 'Booking not found.' }, { status: 404 });
    }

    const [stages, progress] = await Promise.all([
      listApprovalWorkflowStages(),
      getBookingApprovalProgress(booking),
    ]);

    const currentStage = progress.currentStageOrder
      ? stages.find((s) => s.stageOrder === progress.currentStageOrder) || null
      : null;
    const canCurrentUserReview = currentStage
      ? canReviewerActOnStage(session.user, currentStage, booking.hallId)
      : false;

    return NextResponse.json(
      { progress, currentStage, canCurrentUserReview },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    return NextResponse.json(
      { error: 'Failed to load approval progress.' },
      { status: 500 }
    );
  }
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getAdminSession();
    if (!session.isAuthenticated || !session.user) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 403 });
    }

    const { id } = await context.params;
    const body = await request.json().catch(() => ({}));
    const parsed = reviewSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid stage review payload.' },
        { status: 422 }
      );
    }

    const result = await reviewBookingStage({
      bookingId: id,
      decision: parsed.data.decision,
      decisionNotes: parsed.data.decisionNotes,
      user: session.user,
    });

    if (!result.success) {
      return NextResponse.json(
        { error: result.error || 'Failed to record stage review.' },
        { status: result.statusCode || 400 }
      );
    }

    return NextResponse.json({
      success: true,
      booking: result.booking,
      progress: result.progress,
      finalized: result.finalized,
    });
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    return NextResponse.json(
      { error: 'Failed to process approval stage.' },
      { status: 500 }
    );
  }
}
