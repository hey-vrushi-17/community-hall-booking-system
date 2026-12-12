import { StaffTask, StaffTaskCategory, StaffTaskStatus } from '@/types';
import { createAdminClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { bookingStore } from '@/lib/services/booking-store';
import { getHallById } from '@/lib/services/hall-service';

interface DatabaseStaffTaskRow {
  id: string;
  title: string;
  category: StaffTaskCategory;
  hall_id: string | null;
  hall_name: string | null;
  booking_id: string | null;
  booking_reference: string | null;
  assigned_to: string;
  due_date: string;
  notes: string | null;
  status: StaffTaskStatus;
  created_by: string;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

function mapTaskRow(row: DatabaseStaffTaskRow): StaffTask {
  return {
    id: row.id,
    title: row.title,
    category: row.category,
    hallId: row.hall_id,
    hallName: row.hall_name,
    bookingId: row.booking_id,
    bookingReference: row.booking_reference,
    assignedTo: row.assigned_to,
    dueDate: row.due_date,
    notes: row.notes,
    status: row.status,
    createdBy: row.created_by,
    completedAt: row.completed_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function isMissingTableError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === '42P01' ||
    error.code === 'PGRST205' ||
    Boolean(error.message?.includes('staff_tasks'))
  );
}

async function reconstructTasksFromAuditLogs(): Promise<StaffTask[]> {
  const events = await bookingStore.getAuditEvents();
  const ordered = [...events].sort(
    (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
  );
  const map = new Map<string, StaffTask>();
  for (const ev of ordered) {
    if (ev.entityType !== 'StaffTask') continue;
    if (ev.action === 'STAFF_TASK_DELETED') {
      map.delete(ev.entityId);
      continue;
    }
    const task = ev.metadata?.staffTask as StaffTask | undefined;
    if (task?.id) {
      map.set(task.id, task);
    }
  }
  return Array.from(map.values()).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
}

export async function listStaffTasks(filter?: {
  status?: StaffTaskStatus;
  category?: StaffTaskCategory;
  assignedTo?: string;
}): Promise<StaffTask[]> {
  let all: StaffTask[] = [];
  let loadedFromDb = false;

  if (isSupabaseConfigured()) {
    const adminClient = createAdminClient();
    if (adminClient) {
      const { data, error } = await adminClient
        .from('staff_tasks')
        .select('*')
        .order('due_date', { ascending: true });
      if (!error && data) {
        all = (data as unknown as DatabaseStaffTaskRow[]).map(mapTaskRow);
        loadedFromDb = true;
      } else if (error && !isMissingTableError(error)) {
        console.error('List staff tasks error:', error);
      }
    }
  }

  if (!loadedFromDb) {
    all = await reconstructTasksFromAuditLogs();
  }

  return all.filter((t) => {
    if (filter?.status && t.status !== filter.status) return false;
    if (filter?.category && t.category !== filter.category) return false;
    if (
      filter?.assignedTo &&
      !t.assignedTo.toLowerCase().includes(filter.assignedTo.toLowerCase())
    ) {
      return false;
    }
    return true;
  });
}

async function persistTask(
  task: StaffTask,
  auditAction: string,
  actorEmail: string,
  summary: string
): Promise<StaffTask> {
  if (isSupabaseConfigured()) {
    const adminClient = createAdminClient();
    if (adminClient) {
      const { data, error } = await adminClient
        .from('staff_tasks')
        .upsert(
          {
            id: task.id,
            title: task.title,
            category: task.category,
            hall_id: task.hallId || null,
            hall_name: task.hallName || null,
            booking_id: task.bookingId || null,
            booking_reference: task.bookingReference || null,
            assigned_to: task.assignedTo,
            due_date: task.dueDate,
            notes: task.notes || null,
            status: task.status,
            created_by: task.createdBy,
            completed_at: task.completedAt || null,
            created_at: task.createdAt,
            updated_at: task.updatedAt,
          },
          { onConflict: 'id' }
        )
        .select('*')
        .single();

      if (!error && data) {
        const mapped = mapTaskRow(data as unknown as DatabaseStaffTaskRow);
        await bookingStore.recordAuditEvent({
          actorEmail,
          action: auditAction,
          entityType: 'StaffTask',
          entityId: mapped.id,
          summary,
          metadata: { staffTask: mapped },
        });
        return mapped;
      }
    }
  }

  await bookingStore.recordAuditEvent({
    actorEmail,
    action: auditAction,
    entityType: 'StaffTask',
    entityId: task.id,
    summary,
    metadata: { staffTask: task },
  });
  return task;
}

export async function createStaffTask(params: {
  title: string;
  category: StaffTaskCategory;
  hallId?: string;
  bookingId?: string;
  assignedTo: string;
  dueDate: string;
  notes?: string;
  createdBy: string;
}): Promise<StaffTask> {
  let hallName: string | null = null;
  if (params.hallId) {
    const hall = await getHallById(params.hallId);
    hallName = hall?.name || null;
  }

  let bookingReference: string | null = null;
  if (params.bookingId) {
    const booking = await bookingStore.getBookingById(params.bookingId);
    bookingReference = booking?.referenceNumber || null;
    if (!hallName && booking?.hallName) {
      hallName = booking.hallName;
    }
  }

  const nowIso = new Date().toISOString();
  const task: StaffTask = {
    id: `tsk-${Date.now().toString(36)}-${Math.floor(1000 + Math.random() * 9000)}`,
    title: params.title.trim(),
    category: params.category,
    hallId: params.hallId || null,
    hallName,
    bookingId: params.bookingId || null,
    bookingReference,
    assignedTo: params.assignedTo.trim(),
    dueDate: params.dueDate,
    notes: params.notes?.trim() || null,
    status: 'OPEN',
    createdBy: params.createdBy,
    completedAt: null,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  return persistTask(
    task,
    'STAFF_TASK_ASSIGNED',
    params.createdBy,
    `Assigned ${task.category} task "${task.title}" to ${task.assignedTo} (due ${task.dueDate})`
  );
}

export async function updateStaffTask(params: {
  id: string;
  status?: StaffTaskStatus;
  notes?: string;
  assignedTo?: string;
  dueDate?: string;
  actorEmail: string;
}): Promise<StaffTask> {
  const all = await listStaffTasks();
  const existing = all.find((t) => t.id === params.id);
  if (!existing) {
    throw new Error('Staff task not found.');
  }

  const nextStatus = params.status || existing.status;
  const nowIso = new Date().toISOString();
  const updated: StaffTask = {
    ...existing,
    status: nextStatus,
    notes: params.notes !== undefined ? params.notes.trim() || null : existing.notes,
    assignedTo: params.assignedTo ? params.assignedTo.trim() : existing.assignedTo,
    dueDate: params.dueDate || existing.dueDate,
    completedAt:
      nextStatus === 'COMPLETED' ? existing.completedAt || nowIso : null,
    updatedAt: nowIso,
  };

  return persistTask(
    updated,
    'STAFF_TASK_UPDATED',
    params.actorEmail,
    `Updated task "${updated.title}" (${updated.status}, owner: ${updated.assignedTo})`
  );
}

export async function deleteStaffTask(id: string, actorEmail: string): Promise<boolean> {
  if (isSupabaseConfigured()) {
    const adminClient = createAdminClient();
    if (adminClient) {
      await adminClient.from('staff_tasks').delete().eq('id', id);
    }
  }

  await bookingStore.recordAuditEvent({
    actorEmail,
    action: 'STAFF_TASK_DELETED',
    entityType: 'StaffTask',
    entityId: id,
    summary: `Deleted staff task ${id}`,
  });

  return true;
}
