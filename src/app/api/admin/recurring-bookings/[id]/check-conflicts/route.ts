import { NextRequest, NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/auth/admin-auth';
import { checkRecurringSeriesConflicts } from '@/lib/services/recurring-booking-store';
import { rethrowNextControlFlowError } from '@/lib/supabase/config';

export async function GET(
  _request: NextRequest,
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
    const result = await checkRecurringSeriesConflicts(id);
    if (!result) {
      return NextResponse.json({ error: 'Recurring booking series not found.' }, { status: 404 });
    }

    return NextResponse.json(result, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    return NextResponse.json(
      { error: 'Failed to check conflicts for recurring booking series.' },
      { status: 500 }
    );
  }
}
