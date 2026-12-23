import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { canAccessHall, getAdminSession } from '@/lib/auth/admin-auth';
import { createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured, rethrowNextControlFlowError } from '@/lib/supabase/config';
import { getBookingById } from '@/lib/services/booking-store';
import {
  addBookingPlanningTask,
  deleteBookingPlanningTask,
  getOrInitBookingPlanningTasks,
  updateBookingPlanningTask,
} from '@/lib/services/event-planning-store';

const categoryEnum = z.enum([
  'SEATING',
  'CATERING',
  'DECORATION',
  'EQUIPMENT',
  'FACILITY_PREP',
  'OTHER',
]);

const createTaskSchema = z.object({
  title: z.string().trim().min(2, 'Task title is required.').max(160),
  category: categoryEnum.default('OTHER'),
  dueDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .optional(),
  notes: z.string().trim().max(300).nullable().optional(),
});

const patchTaskSchema = z.object({
  taskId: z.string().trim().min(1),
  completed: z.boolean().optional(),
  dueDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .optional(),
  assignedStaffEmail: z.string().trim().email().nullable().optional(),
});

async function authorizePlanningAccess(bookingId: string) {
  const adminSession = await getAdminSession();
  const isAdminOrStaff = adminSession.isAuthenticated && Boolean(adminSession.user);

  let userId: string | null = null;
  let userEmail: string | null = null;

  if (!isAdminOrStaff) {
    if (!isSupabaseConfigured()) {
      return { error: 'Authentication required.', status: 401 as const };
    }
    const supabase = await createClient();
    const { data: authData } = supabase ? await supabase.auth.getUser() : { data: { user: null } };
    if (!authData?.user) {
      return { error: 'Please sign in to access your event planning workspace.', status: 401 as const };
    }
    userId = authData.user.id;
    userEmail = authData.user.email || null;
  }

  const booking = await getBookingById(bookingId);
  if (!booking) {
    return { error: 'Booking not found.', status: 404 as const };
  }

  if (isAdminOrStaff) {
    if (!canAccessHall(adminSession.user, booking.hallId)) {
      return { error: 'Forbidden: You are not assigned to this hall.', status: 403 as const };
    }
  } else {
    const isOwner =
      Boolean(userId && booking.userId && booking.userId === userId) ||
      Boolean(
        userEmail &&
          booking.requesterEmail &&
          userEmail.toLowerCase() === booking.requesterEmail.toLowerCase()
      );
    if (!isOwner) {
      return { error: 'Forbidden: Only the booking owner may manage this checklist.', status: 403 as const };
    }
  }

  if (booking.status !== 'APPROVED') {
    return {
      error: `Event planning workspace is available only for APPROVED bookings (current status: ${booking.status}).`,
      status: 409 as const,
    };
  }

  return { booking, isAdminOrStaff };
}

function buildProgress(tasks: Awaited<ReturnType<typeof getOrInitBookingPlanningTasks>>) {
  const total = tasks.length;
  const completed = tasks.filter((t) => t.completed).length;
  const percentage = total > 0 ? Math.round((completed / total) * 100) : 0;
  const upcomingTasks = tasks
    .filter((t) => !t.completed)
    .sort((a, b) => (a.dueDate || '9999-12-31').localeCompare(b.dueDate || '9999-12-31'))
    .slice(0, 4);
  return { progress: { completed, total, percentage }, upcomingTasks };
}

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const auth = await authorizePlanningAccess(id);
    if ('error' in auth) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const tasks = await getOrInitBookingPlanningTasks(auth.booking);
    return NextResponse.json(
      { tasks, ...buildProgress(tasks) },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    return NextResponse.json({ error: 'Failed to load event planning tasks.' }, { status: 500 });
  }
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const auth = await authorizePlanningAccess(id);
    if ('error' in auth) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const body = await request.json().catch(() => ({}));
    const parsed = createTaskSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid task details.' },
        { status: 422 }
      );
    }

    const task = await addBookingPlanningTask({
      booking: auth.booking,
      title: parsed.data.title,
      category: parsed.data.category,
      dueDate: parsed.data.dueDate,
      notes: parsed.data.notes,
      isCustom: true,
    });
    const tasks = await getOrInitBookingPlanningTasks(auth.booking);
    return NextResponse.json({ success: true, task, tasks, ...buildProgress(tasks) }, { status: 201 });
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    return NextResponse.json({ error: 'Failed to add planning task.' }, { status: 500 });
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const auth = await authorizePlanningAccess(id);
    if ('error' in auth) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const body = await request.json().catch(() => ({}));
    const parsed = patchTaskSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid task update.' },
        { status: 422 }
      );
    }

    const updated = await updateBookingPlanningTask({
      booking: auth.booking,
      taskId: parsed.data.taskId,
      completed: parsed.data.completed,
      dueDate: parsed.data.dueDate,
      assignedStaffEmail: auth.isAdminOrStaff ? parsed.data.assignedStaffEmail : undefined,
    });

    if (!updated) {
      return NextResponse.json({ error: 'Task not found.' }, { status: 404 });
    }

    const tasks = await getOrInitBookingPlanningTasks(auth.booking);
    return NextResponse.json({ success: true, task: updated, tasks, ...buildProgress(tasks) });
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    return NextResponse.json({ error: 'Failed to update planning task.' }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const auth = await authorizePlanningAccess(id);
    if ('error' in auth) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const body = await request.json().catch(() => ({}));
    const taskId = typeof body.taskId === 'string' ? body.taskId.trim() : '';
    if (!taskId) {
      return NextResponse.json({ error: 'taskId is required.' }, { status: 422 });
    }

    await deleteBookingPlanningTask(auth.booking.id, taskId);
    const tasks = await getOrInitBookingPlanningTasks(auth.booking);
    return NextResponse.json({ success: true, tasks, ...buildProgress(tasks) });
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    return NextResponse.json({ error: 'Failed to delete planning task.' }, { status: 500 });
  }
}
