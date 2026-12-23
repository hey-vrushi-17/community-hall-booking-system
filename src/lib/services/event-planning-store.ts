import {
  Booking,
  EventPlanningCategory,
  EventPlanningTask,
  EventPlanningTemplate,
} from '@/types';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createAdminClient } from '@/lib/supabase/server';
import { bookingStore } from '@/lib/services/booking-store';

interface DbTemplateRow {
  id: string;
  event_type: string;
  title: string;
  category: EventPlanningCategory;
  days_before_event: number;
  is_staff_prep: boolean;
  created_by: string | null;
  created_at: string;
}

interface DbTaskRow {
  id: string;
  booking_id: string;
  user_id: string | null;
  title: string;
  category: EventPlanningCategory;
  due_date: string | null;
  completed: boolean;
  completed_at: string | null;
  is_custom: boolean;
  assigned_staff_email: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

const DEFAULT_TEMPLATES: Array<Omit<EventPlanningTemplate, 'id' | 'createdAt'>> = [
  {
    eventType: 'DEFAULT',
    title: 'Confirm room seating layout & guest count',
    category: 'SEATING',
    daysBeforeEvent: 5,
    isStaffPrep: false,
    createdBy: 'system@civic.local',
  },
  {
    eventType: 'DEFAULT',
    title: 'Finalize catering setup & kitchen staging schedule',
    category: 'CATERING',
    daysBeforeEvent: 4,
    isStaffPrep: false,
    createdBy: 'system@civic.local',
  },
  {
    eventType: 'DEFAULT',
    title: 'Approve stage & hall decoration plan (no wall adhesives)',
    category: 'DECORATION',
    daysBeforeEvent: 3,
    isStaffPrep: false,
    createdBy: 'system@civic.local',
  },
  {
    eventType: 'DEFAULT',
    title: 'Test microphones, projector, and AV equipment',
    category: 'EQUIPMENT',
    daysBeforeEvent: 1,
    isStaffPrep: false,
    createdBy: 'system@civic.local',
  },
  {
    eventType: 'DEFAULT',
    title: 'Hall pre-event cleaning, HVAC & lighting check',
    category: 'FACILITY_PREP',
    daysBeforeEvent: 1,
    isStaffPrep: true,
    createdBy: 'system@civic.local',
  },
];

const runtimeTemplates = new Map<string, EventPlanningTemplate>(
  DEFAULT_TEMPLATES.map((t, idx) => [
    `tpl-default-${idx + 1}`,
    { ...t, id: `tpl-default-${idx + 1}`, createdAt: '2026-01-01T00:00:00.000Z' },
  ])
);

const runtimeTasksByBooking = new Map<string, EventPlanningTask[]>();

function isMissingPlanningTable(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === '42P01' ||
    error.code === 'PGRST205' ||
    Boolean(error.message?.includes('event_planning_templates')) ||
    Boolean(error.message?.includes('booking_planning_tasks'))
  );
}

function mapTemplateRow(row: DbTemplateRow): EventPlanningTemplate {
  return {
    id: row.id,
    eventType: row.event_type,
    title: row.title,
    category: row.category,
    daysBeforeEvent: Number(row.days_before_event || 1),
    isStaffPrep: Boolean(row.is_staff_prep),
    createdBy: row.created_by,
    createdAt: row.created_at,
  };
}

function mapTaskRow(row: DbTaskRow): EventPlanningTask {
  return {
    id: row.id,
    bookingId: row.booking_id,
    userId: row.user_id,
    title: row.title,
    category: row.category,
    dueDate: row.due_date,
    completed: Boolean(row.completed),
    completedAt: row.completed_at,
    isCustom: Boolean(row.is_custom),
    assignedStaffEmail: row.assigned_staff_email,
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function computeDueDate(startTimeIso: string, daysBefore: number): string {
  const dt = new Date(new Date(startTimeIso).getTime() - daysBefore * 86_400_000);
  return dt.toISOString().slice(0, 10);
}

export async function listPlanningTemplates(): Promise<EventPlanningTemplate[]> {
  if (isSupabaseConfigured()) {
    const adminClient = createAdminClient();
    if (adminClient) {
      const { data, error } = await adminClient
        .from('event_planning_templates')
        .select('*')
        .order('event_type', { ascending: true })
        .order('days_before_event', { ascending: false });

      if (!error && Array.isArray(data) && data.length > 0) {
        return (data as unknown as DbTemplateRow[]).map(mapTemplateRow);
      }
      if (error && !isMissingPlanningTable(error)) {
        console.error('Failed to list planning templates:', error);
      }
    }
  }
  return Array.from(runtimeTemplates.values());
}

export async function createPlanningTemplate(
  input: {
    eventType: string;
    title: string;
    category: EventPlanningCategory;
    daysBeforeEvent: number;
    isStaffPrep?: boolean;
  },
  actorEmail: string
): Promise<EventPlanningTemplate> {
  const nowIso = new Date().toISOString();
  const id = `tpl-${Date.now().toString(36)}-${Math.floor(100 + Math.random() * 900)}`;

  let created: EventPlanningTemplate = {
    id,
    eventType: input.eventType.trim() || 'DEFAULT',
    title: input.title.trim(),
    category: input.category,
    daysBeforeEvent: Math.max(0, Math.min(90, input.daysBeforeEvent)),
    isStaffPrep: Boolean(input.isStaffPrep),
    createdBy: actorEmail,
    createdAt: nowIso,
  };

  if (isSupabaseConfigured()) {
    const adminClient = createAdminClient();
    if (adminClient) {
      const { data, error } = await adminClient
        .from('event_planning_templates')
        .insert({
          event_type: created.eventType,
          title: created.title,
          category: created.category,
          days_before_event: created.daysBeforeEvent,
          is_staff_prep: created.isStaffPrep,
          created_by: actorEmail,
          created_at: nowIso,
        })
        .select('*')
        .single();

      if (!error && data) {
        created = mapTemplateRow(data as unknown as DbTemplateRow);
      } else if (error && !isMissingPlanningTable(error)) {
        throw new Error(error.message || 'Failed to create planning template.');
      }
    }
  }

  if (!isSupabaseConfigured()) {
    runtimeTemplates.set(created.id, created);
  }

  await bookingStore.recordAuditEvent({
    actorEmail,
    action: 'PLANNING_TEMPLATE_CREATED',
    entityType: 'Booking',
    entityId: created.id,
    summary: `Added checklist template "${created.title}" (${created.category}) for ${created.eventType}.`,
  });

  return created;
}

export async function deletePlanningTemplate(id: string, actorEmail: string): Promise<boolean> {
  if (isSupabaseConfigured()) {
    const adminClient = createAdminClient();
    if (adminClient) {
      const { error } = await adminClient
        .from('event_planning_templates')
        .delete()
        .eq('id', id);
      if (!error) {
        await bookingStore.recordAuditEvent({
          actorEmail,
          action: 'PLANNING_TEMPLATE_DELETED',
          entityType: 'Booking',
          entityId: id,
          summary: `Removed checklist template ${id}.`,
        });
        return true;
      }
      if (!isMissingPlanningTable(error)) {
        throw new Error(error.message || 'Failed to delete planning template.');
      }
    }
  }

  return runtimeTemplates.delete(id);
}

export async function getOrInitBookingPlanningTasks(
  booking: Booking
): Promise<EventPlanningTask[]> {
  if (isSupabaseConfigured()) {
    const adminClient = createAdminClient();
    if (adminClient) {
      const { data, error } = await adminClient
        .from('booking_planning_tasks')
        .select('*')
        .eq('booking_id', booking.id)
        .order('due_date', { ascending: true })
        .order('created_at', { ascending: true });

      if (!error && Array.isArray(data) && data.length > 0) {
        return (data as unknown as DbTaskRow[]).map(mapTaskRow);
      }

      if (!error && Array.isArray(data) && data.length === 0) {
        const templates = await listPlanningTemplates();
        const matching = templates.filter(
          (t) =>
            t.eventType === 'DEFAULT' ||
            t.eventType.toLowerCase() === booking.eventType.toLowerCase()
        );
        const nowIso = new Date().toISOString();
        const seedRows = matching.map((t) => ({
          booking_id: booking.id,
          user_id: booking.userId || null,
          title: t.title,
          category: t.category,
          due_date: computeDueDate(booking.startTime, t.daysBeforeEvent),
          completed: false,
          is_custom: false,
          created_at: nowIso,
          updated_at: nowIso,
        }));
        if (seedRows.length > 0) {
          const { data: inserted, error: insErr } = await adminClient
            .from('booking_planning_tasks')
            .insert(seedRows)
            .select('*');
          if (!insErr && Array.isArray(inserted)) {
            return (inserted as unknown as DbTaskRow[]).map(mapTaskRow);
          }
        }
      }
    }
  }

  const existing = runtimeTasksByBooking.get(booking.id);
  if (existing) return existing;

  const templates = await listPlanningTemplates();
  const matching = templates.filter(
    (t) =>
      t.eventType === 'DEFAULT' ||
      t.eventType.toLowerCase() === booking.eventType.toLowerCase()
  );
  const nowIso = new Date().toISOString();
  const seeded: EventPlanningTask[] = matching.map((t, idx) => ({
    id: `ptask-${booking.id}-${idx + 1}`,
    bookingId: booking.id,
    userId: booking.userId || null,
    title: t.title,
    category: t.category,
    dueDate: computeDueDate(booking.startTime, t.daysBeforeEvent),
    completed: false,
    completedAt: null,
    isCustom: false,
    assignedStaffEmail: null,
    notes: null,
    createdAt: nowIso,
    updatedAt: nowIso,
  }));
  runtimeTasksByBooking.set(booking.id, seeded);
  return seeded;
}

export async function addBookingPlanningTask(params: {
  booking: Booking;
  title: string;
  category: EventPlanningCategory;
  dueDate?: string | null;
  notes?: string | null;
  isCustom?: boolean;
}): Promise<EventPlanningTask> {
  const nowIso = new Date().toISOString();
  const id = `ptask-${Date.now().toString(36)}-${Math.floor(100 + Math.random() * 900)}`;

  let created: EventPlanningTask = {
    id,
    bookingId: params.booking.id,
    userId: params.booking.userId || null,
    title: params.title.trim(),
    category: params.category,
    dueDate: params.dueDate || null,
    completed: false,
    completedAt: null,
    isCustom: params.isCustom ?? true,
    assignedStaffEmail: null,
    notes: params.notes?.trim() || null,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  if (isSupabaseConfigured()) {
    const adminClient = createAdminClient();
    if (adminClient) {
      const { data, error } = await adminClient
        .from('booking_planning_tasks')
        .insert({
          booking_id: created.bookingId,
          user_id: created.userId,
          title: created.title,
          category: created.category,
          due_date: created.dueDate,
          completed: false,
          is_custom: created.isCustom,
          notes: created.notes,
          created_at: nowIso,
          updated_at: nowIso,
        })
        .select('*')
        .single();

      if (!error && data) {
        created = mapTaskRow(data as unknown as DbTaskRow);
        return created;
      }
      if (error && !isMissingPlanningTable(error)) {
        throw new Error(error.message || 'Failed to add planning task.');
      }
    }
  }

  const list = await getOrInitBookingPlanningTasks(params.booking);
  runtimeTasksByBooking.set(params.booking.id, [...list, created]);
  return created;
}

export async function updateBookingPlanningTask(params: {
  booking: Booking;
  taskId: string;
  completed?: boolean;
  dueDate?: string | null;
  assignedStaffEmail?: string | null;
}): Promise<EventPlanningTask | null> {
  const nowIso = new Date().toISOString();

  if (isSupabaseConfigured()) {
    const adminClient = createAdminClient();
    if (adminClient) {
      const payload: Record<string, unknown> = { updated_at: nowIso };
      if (params.completed !== undefined) {
        payload.completed = params.completed;
        payload.completed_at = params.completed ? nowIso : null;
      }
      if (params.dueDate !== undefined) payload.due_date = params.dueDate;
      if (params.assignedStaffEmail !== undefined) {
        payload.assigned_staff_email = params.assignedStaffEmail;
      }

      const { data, error } = await adminClient
        .from('booking_planning_tasks')
        .update(payload)
        .eq('id', params.taskId)
        .eq('booking_id', params.booking.id)
        .select('*')
        .maybeSingle();

      if (!error && data) {
        return mapTaskRow(data as unknown as DbTaskRow);
      }
      if (error && !isMissingPlanningTable(error)) {
        throw new Error(error.message || 'Failed to update planning task.');
      }
    }
  }

  const list = await getOrInitBookingPlanningTasks(params.booking);
  let updatedItem: EventPlanningTask | null = null;
  const next = list.map((t) => {
    if (t.id !== params.taskId) return t;
    updatedItem = {
      ...t,
      completed: params.completed !== undefined ? params.completed : t.completed,
      completedAt:
        params.completed !== undefined ? (params.completed ? nowIso : null) : t.completedAt,
      dueDate: params.dueDate !== undefined ? params.dueDate : t.dueDate,
      assignedStaffEmail:
        params.assignedStaffEmail !== undefined ? params.assignedStaffEmail : t.assignedStaffEmail,
      updatedAt: nowIso,
    };
    return updatedItem;
  });
  runtimeTasksByBooking.set(params.booking.id, next);
  return updatedItem;
}

export async function deleteBookingPlanningTask(
  bookingId: string,
  taskId: string
): Promise<boolean> {
  if (isSupabaseConfigured()) {
    const adminClient = createAdminClient();
    if (adminClient) {
      const { error } = await adminClient
        .from('booking_planning_tasks')
        .delete()
        .eq('id', taskId)
        .eq('booking_id', bookingId);
      if (!error) return true;
      if (!isMissingPlanningTable(error)) {
        throw new Error(error.message || 'Failed to delete planning task.');
      }
    }
  }

  const list = runtimeTasksByBooking.get(bookingId) || [];
  runtimeTasksByBooking.set(
    bookingId,
    list.filter((t) => t.id !== taskId)
  );
  return true;
}
