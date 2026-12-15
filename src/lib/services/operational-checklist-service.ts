import { z } from 'zod';
import {
  Booking,
  OperationalChecklistCategory,
  OperationalChecklistItem,
  OperationalChecklistSummary,
} from '@/types';
import { isSupabaseConfigured, rethrowNextControlFlowError } from '@/lib/supabase/config';
import { createAdminClient } from '@/lib/supabase/server';
import { bookingStore } from '@/lib/services/booking-store';

export const OPERATIONAL_CHECKLIST_CATEGORIES: Array<{
  id: OperationalChecklistCategory;
  label: string;
  description: string;
}> = [
  {
    id: 'OPENING',
    label: 'Opening',
    description: 'Pre-event unlock, lighting, HVAC, and organizer check-in.',
  },
  {
    id: 'CLOSING',
    label: 'Closing',
    description: 'Post-event lockup, power-down, and premises clearance.',
  },
  {
    id: 'CLEANING',
    label: 'Cleaning',
    description: 'Floor sweep, waste disposal, restrooms, and surface sanitization.',
  },
  {
    id: 'SAFETY',
    label: 'Safety',
    description: 'Fire exits clear, extinguishers accessible, and emergency lighting.',
  },
  {
    id: 'EQUIPMENT_RETURN',
    label: 'Equipment Return',
    description: 'Verify all tables, chairs, AV gear, and keys returned intact.',
  },
];

const DEFAULT_TEMPLATE_ITEMS: Record<OperationalChecklistCategory, string[]> = {
  OPENING: [
    'Unlock main entrance & gate access per approved schedule',
    'Switch on hall lighting, HVAC / ventilation, and main power panels',
    'Verify room layout matches approved booking setup plan',
    'Verify organizer ID & booking reference at reception handover',
  ],
  SAFETY: [
    'Confirm all emergency exit doors are unlocked and unobstructed',
    'Verify fire extinguishers and first-aid kit are in place and accessible',
    'Check walkways, cables, and stage risers for trip hazards',
  ],
  CLEANING: [
    'Clear all trash bins and replace liners across main hall & lobby',
    'Sweep and mop main hall floor and catering/pantry area',
    'Sanitize restrooms and restock soap/paper supplies',
  ],
  EQUIPMENT_RETURN: [
    'Verify stage podium, microphones, and AV cables are powered off and stored',
    'Confirm tables and chairs are stacked/returned without damage',
    'Collect facility keycard / lockbox key from organizer and sign register',
  ],
  CLOSING: [
    'Confirm all guests and catering vendors have vacated the premises',
    'Turn off HVAC, stage lighting, AV racks, and non-essential circuits',
    'Lock all interior doors, side gates, and main entrance',
  ],
};

export const ChecklistUpdateSchema = z.object({
  itemId: z.string().min(1, 'Checklist item ID is required.'),
  isCompleted: z.boolean().optional(),
  hasIssue: z.boolean().optional(),
  issueNotes: z.string().trim().max(1000).nullable().optional(),
});

export const ChecklistAddItemSchema = z.object({
  category: z.enum(['OPENING', 'CLOSING', 'CLEANING', 'SAFETY', 'EQUIPMENT_RETURN']),
  title: z.string().trim().min(3, 'Task title must be at least 3 characters.').max(200),
});

interface DatabaseChecklistRow {
  id: string;
  booking_id: string;
  booking_reference: string;
  hall_id: string;
  category: OperationalChecklistCategory;
  title: string;
  is_completed: boolean;
  completed_by: string | null;
  completed_at: string | null;
  has_issue: boolean;
  issue_notes: string | null;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

const runtimeChecklistStore = new Map<string, OperationalChecklistItem[]>();

function mapRow(row: DatabaseChecklistRow): OperationalChecklistItem {
  return {
    id: row.id,
    bookingId: row.booking_id,
    bookingReference: row.booking_reference,
    hallId: row.hall_id,
    category: row.category,
    title: row.title,
    isCompleted: Boolean(row.is_completed),
    completedBy: row.completed_by,
    completedAt: row.completed_at,
    hasIssue: Boolean(row.has_issue),
    issueNotes: row.issue_notes,
    sortOrder: Number(row.sort_order),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function isMissingTableError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === '42P01' ||
    error.code === 'PGRST205' ||
    Boolean(error.message?.includes('operational_checklist_items'))
  );
}

function buildInitialItemsForBooking(booking: Booking): OperationalChecklistItem[] {
  const nowIso = new Date().toISOString();
  const items: OperationalChecklistItem[] = [];
  let sortOrder = 1;

  for (const cat of OPERATIONAL_CHECKLIST_CATEGORIES) {
    const baseTitles = [...DEFAULT_TEMPLATE_ITEMS[cat.id]];

    if (cat.id === 'OPENING') {
      const setupMins = typeof booking.setupMinutes === 'number' ? booking.setupMinutes : 30;
      const layoutLabel = booking.roomLayout || 'Standard';
      baseTitles[2] = `Verify room layout (${layoutLabel}) and open hall ${setupMins} mins early for setup`;
    }

    if (cat.id === 'CLOSING') {
      const cleanupMins = typeof booking.cleanupMinutes === 'number' ? booking.cleanupMinutes : 30;
      baseTitles[0] = `Confirm all guests and vendors clear premises within ${cleanupMins}-min cleanup window`;
    }

    if (cat.id === 'EQUIPMENT_RETURN' && booking.equipmentRequests?.length) {
      for (const eq of booking.equipmentRequests) {
        if (eq.quantity > 0) {
          baseTitles.unshift(`Return & inspect requested ${eq.id} (Qty: ${eq.quantity})`);
        }
      }
    }

    for (const title of baseTitles) {
      items.push({
        id: `chk-${booking.id}-${cat.id.toLowerCase()}-${sortOrder}`,
        bookingId: booking.id,
        bookingReference: booking.referenceNumber,
        hallId: booking.hallId,
        category: cat.id,
        title,
        isCompleted: false,
        completedBy: null,
        completedAt: null,
        hasIssue: false,
        issueNotes: null,
        sortOrder,
        createdAt: nowIso,
        updatedAt: nowIso,
      });
      sortOrder++;
    }
  }

  return items;
}

export function computeChecklistSummary(
  items: OperationalChecklistItem[]
): OperationalChecklistSummary {
  const byCategory: OperationalChecklistSummary['byCategory'] = {
    OPENING: { total: 0, completed: 0, issuesCount: 0 },
    CLOSING: { total: 0, completed: 0, issuesCount: 0 },
    CLEANING: { total: 0, completed: 0, issuesCount: 0 },
    SAFETY: { total: 0, completed: 0, issuesCount: 0 },
    EQUIPMENT_RETURN: { total: 0, completed: 0, issuesCount: 0 },
  };

  let completed = 0;
  let issuesCount = 0;

  for (const item of items) {
    const bucket = byCategory[item.category];
    if (bucket) {
      bucket.total++;
      if (item.isCompleted) bucket.completed++;
      if (item.hasIssue) bucket.issuesCount++;
    }
    if (item.isCompleted) completed++;
    if (item.hasIssue) issuesCount++;
  }

  return {
    total: items.length,
    completed,
    issuesCount,
    byCategory,
  };
}

export async function getOrInitChecklistForBooking(
  booking: Booking
): Promise<OperationalChecklistItem[]> {
  if (isSupabaseConfigured()) {
    try {
      const adminClient = createAdminClient();
      if (adminClient) {
        const { data, error } = await adminClient
          .from('operational_checklist_items')
          .select('*')
          .eq('booking_id', booking.id)
          .order('sort_order', { ascending: true });

        if (!error && data && data.length > 0) {
          return (data as unknown as DatabaseChecklistRow[]).map(mapRow);
        }

        if (!error && (!data || data.length === 0)) {
          const initial = buildInitialItemsForBooking(booking);
          const { data: inserted, error: insertError } = await adminClient
            .from('operational_checklist_items')
            .insert(
              initial.map((item) => ({
                id: item.id,
                booking_id: item.bookingId,
                booking_reference: item.bookingReference,
                hall_id: item.hallId,
                category: item.category,
                title: item.title,
                is_completed: item.isCompleted,
                completed_by: item.completedBy,
                completed_at: item.completedAt,
                has_issue: item.hasIssue,
                issue_notes: item.issueNotes,
                sort_order: item.sortOrder,
                created_at: item.createdAt,
                updated_at: item.updatedAt,
              }))
            )
            .select('*')
            .order('sort_order', { ascending: true });

          if (!insertError && inserted) {
            return (inserted as unknown as DatabaseChecklistRow[]).map(mapRow);
          }
        } else if (error && !isMissingTableError(error)) {
          console.error('Operational checklist DB error:', error);
        }
      }
    } catch (err) {
      rethrowNextControlFlowError(err);
    }
  }

  const existing = runtimeChecklistStore.get(booking.id);
  if (existing && existing.length > 0) {
    return existing;
  }

  const initial = buildInitialItemsForBooking(booking);
  runtimeChecklistStore.set(booking.id, initial);
  return initial;
}

export async function updateChecklistItem(
  booking: Booking,
  itemId: string,
  patch: {
    isCompleted?: boolean;
    hasIssue?: boolean;
    issueNotes?: string | null;
  },
  actor: { id?: string | null; email: string }
): Promise<OperationalChecklistItem | null> {
  const items = await getOrInitChecklistForBooking(booking);
  const target = items.find((i) => i.id === itemId);
  if (!target) {
    return null;
  }

  const nowIso = new Date().toISOString();
  const nextCompleted =
    typeof patch.isCompleted === 'boolean' ? patch.isCompleted : target.isCompleted;
  const nextHasIssue =
    typeof patch.hasIssue === 'boolean' ? patch.hasIssue : target.hasIssue;
  const nextIssueNotes =
    patch.issueNotes !== undefined ? patch.issueNotes : target.issueNotes ?? null;

  const updated: OperationalChecklistItem = {
    ...target,
    isCompleted: nextCompleted,
    completedBy: nextCompleted ? target.completedBy || actor.email : null,
    completedAt: nextCompleted ? target.completedAt || nowIso : null,
    hasIssue: nextHasIssue,
    issueNotes: nextIssueNotes,
    updatedAt: nowIso,
  };

  if (isSupabaseConfigured()) {
    try {
      const adminClient = createAdminClient();
      if (adminClient) {
        const { data, error } = await adminClient
          .from('operational_checklist_items')
          .update({
            is_completed: updated.isCompleted,
            completed_by: updated.completedBy,
            completed_at: updated.completedAt,
            has_issue: updated.hasIssue,
            issue_notes: updated.issueNotes,
            updated_at: updated.updatedAt,
          })
          .eq('id', itemId)
          .eq('booking_id', booking.id)
          .select('*')
          .single();

        if (!error && data) {
          const mapped = mapRow(data as unknown as DatabaseChecklistRow);
          await recordChecklistAudit(booking, mapped, actor);
          return mapped;
        }
      }
    } catch (err) {
      rethrowNextControlFlowError(err);
    }
  }

  const nextList = items.map((i) => (i.id === itemId ? updated : i));
  runtimeChecklistStore.set(booking.id, nextList);
  await recordChecklistAudit(booking, updated, actor);
  return updated;
}

export async function addCustomChecklistItem(
  booking: Booking,
  input: { category: OperationalChecklistCategory; title: string },
  actor: { id?: string | null; email: string }
): Promise<OperationalChecklistItem> {
  const existing = await getOrInitChecklistForBooking(booking);
  const nowIso = new Date().toISOString();
  const maxSort = existing.reduce((max, i) => Math.max(max, i.sortOrder), 0);

  const newItem: OperationalChecklistItem = {
    id: `chk-${booking.id}-custom-${Date.now().toString(36)}`,
    bookingId: booking.id,
    bookingReference: booking.referenceNumber,
    hallId: booking.hallId,
    category: input.category,
    title: input.title.trim(),
    isCompleted: false,
    completedBy: null,
    completedAt: null,
    hasIssue: false,
    issueNotes: null,
    sortOrder: maxSort + 1,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  if (isSupabaseConfigured()) {
    try {
      const adminClient = createAdminClient();
      if (adminClient) {
        const { data, error } = await adminClient
          .from('operational_checklist_items')
          .insert({
            id: newItem.id,
            booking_id: newItem.bookingId,
            booking_reference: newItem.bookingReference,
            hall_id: newItem.hallId,
            category: newItem.category,
            title: newItem.title,
            is_completed: false,
            has_issue: false,
            sort_order: newItem.sortOrder,
            created_at: newItem.createdAt,
            updated_at: newItem.updatedAt,
          })
          .select('*')
          .single();

        if (!error && data) {
          return mapRow(data as unknown as DatabaseChecklistRow);
        }
      }
    } catch (err) {
      rethrowNextControlFlowError(err);
    }
  }

  runtimeChecklistStore.set(booking.id, [...existing, newItem]);
  try {
    await bookingStore.recordAuditEvent({
      actorId: actor.id || null,
      actorEmail: actor.email,
      action: 'OPERATIONAL_CHECKLIST_ITEM_ADDED',
      entityType: 'Booking',
      entityId: booking.id,
      summary: `Added ${input.category} checklist task "${newItem.title}" to ${booking.referenceNumber}`,
    });
  } catch {
    // Non-blocking audit
  }
  return newItem;
}

async function recordChecklistAudit(
  booking: Booking,
  item: OperationalChecklistItem,
  actor: { id?: string | null; email: string }
) {
  try {
    await bookingStore.recordAuditEvent({
      actorId: actor.id || null,
      actorEmail: actor.email,
      action: item.hasIssue
        ? 'OPERATIONAL_CHECKLIST_ISSUE_LOGGED'
        : 'OPERATIONAL_CHECKLIST_TASK_UPDATED',
      entityType: 'Booking',
      entityId: booking.id,
      summary: item.hasIssue
        ? `Checklist issue flagged on ${booking.referenceNumber} (${item.category}): ${item.title}`
        : `Checklist task ${item.isCompleted ? 'completed' : 'reopened'} on ${booking.referenceNumber} (${item.category}): ${item.title}`,
      metadata: {
        itemId: item.id,
        category: item.category,
        isCompleted: item.isCompleted,
        hasIssue: item.hasIssue,
        issueNotes: item.issueNotes || null,
      },
    });
  } catch {
    // Non-blocking audit log
  }
}
