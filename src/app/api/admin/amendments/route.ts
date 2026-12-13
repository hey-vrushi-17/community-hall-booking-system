import { NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/auth/admin-auth';
import { getAllBookingAmendments } from '@/lib/services/amendment-store';
import { rethrowNextControlFlowError } from '@/lib/supabase/config';

export async function GET() {
  try {
    const session = await getAdminSession();
    if (!session.isAuthenticated || !session.user) {
      return NextResponse.json(
        { error: 'Unauthorized: Administrator or Staff permissions required.' },
        { status: 403 }
      );
    }

    const amendments = await getAllBookingAmendments();
    return NextResponse.json({ amendments }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    return NextResponse.json({ error: 'Failed to load booking amendments.' }, { status: 500 });
  }
}
