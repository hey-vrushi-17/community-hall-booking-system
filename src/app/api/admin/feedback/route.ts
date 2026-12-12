import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getAdminSession } from '@/lib/auth/admin-auth';
import { rethrowNextControlFlowError } from '@/lib/supabase/config';
import { getAllFeedback, respondToFeedback } from '@/lib/services/feedback-store';
import { sendFeedbackResponseEmail } from '@/lib/services/email-service';

const respondSchema = z.object({
  feedbackId: z.string().trim().min(1),
  adminResponse: z.string().trim().min(2, 'Please enter a response message').max(2000),
});

export async function GET() {
  try {
    const session = await getAdminSession();
    if (!session.isAuthenticated || !session.user) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 403 });
    }

    const feedback = await getAllFeedback();
    return NextResponse.json({ feedback }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    return NextResponse.json({ error: 'Failed to load feedback.' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getAdminSession();
    if (!session.isAuthenticated || !session.user) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 403 });
    }

    const body = await request.json().catch(() => ({}));
    const parsed = respondSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid response payload.' },
        { status: 422 }
      );
    }

    const updated = await respondToFeedback({
      feedbackId: parsed.data.feedbackId,
      adminResponse: parsed.data.adminResponse,
      staffEmail: session.user.email,
    });

    const emailResult = await sendFeedbackResponseEmail({
      recipientEmail: updated.requesterEmail,
      recipientName: updated.requesterName,
      referenceNumber: updated.referenceNumber,
      hallName: updated.hallName,
      adminResponse: updated.adminResponse || '',
    });

    return NextResponse.json({
      success: true,
      feedback: updated,
      emailSent: emailResult.sent,
    });
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    const message = err instanceof Error ? err.message : 'Failed to save response.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
