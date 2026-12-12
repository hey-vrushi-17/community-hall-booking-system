import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getAdminSession } from '@/lib/auth/admin-auth';
import { rethrowNextControlFlowError } from '@/lib/supabase/config';
import { StaffTaskCategory, StaffTaskStatus } from '@/types';
import {
  createStaffTask,
  deleteStaffTask,
  listStaffTasks,
  updateStaffTask,
} from '@/lib/services/staff-task-store';

const createTaskSchema = z.object({
  title: z.string().trim().min(2, 'Task title is required').max(160),
  category: z.enum(['INSPECTION', 'SETUP', 'CLEANING', 'MAINTENANCE']),
  hallId: z.string().trim().optional(),
  bookingId: z.string().trim().optional(),
  assignedTo: z.string().trim().min(2, 'Staff owner is required').max(120),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Due date must be YYYY-MM-DD'),
  notes: z.string().trim().max(1000).optional(),
});

const updateTaskSchema = z.object({
  id: z.string().trim().min(1),
  status: z.enum(['OPEN', 'IN_PROGRESS', 'COMPLETED']).optional(),
  notes: z.string().trim().max(1000).optional(),
  assignedTo: z.string().trim().min(2).max(120).optional(),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

export async function GET(request: NextRequest) {
  try {
    const session = await getAdminSession();
    if (!session.isAuthenticated || !session.user) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 403 });
    }

    const searchParams = new URL(request.url).searchParams;
    const status = searchParams.get('status') as StaffTaskStatus | null;
    const category = searchParams.get('category') as StaffTaskCategory | null;
    const assignedTo = searchParams.get('assignedTo') || undefined;

    const tasks = await listStaffTasks({
      status: status || undefined,
      category: category || undefined,
      assignedTo,
    });

    return NextResponse.json({ tasks }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    return NextResponse.json({ error: 'Failed to load staff tasks.' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getAdminSession();
    if (!session.isAuthenticated || !session.user) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 403 });
    }

    const body = await request.json().catch(() => ({}));
    const parsed = createTaskSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid task details.' },
        { status: 422 }
      );
    }

    const task = await createStaffTask({
      ...parsed.data,
      createdBy: session.user.email,
    });

    return NextResponse.json({ success: true, task }, { status: 201 });
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    return NextResponse.json({ error: 'Failed to assign task.' }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const session = await getAdminSession();
    if (!session.isAuthenticated || !session.user) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 403 });
    }

    const body = await request.json().catch(() => ({}));
    const parsed = updateTaskSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid task update.' },
        { status: 422 }
      );
    }

    const task = await updateStaffTask({
      ...parsed.data,
      actorEmail: session.user.email,
    });

    return NextResponse.json({ success: true, task });
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    const message = err instanceof Error ? err.message : 'Failed to update task.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const session = await getAdminSession();
    if (!session.isAuthenticated || !session.user) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 403 });
    }

    const id = new URL(request.url).searchParams.get('id')?.trim();
    if (!id) {
      return NextResponse.json({ error: 'Task id is required.' }, { status: 400 });
    }

    await deleteStaffTask(id, session.user.email);
    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    return NextResponse.json({ error: 'Failed to delete task.' }, { status: 500 });
  }
}
