import { NextRequest, NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/auth/admin-auth';
import { approveRecurringSeries } from '@/lib/services/recurring-booking-store';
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
        : undefined;
    const skipConflicts = Boolean(body.skipConflicts);

    const result = await approveRecurringSeries({
      seriesId: id,
      actorEmail: session.user.email,
      actorId: session.user.id,
      decisionNotes,
      skipConflicts,
    });

    if (!result.success) {
      const status = result.conflictingDates && result.conflictingDates.length > 0 ? 409 : 400;
      return NextResponse.json(
        {
          error: result.error || 'Unable to approve recurring booking series.',
          conflictingDates: result.conflictingDates || [],
          skippedDates: result.skippedDates,
          failedDates: result.failedDates,
        },
        { status }
      );
    }

    return NextResponse.json({
      success: true,
      series: result.series,
      approvedDates: result.approvedDates,
      skippedDates: result.skippedDates,
      failedDates: result.failedDates,
      message: `Approved ${result.approvedDates.length} date(s) in recurring series.${
        result.skippedDates.length > 0
          ? ` ${result.skippedDates.length} conflicting date(s) were left pending.`
          : ''
      }`,
    });
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    return NextResponse.json(
      { error: 'Unexpected error while approving recurring booking series.' },
      { status: 500 }
    );
  }
}
