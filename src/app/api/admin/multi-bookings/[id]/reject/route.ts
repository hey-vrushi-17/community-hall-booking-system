import { NextRequest, NextResponse } from 'next/server';
import { requireAdminOnly } from '@/lib/auth/admin-auth';
import { rethrowNextControlFlowError } from '@/lib/supabase/config';
import { rejectMultiBookingGroup } from '@/lib/services/multi-booking-store';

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
      typeof body.decisionNotes === 'string' && body.decisionNotes.trim()
        ? body.decisionNotes.trim()
        : 'Declined by municipal facility administrator.';

    const result = await rejectMultiBookingGroup(
      id,
      session.user.email,
      decisionNotes,
      session.user.id
    );

    if (!result.success) {
      return NextResponse.json(
        { error: result.error || 'Failed to decline multi-hall booking group.' },
        { status: 400 }
      );
    }

    return NextResponse.json({ success: true, group: result.group });
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    return NextResponse.json(
      { error: 'Failed to decline multi-hall booking group.' },
      { status: 500 }
    );
  }
}
