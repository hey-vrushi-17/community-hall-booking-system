import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getAdminSession } from '@/lib/auth/admin-auth';
import { findAffectedBookingsForClosure } from '@/lib/services/emergency-closure-service';
import { rethrowNextControlFlowError } from '@/lib/supabase/config';

const previewSchema = z.object({
  hallId: z.string().min(1),
  startTime: z.string().min(1),
  endTime: z.string().min(1),
});

export async function POST(request: NextRequest) {
  try {
    const session = await getAdminSession();
    if (!session.isAuthenticated || !session.user) {
      return NextResponse.json(
        { error: 'Unauthorized: Administrator or Staff permissions required.' },
        { status: 403 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const parsed = previewSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid closure window parameters.' }, { status: 422 });
    }

    const affected = await findAffectedBookingsForClosure(parsed.data);
    return NextResponse.json(
      {
        affectedBookings: affected.all,
        approvedCount: affected.approved.length,
        pendingCount: affected.pending.length,
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    return NextResponse.json(
      { error: 'Failed to identify affected bookings.' },
      { status: 500 }
    );
  }
}
