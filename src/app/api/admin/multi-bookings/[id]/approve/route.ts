import { NextRequest, NextResponse } from 'next/server';
import { requireAdminOnly } from '@/lib/auth/admin-auth';
import { rethrowNextControlFlowError } from '@/lib/supabase/config';
import { approveMultiBookingGroupAtomically } from '@/lib/services/multi-booking-store';

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireAdminOnly();
    if (!session.isAuthenticated || !session.user) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 403 });
    }

    const { id } = await context.params;
    const body = await request.json().catch(() => ({}));
    const decisionNotes =
      typeof body.decisionNotes === 'string' ? body.decisionNotes : undefined;

    const result = await approveMultiBookingGroupAtomically(
      id,
      session.user.email,
      decisionNotes,
      session.user.id
    );

    if (!result.success) {
      return NextResponse.json(
        { error: result.error || 'Atomic multi-hall approval failed.' },
        { status: 409 }
      );
    }

    return NextResponse.json({ success: true, group: result.group });
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    return NextResponse.json(
      { error: 'Failed to approve multi-hall booking group.' },
      { status: 500 }
    );
  }
}
