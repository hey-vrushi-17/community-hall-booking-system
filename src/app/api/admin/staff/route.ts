import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getAdminSession, requireAdminOnly } from '@/lib/auth/admin-auth';
import { rethrowNextControlFlowError } from '@/lib/supabase/config';
import {
  assignStaffHalls,
  getPermissionAuditHistory,
  getStaffScheduleView,
  listUsersAndStaff,
  updateUserRole,
} from '@/lib/services/staff-service';
import { getAllHallsAdmin } from '@/lib/services/hall-service';

const postSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('UPDATE_ROLE'),
    targetUserId: z.string().trim().min(1),
    newRole: z.enum(['CITIZEN', 'STAFF', 'ADMIN']),
  }),
  z.object({
    action: z.literal('ASSIGN_HALLS'),
    staffUserId: z.string().trim().min(1),
    hallIds: z.array(z.string().trim().min(1)),
    notes: z.string().trim().max(500).optional(),
  }),
]);

export async function GET(request: NextRequest) {
  try {
    const view = new URL(request.url).searchParams.get('view');
    const hallId = new URL(request.url).searchParams.get('hallId')?.trim() || undefined;

    if (view === 'schedule') {
      const session = await getAdminSession();
      if (!session.isAuthenticated || !session.user) {
        return NextResponse.json({ error: 'Unauthorized.' }, { status: 403 });
      }
      const schedule = await getStaffScheduleView({
        actorUser: session.user,
        hallIdFilter: hallId,
      });
      return NextResponse.json(schedule, { headers: { 'Cache-Control': 'no-store' } });
    }

    const adminSession = await requireAdminOnly();
    if (!adminSession.isAuthenticated || !adminSession.user) {
      return NextResponse.json(
        { error: 'Forbidden: Administrator privileges are required.' },
        { status: 403 }
      );
    }

    const [users, halls, schedule, auditEvents] = await Promise.all([
      listUsersAndStaff(),
      getAllHallsAdmin(true),
      getStaffScheduleView({ actorUser: adminSession.user, hallIdFilter: hallId }),
      getPermissionAuditHistory(),
    ]);

    return NextResponse.json(
      { users, halls, schedule, auditEvents },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    console.error('Staff management GET error:', err);
    return NextResponse.json({ error: 'Failed to load staff management data.' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const adminSession = await requireAdminOnly();
    if (!adminSession.isAuthenticated || !adminSession.user) {
      return NextResponse.json(
        { error: 'Forbidden: Only Administrators may modify roles or hall assignments.' },
        { status: 403 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const parsed = postSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid staff management request.' },
        { status: 422 }
      );
    }

    if (parsed.data.action === 'UPDATE_ROLE') {
      const updated = await updateUserRole({
        targetUserId: parsed.data.targetUserId,
        newRole: parsed.data.newRole,
        actorUser: adminSession.user,
      });
      return NextResponse.json({ success: true, user: updated });
    }

    const assignment = await assignStaffHalls({
      staffUserId: parsed.data.staffUserId,
      hallIds: parsed.data.hallIds,
      actorUser: adminSession.user,
      notes: parsed.data.notes,
    });
    return NextResponse.json({ success: true, assignment });
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    const message = err instanceof Error ? err.message : 'Staff management update failed.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
