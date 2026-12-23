import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getAdminSession } from '@/lib/auth/admin-auth';
import { rethrowNextControlFlowError } from '@/lib/supabase/config';
import { verifyBookingDocument } from '@/lib/services/document-verification-service';

const verifySchema = z.object({
  documentId: z.string().min(1),
  decision: z.enum(['VERIFIED', 'REJECTED_REPLACEMENT_REQUIRED']),
  reason: z.string().trim().max(500).optional(),
});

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
    const parsed = verifySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid verification payload.' },
        { status: 422 }
      );
    }

    const result = await verifyBookingDocument({
      bookingId: id,
      documentId: parsed.data.documentId,
      decision: parsed.data.decision,
      reason: parsed.data.reason,
      actorEmail: session.user.email,
    });

    if (!result.success) {
      return NextResponse.json(
        { error: result.error || 'Document verification failed.' },
        { status: 400 }
      );
    }

    return NextResponse.json({ success: true, document: result.document });
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    return NextResponse.json(
      { error: 'Failed to verify booking document.' },
      { status: 500 }
    );
  }
}
