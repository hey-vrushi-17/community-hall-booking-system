'use client';

import * as React from 'react';
import {
  Package,
  Plus,
  Search,
  Wrench,
  AlertTriangle,
  History,
  CheckCircle2,
  Edit3,
} from 'lucide-react';
import {
  Hall,
  HallInventoryHistoryEntry,
  HallInventoryItem,
  InventoryCategory,
  InventoryCondition,
} from '@/types';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert } from '@/components/ui/alert';
import { Modal } from '@/components/ui/modal';
import { formatDateTimeInAppTz } from '@/lib/utils/timezone';

interface InventoryManagementClientProps {
  initialItems: HallInventoryItem[];
  initialHistory: HallInventoryHistoryEntry[];
  halls: Hall[];
}

const CATEGORY_LABELS: Record<InventoryCategory, string> = {
  CHAIRS: 'Chairs',
  TABLES: 'Tables',
  PROJECTORS: 'Projectors',
  SPEAKERS: 'Speakers',
  AIR_CONDITIONERS: 'Air Conditioners',
  KITCHEN_EQUIPMENT: 'Kitchen Equipment',
  OTHER: 'Other',
};

const CONDITION_LABELS: Record<InventoryCondition, string> = {
  EXCELLENT: 'Excellent',
  GOOD: 'Good',
  FAIR: 'Fair',
  NEEDS_REPAIR: 'Needs Repair',
  OUT_OF_SERVICE: 'Out of Service',
};

function conditionBadgeVariant(cond: InventoryCondition) {
  if (cond === 'EXCELLENT' || cond === 'GOOD') return 'success';
  if (cond === 'FAIR') return 'warning';
  return 'danger';
}

export function InventoryManagementClient({
  initialItems,
  initialHistory,
  halls,
}: InventoryManagementClientProps) {
  const [items, setItems] = React.useState<HallInventoryItem[]>(initialItems);
  const [history, setHistory] = React.useState<HallInventoryHistoryEntry[]>(initialHistory);
  const [activeTab, setActiveTab] = React.useState<'ITEMS' | 'HISTORY'>('ITEMS');

  const [searchQuery, setSearchQuery] = React.useState('');
  const [hallFilter, setHallFilter] = React.useState('ALL');
  const [categoryFilter, setCategoryFilter] = React.useState<'ALL' | InventoryCategory>('ALL');
  const [conditionFilter, setConditionFilter] = React.useState<'ALL' | InventoryCondition>('ALL');

  const [modalOpen, setModalOpen] = React.useState(false);
  const [editingItem, setEditingItem] = React.useState<HallInventoryItem | null>(null);
  const [actionMode, setActionMode] = React.useState<
    'CREATE' | 'UPDATED' | 'DAMAGE_OR_MISSING_RECORDED' | 'REPAIR_SCHEDULED'
  >('CREATE');

  // Form fields
  const [hallId, setHallId] = React.useState(halls[0]?.id || '');
  const [itemName, setItemName] = React.useState('');
  const [category, setCategory] = React.useState<InventoryCategory>('CHAIRS');
  const [equipmentKey, setEquipmentKey] = React.useState('');
  const [totalQuantity, setTotalQuantity] = React.useState(10);
  const [availableQuantity, setAvailableQuantity] = React.useState(10);
  const [damagedQuantity, setDamagedQuantity] = React.useState(0);
  const [missingQuantity, setMissingQuantity] = React.useState(0);
  const [condition, setCondition] = React.useState<InventoryCondition>('GOOD');
  const [repairScheduledDate, setRepairScheduledDate] = React.useState('');
  const [repairNotes, setRepairNotes] = React.useState('');

  const [busy, setBusy] = React.useState(false);
  const [feedback, setFeedback] = React.useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );
  const [modalError, setModalError] = React.useState<string | null>(null);

  const refreshInventory = React.useCallback(async () => {
    const res = await fetch('/api/admin/inventory', { cache: 'no-store' });
    if (!res.ok) return;
    const data = await res.json();
    if (Array.isArray(data.items)) setItems(data.items);
    if (Array.isArray(data.history)) setHistory(data.history);
  }, []);

  const openCreateModal = () => {
    setEditingItem(null);
    setActionMode('CREATE');
    setHallId(halls[0]?.id || '');
    setItemName('');
    setCategory('CHAIRS');
    setEquipmentKey('');
    setTotalQuantity(20);
    setAvailableQuantity(20);
    setDamagedQuantity(0);
    setMissingQuantity(0);
    setCondition('GOOD');
    setRepairScheduledDate('');
    setRepairNotes('');
    setModalError(null);
    setModalOpen(true);
  };

  const openEditModal = (
    item: HallInventoryItem,
    mode: 'UPDATED' | 'DAMAGE_OR_MISSING_RECORDED' | 'REPAIR_SCHEDULED'
  ) => {
    setEditingItem(item);
    setActionMode(mode);
    setHallId(item.hallId);
    setItemName(item.itemName);
    setCategory(item.category);
    setEquipmentKey(item.equipmentKey || '');
    setTotalQuantity(item.totalQuantity);
    setAvailableQuantity(item.availableQuantity);
    setDamagedQuantity(item.damagedQuantity);
    setMissingQuantity(item.missingQuantity);
    setCondition(
      mode === 'REPAIR_SCHEDULED' && item.condition === 'GOOD'
        ? 'NEEDS_REPAIR'
        : item.condition
    );
    setRepairScheduledDate(item.repairScheduledDate || '');
    setRepairNotes(item.repairNotes || '');
    setModalError(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setModalError(null);
    try {
      const isCreate = !editingItem;
      const res = await fetch('/api/admin/inventory', {
        method: isCreate ? 'POST' : 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          isCreate
            ? {
                hallId,
                itemName,
                category,
                equipmentKey: equipmentKey.trim() || null,
                totalQuantity,
                availableQuantity,
                damagedQuantity,
                missingQuantity,
                condition,
                repairScheduledDate: repairScheduledDate || null,
                repairNotes: repairNotes.trim() || null,
              }
            : {
                id: editingItem.id,
                hallId,
                itemName,
                category,
                totalQuantity,
                availableQuantity,
                damagedQuantity,
                missingQuantity,
                condition,
                repairScheduledDate: repairScheduledDate || null,
                repairNotes: repairNotes.trim() || null,
                actionType: actionMode === 'CREATE' ? 'UPDATED' : actionMode,
              }
        ),
      });
      const data = await res.json();
      if (!res.ok) {
        setModalError(data?.error || 'Failed to save inventory item.');
        return;
      }
      setModalOpen(false);
      await refreshInventory();
      setFeedback({
        type: 'success',
        text: isCreate
          ? `Added ${itemName} to hall inventory.`
          : `Updated ${itemName} inventory record.`,
      });
    } catch {
      setModalError('Network error while saving inventory.');
    } finally {
      setBusy(false);
    }
  };

  const filteredItems = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (hallFilter !== 'ALL' && item.hallId !== hallFilter) return false;
      if (categoryFilter !== 'ALL' && item.category !== categoryFilter) return false;
      if (conditionFilter !== 'ALL' && item.condition !== conditionFilter) return false;
      if (q) {
        return (
          item.itemName.toLowerCase().includes(q) ||
          item.hallName.toLowerCase().includes(q) ||
          CATEGORY_LABELS[item.category].toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [items, hallFilter, categoryFilter, conditionFilter, searchQuery]);

  const totalUnits = items.reduce((sum, i) => sum + i.totalQuantity, 0);
  const availableUnits = items.reduce((sum, i) => sum + i.availableQuantity, 0);
  const issueUnits = items.reduce((sum, i) => sum + i.damagedQuantity + i.missingQuantity, 0);
  const scheduledRepairs = items.filter((i) => Boolean(i.repairScheduledDate)).length;

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="civic-card p-4 bg-white border border-[#E5DFD5] flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold uppercase text-[#8A8275]">Inventory Lines</span>
            <p className="text-2xl font-extrabold text-[#1C1917]">{items.length}</p>
            <span className="text-[11px] text-[#615B52]">{totalUnits} total units</span>
          </div>
          <Package className="w-6 h-6 text-[#18283E]" />
        </div>
        <div className="civic-card p-4 bg-white border border-[#E5DFD5] flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold uppercase text-[#8A8275]">Available Units</span>
            <p className="text-2xl font-extrabold text-[#1A3B2B]">{availableUnits}</p>
            <span className="text-[11px] text-[#615B52]">Ready for allocation</span>
          </div>
          <CheckCircle2 className="w-6 h-6 text-[#1A3B2B]" />
        </div>
        <div className="civic-card p-4 bg-white border border-[#E5DFD5] flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold uppercase text-[#8A8275]">Damaged / Missing</span>
            <p className="text-2xl font-extrabold text-[#B42318]">{issueUnits}</p>
            <span className="text-[11px] text-[#615B52]">Requires follow-up</span>
          </div>
          <AlertTriangle className="w-6 h-6 text-[#B42318]" />
        </div>
        <div className="civic-card p-4 bg-white border border-[#E5DFD5] flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold uppercase text-[#8A8275]">Scheduled Repairs</span>
            <p className="text-2xl font-extrabold text-[#C85A32]">{scheduledRepairs}</p>
            <span className="text-[11px] text-[#615B52]">Maintenance queue</span>
          </div>
          <Wrench className="w-6 h-6 text-[#C85A32]" />
        </div>
      </div>

      {/* Tabs & Add Button */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5DFD5] pb-3">
        <div className="flex items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant={activeTab === 'ITEMS' ? 'primary' : 'outline'}
            onClick={() => setActiveTab('ITEMS')}
            className="text-xs gap-1.5"
          >
            <Package className="w-4 h-4" />
            <span>Inventory Catalog ({filteredItems.length})</span>
          </Button>
          <Button
            type="button"
            size="sm"
            variant={activeTab === 'HISTORY' ? 'primary' : 'outline'}
            onClick={() => setActiveTab('HISTORY')}
            className="text-xs gap-1.5"
          >
            <History className="w-4 h-4" />
            <span>Inventory History ({history.length})</span>
          </Button>
        </div>

        <Button
          type="button"
          size="sm"
          onClick={openCreateModal}
          className="bg-[#1A3B2B] hover:bg-[#132B20] text-white text-xs gap-1.5"
        >
          <Plus className="w-4 h-4" />
          <span>Add Inventory Item</span>
        </Button>
      </div>

      {feedback && (
        <Alert variant={feedback.type === 'success' ? 'success' : 'error'}>
          {feedback.text}
        </Alert>
      )}

      {activeTab === 'ITEMS' ? (
        <div className="civic-card p-5 bg-white border border-[#E5DFD5] space-y-4">
          {/* Filters */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-[#8A8275] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search item, hall, category..."
                className="w-full h-9 pl-9 pr-3 rounded-md border border-[#D8CBB8] bg-[#FBF9F5] text-xs"
              />
            </div>

            <select
              aria-label="Filter by hall"
              value={hallFilter}
              onChange={(e) => setHallFilter(e.target.value)}
              className="h-9 px-2.5 rounded-md border border-[#D8CBB8] bg-[#FBF9F5] text-xs"
            >
              <option value="ALL">All Halls</option>
              {halls.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.name}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as 'ALL' | InventoryCategory)}
              className="h-9 px-2.5 rounded-md border border-[#D8CBB8] bg-[#FBF9F5] text-xs"
            >
              <option value="ALL">All Categories</option>
              {(Object.keys(CATEGORY_LABELS) as InventoryCategory[]).map((cat) => (
                <option key={cat} value={cat}>
                  {CATEGORY_LABELS[cat]}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by condition"
              value={conditionFilter}
              onChange={(e) => setConditionFilter(e.target.value as 'ALL' | InventoryCondition)}
              className="h-9 px-2.5 rounded-md border border-[#D8CBB8] bg-[#FBF9F5] text-xs"
            >
              <option value="ALL">All Conditions</option>
              {(Object.keys(CONDITION_LABELS) as InventoryCondition[]).map((cond) => (
                <option key={cond} value={cond}>
                  {CONDITION_LABELS[cond]}
                </option>
              ))}
            </select>
          </div>

          {filteredItems.length === 0 ? (
            <div className="py-10 text-center text-xs text-[#615B52]">
              No inventory items match the selected filters.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#E5DFD5] text-[#615B52] text-[11px] uppercase">
                    <th className="py-2.5 pr-3 font-semibold">Item &amp; Category</th>
                    <th className="py-2.5 pr-3 font-semibold">Assigned Hall</th>
                    <th className="py-2.5 pr-3 font-semibold">Available / Total</th>
                    <th className="py-2.5 pr-3 font-semibold">Damaged / Missing</th>
                    <th className="py-2.5 pr-3 font-semibold">Condition</th>
                    <th className="py-2.5 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFECE6]">
                  {filteredItems.map((item) => (
                    <tr key={item.id} className="hover:bg-[#FBF9F5]">
                      <td className="py-3 pr-3">
                        <span className="font-bold text-[#1C1917] block">{item.itemName}</span>
                        <span className="text-[11px] text-[#615B52]">
                          {CATEGORY_LABELS[item.category]}
                          {item.repairScheduledDate
                            ? ` • Repair scheduled: ${item.repairScheduledDate}`
                            : ''}
                        </span>
                      </td>
                      <td className="py-3 pr-3 text-[#47433E]">{item.hallName}</td>
                      <td className="py-3 pr-3 font-semibold text-[#1A3B2B]">
                        {item.availableQuantity} / {item.totalQuantity}
                      </td>
                      <td className="py-3 pr-3 text-[#615B52]">
                        <span className={item.damagedQuantity > 0 ? 'text-[#B42318] font-semibold' : ''}>
                          {item.damagedQuantity} dmg
                        </span>{' '}
                        &bull;{' '}
                        <span className={item.missingQuantity > 0 ? 'text-[#B42318] font-semibold' : ''}>
                          {item.missingQuantity} miss
                        </span>
                      </td>
                      <td className="py-3 pr-3">
                        <Badge variant={conditionBadgeVariant(item.condition)} className="text-[10px]">
                          {CONDITION_LABELS[item.condition]}
                        </Badge>
                      </td>
                      <td className="py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => openEditModal(item, 'UPDATED')}
                            className="text-[11px] h-8 gap-1"
                          >
                            <Edit3 className="w-3 h-3" />
                            <span>Edit</span>
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => openEditModal(item, 'DAMAGE_OR_MISSING_RECORDED')}
                            className="text-[11px] h-8 text-[#B42318] border-[#FECDCA] hover:bg-[#FEF3F2]"
                          >
                            Report Issue
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => openEditModal(item, 'REPAIR_SCHEDULED')}
                            className="text-[11px] h-8 text-[#C85A32] border-[#F1CEBF] hover:bg-[#FAEEE8]"
                          >
                            Schedule Repair
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <div className="civic-card p-5 bg-white border border-[#E5DFD5] space-y-3">
          <h2 className="text-sm font-bold text-[#1C1917] border-b border-[#E5DFD5] pb-2">
            Inventory Change &amp; Repair Audit History
          </h2>
          {history.length === 0 ? (
            <p className="py-8 text-center text-xs text-[#615B52]">
              No inventory edits, damage reports, or repair schedules recorded yet.
            </p>
          ) : (
            <div className="space-y-2.5">
              {history.map((h) => (
                <div
                  key={h.id}
                  className="p-3 rounded bg-[#FBF9F5] border border-[#E5DFD5] text-xs space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-white border border-[#E5DFD5] text-[#18283E]">
                      {h.action}
                    </span>
                    <span className="text-[10px] text-[#8A8275]">
                      {formatDateTimeInAppTz(h.createdAt)}
                    </span>
                  </div>
                  <p className="font-medium text-[#1C1917]">{h.summary}</p>
                  <span className="text-[11px] text-[#615B52] block">Actor: {h.actorEmail}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Create / Edit / Report / Repair Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={
          actionMode === 'CREATE'
            ? 'Add Hall Inventory Item'
            : actionMode === 'DAMAGE_OR_MISSING_RECORDED'
            ? 'Record Damaged or Missing Units'
            : actionMode === 'REPAIR_SCHEDULED'
            ? 'Schedule Equipment Repair'
            : 'Edit Inventory Item'
        }
        maxWidth="lg"
      >
        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          {modalError && <Alert variant="error">{modalError}</Alert>}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#1C1917] mb-1">Assigned Hall *</label>
              <select
                value={hallId}
                onChange={(e) => setHallId(e.target.value)}
                className="w-full h-9 px-2.5 rounded border border-[#D8CBB8] bg-[#FBF9F5]"
              >
                {halls.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-[#1C1917] mb-1">Category *</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as InventoryCategory)}
                className="w-full h-9 px-2.5 rounded border border-[#D8CBB8] bg-[#FBF9F5]"
              >
                {(Object.keys(CATEGORY_LABELS) as InventoryCategory[]).map((cat) => (
                  <option key={cat} value={cat}>
                    {CATEGORY_LABELS[cat]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#1C1917] mb-1">Item Name *</label>
              <input
                required
                type="text"
                value={itemName}
                onChange={(e) => setItemName(e.target.value)}
                placeholder="e.g., Banquet Chairs, HD Projector"
                className="w-full h-9 px-2.5 rounded border border-[#D8CBB8] bg-[#FBF9F5]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#1C1917] mb-1">Condition *</label>
              <select
                value={condition}
                onChange={(e) => setCondition(e.target.value as InventoryCondition)}
                className="w-full h-9 px-2.5 rounded border border-[#D8CBB8] bg-[#FBF9F5]"
              >
                {(Object.keys(CONDITION_LABELS) as InventoryCondition[]).map((cond) => (
                  <option key={cond} value={cond}>
                    {CONDITION_LABELS[cond]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block font-semibold text-[#1C1917] mb-1">Total Qty</label>
              <input
                type="number"
                min={0}
                value={totalQuantity}
                onChange={(e) => setTotalQuantity(Number(e.target.value))}
                className="w-full h-9 px-2.5 rounded border border-[#D8CBB8] bg-[#FBF9F5]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#1C1917] mb-1">Available Qty</label>
              <input
                type="number"
                min={0}
                value={availableQuantity}
                onChange={(e) => setAvailableQuantity(Number(e.target.value))}
                className="w-full h-9 px-2.5 rounded border border-[#D8CBB8] bg-[#FBF9F5]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#1C1917] mb-1">Damaged Qty</label>
              <input
                type="number"
                min={0}
                value={damagedQuantity}
                onChange={(e) => setDamagedQuantity(Number(e.target.value))}
                className="w-full h-9 px-2.5 rounded border border-[#D8CBB8] bg-[#FBF9F5]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#1C1917] mb-1">Missing Qty</label>
              <input
                type="number"
                min={0}
                value={missingQuantity}
                onChange={(e) => setMissingQuantity(Number(e.target.value))}
                className="w-full h-9 px-2.5 rounded border border-[#D8CBB8] bg-[#FBF9F5]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#1C1917] mb-1">
                Scheduled Repair Date
              </label>
              <input
                type="date"
                value={repairScheduledDate}
                onChange={(e) => setRepairScheduledDate(e.target.value)}
                className="w-full h-9 px-2.5 rounded border border-[#D8CBB8] bg-[#FBF9F5]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#1C1917] mb-1">
                Booking Equipment Key (optional)
              </label>
              <input
                type="text"
                value={equipmentKey}
                onChange={(e) => setEquipmentKey(e.target.value)}
                placeholder="chairs, tables, projector, microphones"
                className="w-full h-9 px-2.5 rounded border border-[#D8CBB8] bg-[#FBF9F5]"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-[#1C1917] mb-1">
              Repair / Inspection Notes
            </label>
            <textarea
              rows={2}
              value={repairNotes}
              onChange={(e) => setRepairNotes(e.target.value)}
              placeholder="Note any damage details, missing items, or scheduled vendor repairs..."
              className="w-full p-2.5 rounded border border-[#D8CBB8] bg-[#FBF9F5]"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-[#E5DFD5]">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setModalOpen(false)}
              className="text-xs"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={busy}
              className="bg-[#1A3B2B] hover:bg-[#132B20] text-white text-xs"
            >
              {busy ? 'Saving...' : 'Save Inventory'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
