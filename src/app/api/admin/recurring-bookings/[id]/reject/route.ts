import { NextRequest, NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/auth/admin-auth';
import { rejectRecurringSeries } from '@/lib/services/recurring-booking-store';
import { rethrowNextControlFlowError } from '@/lib/supabase/config';

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getAdminSession();
    if (!session.isAuthenticated || !session.user) {
      return NextResponse.json(
        { error: 'Unauthorized: Administrator or Staff permissions required.' },
        { status: 403 }
      );
    }

    const { id } = await context.params;
    const body = await request.json().catch(() => ({}));
    const decisionNotes =
      typeof body.decisionNotes === 'string' && body.decisionNotes.trim()
        ? body.decisionNotes.trim()
        : 'Recurring booking series declined by municipal facility administrator.';

    const result = await rejectRecurringSeries({
      seriesId: id,
      actorEmail: session.user.email,
      actorId: session.user.id,
      decisionNotes,
    });

    if (!result.success) {
      return NextResponse.json(
        { error: result.error || 'Unable to decline recurring booking series.' },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      series: result.series,
      rejectedCount: result.rejectedCount,
      message: `Declined ${result.rejectedCount} pending date(s) in recurring series.`,
    });
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    return NextResponse.json(
      { error: 'Unexpected error while declining recurring booking series.' },
      { status: 500 }
    );
  }
}
