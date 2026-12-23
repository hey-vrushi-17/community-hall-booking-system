import { NextResponse } from 'next/server';
import { requireAdminOnly } from '@/lib/auth/admin-auth';
import { rethrowNextControlFlowError } from '@/lib/supabase/config';
import { listAllMultiBookingGroups } from '@/lib/services/multi-booking-store';

export async function GET() {
  try {
    const session = await requireAdminOnly();
    if (!session.isAuthenticated || !session.user) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 403 });
    }

    const groups = await listAllMultiBookingGroups();
    return NextResponse.json({ groups }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    return NextResponse.json(
      { error: 'Failed to load multi-hall applications.' },
      { status: 500 }
    );
  }
}
