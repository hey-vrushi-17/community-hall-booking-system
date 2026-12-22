import {
  HallInventoryHistoryEntry,
  HallInventoryItem,
  InventoryCategory,
  InventoryCondition,
} from '@/types';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createAdminClient } from '@/lib/supabase/server';
import { bookingStore } from '@/lib/services/booking-store';
import { getAllHallsAdmin, getHallById } from '@/lib/services/hall-service';

interface DbInventoryRow {
  id: string;
  hall_id: string;
  hall_name: string;
  item_name: string;
  category: InventoryCategory;
  equipment_key: string | null;
  total_quantity: number;
  available_quantity: number;
  damaged_quantity: number;
  missing_quantity: number;
  condition: InventoryCondition;
  repair_scheduled_date: string | null;
  repair_notes: string | null;
  last_inspected_at: string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
}

interface DbInventoryHistoryRow {
  id: string;
  inventory_item_id: string;
  hall_id: string;
  action: string;
  summary: string;
  actor_email: string;
  previous_quantity: number | null;
  new_quantity: number | null;
  created_at: string;
}

const runtimeInventory = new Map<string, HallInventoryItem>();
const runtimeInventoryHistory: HallInventoryHistoryEntry[] = [];
let runtimeSeeded = false;

function isMissingInventoryTable(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === '42P01' ||
    error.code === 'PGRST205' ||
    Boolean(error.message?.includes('hall_inventory_'))
  );
}

function mapInventoryRow(row: DbInventoryRow): HallInventoryItem {
  return {
    id: row.id,
    hallId: row.hall_id,
    hallName: row.hall_name,
    itemName: row.item_name,
    category: row.category,
    equipmentKey: row.equipment_key,
    totalQuantity: Number(row.total_quantity || 0),
    availableQuantity: Number(row.available_quantity || 0),
    damagedQuantity: Number(row.damaged_quantity || 0),
    missingQuantity: Number(row.missing_quantity || 0),
    condition: row.condition,
    repairScheduledDate: row.repair_scheduled_date,
    repairNotes: row.repair_notes,
    lastInspectedAt: row.last_inspected_at,
    updatedBy: row.updated_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapHistoryRow(row: DbInventoryHistoryRow): HallInventoryHistoryEntry {
  return {
    id: row.id,
    inventoryItemId: row.inventory_item_id,
    hallId: row.hall_id,
    action: row.action,
    summary: row.summary,
    actorEmail: row.actor_email,
    previousQuantity: row.previous_quantity,
    newQuantity: row.new_quantity,
    createdAt: row.created_at,
  };
}

async function ensureSampleInventorySeeded() {
  if (runtimeSeeded) return;
  runtimeSeeded = true;
  const halls = await getAllHallsAdmin(true);
  const nowIso = new Date().toISOString();

  for (const hall of halls.slice(0, 8)) {
    const chairTotal = Math.min(300, Math.max(40, hall.capacity));
    const tableTotal = Math.min(60, Math.max(8, Math.floor(hall.capacity / 6)));
    const defaults: Array<Omit<HallInventoryItem, 'id' | 'createdAt' | 'updatedAt'>> = [
      {
        hallId: hall.id,
        hallName: hall.name,
        itemName: 'Banquet & Auditorium Chairs',
        category: 'CHAIRS',
        equipmentKey: 'chairs',
        totalQuantity: chairTotal,
        availableQuantity: chairTotal,
        damagedQuantity: 0,
        missingQuantity: 0,
        condition: 'GOOD',
        repairScheduledDate: null,
        repairNotes: null,
        lastInspectedAt: nowIso,
        updatedBy: 'system@civic.local',
      },
      {
        hallId: hall.id,
        hallName: hall.name,
        itemName: 'Folding Tables (6-ft)',
        category: 'TABLES',
        equipmentKey: 'tables',
        totalQuantity: tableTotal,
        availableQuantity: tableTotal,
        damagedQuantity: 0,
        missingQuantity: 0,
        condition: 'GOOD',
        repairScheduledDate: null,
        repairNotes: null,
        lastInspectedAt: nowIso,
        updatedBy: 'system@civic.local',
      },
      {
        hallId: hall.id,
        hallName: hall.name,
        itemName: 'HD Multimedia Projector',
        category: 'PROJECTORS',
        equipmentKey: 'projector',
        totalQuantity: 2,
        availableQuantity: 2,
        damagedQuantity: 0,
        missingQuantity: 0,
        condition: 'EXCELLENT',
        repairScheduledDate: null,
        repairNotes: null,
        lastInspectedAt: nowIso,
        updatedBy: 'system@civic.local',
      },
      {
        hallId: hall.id,
        hallName: hall.name,
        itemName: 'PA Speakers & Wireless Microphones',
        category: 'SPEAKERS',
        equipmentKey: 'microphones',
        totalQuantity: 4,
        availableQuantity: 4,
        damagedQuantity: 0,
        missingQuantity: 0,
        condition: 'GOOD',
        repairScheduledDate: null,
        repairNotes: null,
        lastInspectedAt: nowIso,
        updatedBy: 'system@civic.local',
      },
      {
        hallId: hall.id,
        hallName: hall.name,
        itemName: 'Split / Central Air Conditioning Units',
        category: 'AIR_CONDITIONERS',
        equipmentKey: null,
        totalQuantity: 4,
        availableQuantity: 4,
        damagedQuantity: 0,
        missingQuantity: 0,
        condition: 'GOOD',
        repairScheduledDate: null,
        repairNotes: null,
        lastInspectedAt: nowIso,
        updatedBy: 'system@civic.local',
      },
      {
        hallId: hall.id,
        hallName: hall.name,
        itemName: 'Catering Prep & Kitchen Equipment Set',
        category: 'KITCHEN_EQUIPMENT',
        equipmentKey: null,
        totalQuantity: 2,
        availableQuantity: 2,
        damagedQuantity: 0,
        missingQuantity: 0,
        condition: 'FAIR',
        repairScheduledDate: null,
        repairNotes: null,
        lastInspectedAt: nowIso,
        updatedBy: 'system@civic.local',
      },
    ];

    defaults.forEach((item, idx) => {
      const id = `inv-${hall.id}-${idx + 1}`;
      runtimeInventory.set(id, {
        ...item,
        id,
        createdAt: nowIso,
        updatedAt: nowIso,
      });
    });
  }
}

export async function listHallInventory(filters?: {
  hallId?: string;
  category?: InventoryCategory;
  condition?: InventoryCondition;
  search?: string;
}): Promise<HallInventoryItem[]> {
  if (isSupabaseConfigured()) {
    const adminClient = createAdminClient();
    if (adminClient) {
      let query = adminClient
        .from('hall_inventory_items')
        .select('*')
        .order('hall_name', { ascending: true })
        .order('item_name', { ascending: true });

      if (filters?.hallId) query = query.eq('hall_id', filters.hallId);
      if (filters?.category) query = query.eq('category', filters.category);
      if (filters?.condition) query = query.eq('condition', filters.condition);

      const { data, error } = await query;
      if (!error && Array.isArray(data) && data.length > 0) {
        const mapped = (data as unknown as DbInventoryRow[]).map(mapInventoryRow);
        if (filters?.search?.trim()) {
          const q = filters.search.trim().toLowerCase();
          return mapped.filter(
            (item) =>
              item.itemName.toLowerCase().includes(q) ||
              item.hallName.toLowerCase().includes(q) ||
              item.category.toLowerCase().includes(q)
          );
        }
        return mapped;
      }
      if (error && !isMissingInventoryTable(error)) {
        console.error('Failed to list hall inventory:', error);
      }
    }
  }

  await ensureSampleInventorySeeded();
  const q = filters?.search?.trim().toLowerCase() || '';
  return Array.from(runtimeInventory.values())
    .filter((item) => {
      if (filters?.hallId && item.hallId !== filters.hallId) return false;
      if (filters?.category && item.category !== filters.category) return false;
      if (filters?.condition && item.condition !== filters.condition) return false;
      if (q) {
        return (
          item.itemName.toLowerCase().includes(q) ||
          item.hallName.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q)
        );
      }
      return true;
    })
    .sort((a, b) => a.hallName.localeCompare(b.hallName) || a.itemName.localeCompare(b.itemName));
}

export async function listInventoryHistory(hallId?: string): Promise<HallInventoryHistoryEntry[]> {
  if (isSupabaseConfigured()) {
    const adminClient = createAdminClient();
    if (adminClient) {
      let query = adminClient
        .from('hall_inventory_history')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(100);
      if (hallId) query = query.eq('hall_id', hallId);

      const { data, error } = await query;
      if (!error && Array.isArray(data)) {
        return (data as unknown as DbInventoryHistoryRow[]).map(mapHistoryRow);
      }
      if (error && !isMissingInventoryTable(error)) {
        console.error('Failed to list inventory history:', error);
      }
    }
  }

  return runtimeInventoryHistory
    .filter((h) => !hallId || h.hallId === hallId)
    .slice(0, 100);
}

function validateQuantities(params: {
  totalQuantity: number;
  availableQuantity: number;
  damagedQuantity: number;
  missingQuantity: number;
}) {
  if (params.totalQuantity < 0 || params.availableQuantity < 0 || params.damagedQuantity < 0 || params.missingQuantity < 0) {
    throw new Error('Inventory quantities cannot be negative.');
  }
  if (params.availableQuantity > params.totalQuantity) {
    throw new Error('Available quantity cannot exceed total quantity.');
  }
  if (params.damagedQuantity + params.missingQuantity > params.totalQuantity) {
    throw new Error('Combined damaged and missing quantity cannot exceed total quantity.');
  }
  if (params.availableQuantity + params.damagedQuantity + params.missingQuantity > params.totalQuantity) {
    throw new Error('Available + damaged + missing quantities cannot exceed total quantity.');
  }
}

async function recordInventoryHistory(entry: Omit<HallInventoryHistoryEntry, 'id' | 'createdAt'>) {
  const nowIso = new Date().toISOString();
  const id = `invhist-${Date.now().toString(36)}-${Math.floor(100 + Math.random() * 900)}`;

  if (isSupabaseConfigured()) {
    const adminClient = createAdminClient();
    if (adminClient) {
      const { error } = await adminClient.from('hall_inventory_history').insert({
        inventory_item_id: entry.inventoryItemId,
        hall_id: entry.hallId,
        action: entry.action,
        summary: entry.summary,
        actor_email: entry.actorEmail,
        previous_quantity: entry.previousQuantity ?? null,
        new_quantity: entry.newQuantity ?? null,
        created_at: nowIso,
      });
      if (error && !isMissingInventoryTable(error)) {
        console.error('Inventory history insert error:', error);
      }
    }
  }

  runtimeInventoryHistory.unshift({
    ...entry,
    id,
    createdAt: nowIso,
  });

  await bookingStore.recordAuditEvent({
    actorEmail: entry.actorEmail,
    action: `INVENTORY_${entry.action}`,
    entityType: 'Hall',
    entityId: entry.hallId,
    summary: entry.summary,
    metadata: {
      inventoryItemId: entry.inventoryItemId,
      previousQuantity: entry.previousQuantity,
      newQuantity: entry.newQuantity,
    },
  });
}

export async function createInventoryItem(
  input: {
    hallId: string;
    itemName: string;
    category: InventoryCategory;
    equipmentKey?: string | null;
    totalQuantity: number;
    availableQuantity: number;
    damagedQuantity?: number;
    missingQuantity?: number;
    condition: InventoryCondition;
    repairScheduledDate?: string | null;
    repairNotes?: string | null;
  },
  actorEmail: string
): Promise<HallInventoryItem> {
  const hall = await getHallById(input.hallId);
  if (!hall) {
    throw new Error('Selected hall does not exist.');
  }

  const damagedQuantity = input.damagedQuantity ?? 0;
  const missingQuantity = input.missingQuantity ?? 0;
  validateQuantities({
    totalQuantity: input.totalQuantity,
    availableQuantity: input.availableQuantity,
    damagedQuantity,
    missingQuantity,
  });

  const nowIso = new Date().toISOString();
  const id = `inv-${Date.now().toString(36)}-${Math.floor(100 + Math.random() * 900)}`;

  let created: HallInventoryItem = {
    id,
    hallId: hall.id,
    hallName: hall.name,
    itemName: input.itemName.trim(),
    category: input.category,
    equipmentKey: input.equipmentKey || null,
    totalQuantity: input.totalQuantity,
    availableQuantity: input.availableQuantity,
    damagedQuantity,
    missingQuantity,
    condition: input.condition,
    repairScheduledDate: input.repairScheduledDate || null,
    repairNotes: input.repairNotes?.trim() || null,
    lastInspectedAt: nowIso,
    updatedBy: actorEmail,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  if (isSupabaseConfigured()) {
    const adminClient = createAdminClient();
    if (adminClient) {
      const { data, error } = await adminClient
        .from('hall_inventory_items')
        .insert({
          hall_id: created.hallId,
          hall_name: created.hallName,
          item_name: created.itemName,
          category: created.category,
          equipment_key: created.equipmentKey,
          total_quantity: created.totalQuantity,
          available_quantity: created.availableQuantity,
          damaged_quantity: created.damagedQuantity,
          missing_quantity: created.missingQuantity,
          condition: created.condition,
          repair_scheduled_date: created.repairScheduledDate,
          repair_notes: created.repairNotes,
          last_inspected_at: nowIso,
          updated_by: actorEmail,
          created_at: nowIso,
          updated_at: nowIso,
        })
        .select('*')
        .single();

      if (!error && data) {
        created = mapInventoryRow(data as unknown as DbInventoryRow);
      } else if (error && !isMissingInventoryTable(error)) {
        throw new Error(error.message || 'Failed to create inventory item.');
      }
    }
  }

  if (!isSupabaseConfigured()) {
    await ensureSampleInventorySeeded();
    runtimeInventory.set(created.id, created);
  }

  await recordInventoryHistory({
    inventoryItemId: created.id,
    hallId: created.hallId,
    action: 'CREATED',
    summary: `Added ${created.totalQuantity}x ${created.itemName} (${created.category}) to ${created.hallName}.`,
    actorEmail,
    previousQuantity: 0,
    newQuantity: created.availableQuantity,
  });

  return created;
}

export async function updateInventoryItem(
  itemId: string,
  updates: {
    hallId?: string;
    itemName?: string;
    category?: InventoryCategory;
    totalQuantity?: number;
    availableQuantity?: number;
    damagedQuantity?: number;
    missingQuantity?: number;
    condition?: InventoryCondition;
    repairScheduledDate?: string | null;
    repairNotes?: string | null;
    actionType?: 'UPDATED' | 'DAMAGE_OR_MISSING_RECORDED' | 'REPAIR_SCHEDULED';
  },
  actorEmail: string
): Promise<HallInventoryItem> {
  const all = await listHallInventory();
  const existing = all.find((i) => i.id === itemId);
  if (!existing) {
    throw new Error('Inventory item not found.');
  }

  let targetHallName = existing.hallName;
  const targetHallId = updates.hallId || existing.hallId;
  if (updates.hallId && updates.hallId !== existing.hallId) {
    const hall = await getHallById(updates.hallId);
    if (!hall) throw new Error('Target hall does not exist.');
    targetHallName = hall.name;
  }

  const totalQuantity = updates.totalQuantity ?? existing.totalQuantity;
  const availableQuantity = updates.availableQuantity ?? existing.availableQuantity;
  const damagedQuantity = updates.damagedQuantity ?? existing.damagedQuantity;
  const missingQuantity = updates.missingQuantity ?? existing.missingQuantity;

  validateQuantities({
    totalQuantity,
    availableQuantity,
    damagedQuantity,
    missingQuantity,
  });

  const nowIso = new Date().toISOString();
  let updated: HallInventoryItem = {
    ...existing,
    hallId: targetHallId,
    hallName: targetHallName,
    itemName: updates.itemName?.trim() || existing.itemName,
    category: updates.category || existing.category,
    totalQuantity,
    availableQuantity,
    damagedQuantity,
    missingQuantity,
    condition: updates.condition || existing.condition,
    repairScheduledDate:
      updates.repairScheduledDate !== undefined
        ? updates.repairScheduledDate
        : existing.repairScheduledDate,
    repairNotes:
      updates.repairNotes !== undefined
        ? updates.repairNotes?.trim() || null
        : existing.repairNotes,
    lastInspectedAt: nowIso,
    updatedBy: actorEmail,
    updatedAt: nowIso,
  };

  if (isSupabaseConfigured()) {
    const adminClient = createAdminClient();
    if (adminClient) {
      const { data, error } = await adminClient
        .from('hall_inventory_items')
        .update({
          hall_id: updated.hallId,
          hall_name: updated.hallName,
          item_name: updated.itemName,
          category: updated.category,
          total_quantity: updated.totalQuantity,
          available_quantity: updated.availableQuantity,
          damaged_quantity: updated.damagedQuantity,
          missing_quantity: updated.missingQuantity,
          condition: updated.condition,
          repair_scheduled_date: updated.repairScheduledDate,
          repair_notes: updated.repairNotes,
          last_inspected_at: nowIso,
          updated_by: actorEmail,
          updated_at: nowIso,
        })
        .eq('id', itemId)
        .select('*')
        .single();

      if (!error && data) {
        updated = mapInventoryRow(data as unknown as DbInventoryRow);
      } else if (error && !isMissingInventoryTable(error)) {
        throw new Error(error.message || 'Failed to update inventory item.');
      }
    }
  } else {
    runtimeInventory.set(updated.id, updated);
  }

  const action = updates.actionType || 'UPDATED';
  const summary =
    action === 'REPAIR_SCHEDULED'
      ? `Scheduled repair for ${updated.itemName} (${updated.hallName}) on ${updated.repairScheduledDate || 'TBD'}.`
      : action === 'DAMAGE_OR_MISSING_RECORDED'
      ? `Recorded damaged (${updated.damagedQuantity}) / missing (${updated.missingQuantity}) units for ${updated.itemName} (${updated.hallName}).`
      : `Updated ${updated.itemName} (${updated.hallName}): ${updated.availableQuantity}/${updated.totalQuantity} available, condition ${updated.condition}.`;

  await recordInventoryHistory({
    inventoryItemId: updated.id,
    hallId: updated.hallId,
    action,
    summary,
    actorEmail,
    previousQuantity: existing.availableQuantity,
    newQuantity: updated.availableQuantity,
  });

  return updated;
}

/**
 * Validates customer equipment selections against live hall inventory.
 * Prevents allocation of unavailable or out-of-service equipment.
 */
export async function validateEquipmentAllocationForHall(
  hallId: string,
  selections: Array<{ id: string; quantity: number }>
): Promise<{ valid: boolean; error?: string }> {
  if (!selections || selections.length === 0) return { valid: true };
  const items = await listHallInventory({ hallId });
  if (items.length === 0) return { valid: true };

  for (const sel of selections) {
    if (sel.quantity <= 0) continue;
    const match = items.find(
      (i) =>
        i.equipmentKey === sel.id ||
        i.itemName.toLowerCase().includes(sel.id.toLowerCase())
    );
    if (!match) continue;

    if (match.condition === 'OUT_OF_SERVICE' || match.availableQuantity <= 0) {
      return {
        valid: false,
        error: `${match.itemName} is currently unavailable (${match.condition.replace('_', ' ')}).`,
      };
    }
    if (sel.quantity > match.availableQuantity) {
      return {
        valid: false,
        error: `Requested ${sel.quantity} of ${match.itemName}, but only ${match.availableQuantity} unit(s) are available in this hall.`,
      };
    }
  }

  return { valid: true };
}
