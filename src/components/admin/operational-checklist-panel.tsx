'use client';

import * as React from 'react';
import {
  CheckSquare,
  Square,
  AlertTriangle,
  Plus,
  Save,
  ClipboardList,
} from 'lucide-react';
import {
  Booking,
  OperationalChecklistCategory,
  OperationalChecklistItem,
  OperationalChecklistSummary,
} from '@/types';
import { Button } from '@/components/ui/button';
import { Alert } from '@/components/ui/alert';
import { formatDateInAppTz } from '@/lib/utils/timezone';

const CATEGORY_META: Array<{
  id: OperationalChecklistCategory;
  label: string;
}> = [
  { id: 'OPENING', label: 'Opening' },
  { id: 'SAFETY', label: 'Safety' },
  { id: 'CLEANING', label: 'Cleaning' },
  { id: 'EQUIPMENT_RETURN', label: 'Equipment Return' },
  { id: 'CLOSING', label: 'Closing' },
];

interface OperationalChecklistPanelProps {
  approvedBookings?: Booking[];
  fixedBookingId?: string;
}

export function OperationalChecklistPanel({
  approvedBookings = [],
  fixedBookingId,
}: OperationalChecklistPanelProps) {
  const [selectedBookingId, setSelectedBookingId] = React.useState<string>(
    fixedBookingId || approvedBookings[0]?.id || ''
  );
  const [activeBooking, setActiveBooking] = React.useState<Booking | null>(null);
  const [items, setItems] = React.useState<OperationalChecklistItem[]>([]);
  const [summary, setSummary] = React.useState<OperationalChecklistSummary | null>(null);
  const [loadedBookingId, setLoadedBookingId] = React.useState<string | null>(null);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [activeCategory, setActiveCategory] = React.useState<'ALL' | OperationalChecklistCategory>('ALL');
  const [busyItemId, setBusyItemId] = React.useState<string | null>(null);

  // Issue note drafts per item
  const [editingIssueId, setEditingIssueId] = React.useState<string | null>(null);
  const [issueDrafts, setIssueDrafts] = React.useState<Record<string, string>>({});

  // Add custom task
  const [newCategory, setNewCategory] = React.useState<OperationalChecklistCategory>('OPENING');
  const [newTitle, setNewTitle] = React.useState('');
  const [addingItem, setAddingItem] = React.useState(false);

  const activeBookingId = fixedBookingId || selectedBookingId;
  const isLoading = Boolean(activeBookingId) && loadedBookingId !== activeBookingId;

  React.useEffect(() => {
    if (!activeBookingId) return;
    let active = true;

    fetch(`/api/admin/bookings/${encodeURIComponent(activeBookingId)}/checklist`, {
      cache: 'no-store',
    })
      .then(async (res) => {
        const data = await res.json().catch(() => null);
        if (!active) return;
        if (!res.ok) {
          setErrorMsg(data?.error || 'Failed to load operational checklist.');
          setActiveBooking(null);
          setItems([]);
          setSummary(null);
        } else {
          setErrorMsg(null);
          setActiveBooking(data.booking || null);
          setItems(data.items || []);
          setSummary(data.summary || null);
        }
      })
      .catch(() => {
        if (active) setErrorMsg('Network error loading operational checklist.');
      })
      .finally(() => {
        if (active) setLoadedBookingId(activeBookingId);
      });

    return () => {
      active = false;
    };
  }, [activeBookingId]);

  const handleToggleComplete = async (item: OperationalChecklistItem) => {
    if (!activeBookingId) return;
    setBusyItemId(item.id);
    setErrorMsg(null);
    try {
      const res = await fetch(
        `/api/admin/bookings/${encodeURIComponent(activeBookingId)}/checklist`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            itemId: item.id,
            isCompleted: !item.isCompleted,
          }),
        }
      );
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setErrorMsg(data?.error || 'Failed to update task.');
      } else {
        setItems(data.items || []);
        setSummary(data.summary || null);
      }
    } catch {
      setErrorMsg('Network error while updating task.');
    } finally {
      setBusyItemId(null);
    }
  };

  const handleSaveIssue = async (item: OperationalChecklistItem, flagIssue: boolean) => {
    if (!activeBookingId) return;
    const noteText = (issueDrafts[item.id] ?? item.issueNotes ?? '').trim();
    setBusyItemId(item.id);
    setErrorMsg(null);
    try {
      const res = await fetch(
        `/api/admin/bookings/${encodeURIComponent(activeBookingId)}/checklist`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            itemId: item.id,
            hasIssue: flagIssue,
            issueNotes: flagIssue ? noteText || 'Issue reported during checklist inspection.' : null,
          }),
        }
      );
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setErrorMsg(data?.error || 'Failed to update issue note.');
      } else {
        setItems(data.items || []);
        setSummary(data.summary || null);
        setEditingIssueId(null);
      }
    } catch {
      setErrorMsg('Network error while saving issue note.');
    } finally {
      setBusyItemId(null);
    }
  };

  const handleAddCustomItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeBookingId || !newTitle.trim()) return;
    setAddingItem(true);
    setErrorMsg(null);
    try {
      const res = await fetch(
        `/api/admin/bookings/${encodeURIComponent(activeBookingId)}/checklist`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            category: newCategory,
            title: newTitle.trim(),
          }),
        }
      );
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setErrorMsg(data?.error || 'Failed to add checklist item.');
      } else {
        setItems(data.items || []);
        setSummary(data.summary || null);
        setNewTitle('');
      }
    } catch {
      setErrorMsg('Network error while adding checklist item.');
    } finally {
      setAddingItem(false);
    }
  };

  const visibleItems =
    activeCategory === 'ALL'
      ? items
      : items.filter((item) => item.category === activeCategory);

  if (!fixedBookingId && approvedBookings.length === 0) {
    return (
      <div className="civic-card p-6 bg-white border border-[#E5DFD5] text-center text-xs text-[#615B52]">
        No approved bookings are available for operational checklists yet.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {!fixedBookingId && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#FBF9F5] p-3.5 rounded-lg border border-[#E5DFD5]">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#1C1917]">
            <ClipboardList className="w-4 h-4 text-[#1A3B2B]" />
            <span>Select Approved Event</span>
          </div>
          <select
            value={selectedBookingId}
            onChange={(e) => {
              setSelectedBookingId(e.target.value);
              setEditingIssueId(null);
            }}
            aria-label="Select approved booking for operational checklist"
            className="h-9 px-3 rounded-md border border-[#D8CBB8] bg-white text-xs text-[#1C1917] sm:min-w-[320px]"
          >
            {approvedBookings.map((b) => (
              <option key={b.id} value={b.id}>
                {b.referenceNumber} — {b.eventName} ({b.hallName} • {formatDateInAppTz(b.startTime)})
              </option>
            ))}
          </select>
        </div>
      )}

      {errorMsg && <Alert variant="error">{errorMsg}</Alert>}

      {activeBooking && (
        <div className="p-3.5 rounded-lg bg-[#EBF3EE]/60 border border-[#C6DFCE] text-xs space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-bold text-[#1A3B2B]">
              Approved Event Setup Plan — {activeBooking.referenceNumber}
            </span>
            <a
              href={`/api/admin/bookings/${encodeURIComponent(activeBooking.id)}/setup-sheet`}
              target="_blank"
              rel="noreferrer"
              className="font-semibold text-[#1A3B2B] underline"
            >
              Open Printable Setup Sheet →
            </a>
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-[#1C1917]">
            <span>
              <strong>Room Layout:</strong> {activeBooking.roomLayout || 'Standard'}
            </span>
            <span>
              <strong>Setup Time:</strong> {activeBooking.setupMinutes ?? 30} mins before start
            </span>
            <span>
              <strong>Cleanup Time:</strong> {activeBooking.cleanupMinutes ?? 30} mins after end
            </span>
          </div>
          {activeBooking.equipmentRequests &&
            activeBooking.equipmentRequests.some((eq) => eq.quantity > 0) && (
              <div className="text-[#4D4841]">
                <strong>Approved Equipment:</strong>{' '}
                {activeBooking.equipmentRequests
                  .filter((eq) => eq.quantity > 0)
                  .map((eq) => `${eq.id} × ${eq.quantity}`)
                  .join(', ')}
              </div>
            )}
          {activeBooking.specialRequests && (
            <div className="text-[#4D4841]">
              <strong>Organizer Notes:</strong> {activeBooking.specialRequests}
            </div>
          )}
        </div>
      )}

      {summary && (
        <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 text-xs">
          <button
            type="button"
            onClick={() => setActiveCategory('ALL')}
            className={`p-2.5 rounded-md border text-left transition-colors ${
              activeCategory === 'ALL'
                ? 'bg-[#1A3B2B] text-white border-[#1A3B2B]'
                : 'bg-white border-[#E5DFD5] text-[#1C1917] hover:bg-[#FBF9F5]'
            }`}
          >
            <span className="block font-bold">All Tasks</span>
            <span className="text-[11px] opacity-85">
              {summary.completed}/{summary.total} done
              {summary.issuesCount > 0 ? ` • ${summary.issuesCount} issue(s)` : ''}
            </span>
          </button>
          {CATEGORY_META.map((cat) => {
            const bucket = summary.byCategory[cat.id];
            const isSelected = activeCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setActiveCategory(cat.id)}
                className={`p-2.5 rounded-md border text-left transition-colors ${
                  isSelected
                    ? 'bg-[#1A3B2B] text-white border-[#1A3B2B]'
                    : 'bg-white border-[#E5DFD5] text-[#1C1917] hover:bg-[#FBF9F5]'
                }`}
              >
                <span className="block font-bold truncate">{cat.label}</span>
                <span className="text-[11px] opacity-85">
                  {bucket.completed}/{bucket.total} done
                  {bucket.issuesCount > 0 ? ` • ${bucket.issuesCount}!` : ''}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {isLoading ? (
        <div className="py-8 text-center text-xs text-[#615B52]">
          Loading operational checklist...
        </div>
      ) : (
        <div className="divide-y divide-[#E5DFD5] border border-[#E5DFD5] rounded-lg bg-white overflow-hidden">
          {visibleItems.map((item) => {
            const isEditingIssue = editingIssueId === item.id;
            const catLabel =
              CATEGORY_META.find((c) => c.id === item.category)?.label || item.category;

            return (
              <div
                key={item.id}
                className={`p-3.5 space-y-2 ${
                  item.hasIssue ? 'bg-[#FEF3F2]/50' : item.isCompleted ? 'bg-[#FBF9F5]' : 'bg-white'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <button
                    type="button"
                    disabled={busyItemId === item.id}
                    onClick={() => handleToggleComplete(item)}
                    className="flex items-start gap-2.5 text-left group"
                  >
                    {item.isCompleted ? (
                      <CheckSquare className="w-4 h-4 text-[#1A3B2B] shrink-0 mt-0.5" />
                    ) : (
                      <Square className="w-4 h-4 text-[#8A8275] group-hover:text-[#1A3B2B] shrink-0 mt-0.5" />
                    )}
                    <div>
                      <span
                        className={`text-xs font-semibold ${
                          item.isCompleted ? 'line-through text-[#615B52]' : 'text-[#1C1917]'
                        }`}
                      >
                        {item.title}
                      </span>
                      <div className="flex flex-wrap items-center gap-2 mt-0.5 text-[11px] text-[#615B52]">
                        <span className="px-1.5 py-0.5 rounded bg-[#F3EFE8] text-[#1C1917] font-medium">
                          {catLabel}
                        </span>
                        {item.completedBy && (
                          <span>Completed by {item.completedBy}</span>
                        )}
                      </div>
                    </div>
                  </button>

                  <div className="flex items-center gap-2 shrink-0">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setEditingIssueId(isEditingIssue ? null : item.id);
                        setIssueDrafts((prev) => ({
                          ...prev,
                          [item.id]: prev[item.id] ?? item.issueNotes ?? '',
                        }));
                      }}
                      className={`h-7 text-[11px] gap-1 ${
                        item.hasIssue
                          ? 'border-[#FECDCA] bg-[#FEF3F2] text-[#B42318]'
                          : 'text-[#615B52]'
                      }`}
                    >
                      <AlertTriangle className="w-3 h-3" />
                      <span>{item.hasIssue ? 'Issue Noted' : 'Note Issue'}</span>
                    </Button>
                  </div>
                </div>

                {item.hasIssue && item.issueNotes && !isEditingIssue && (
                  <div className="ml-6 p-2 rounded bg-[#FEF3F2] border border-[#FECDCA] text-xs text-[#B42318]">
                    <strong>Issue:</strong> {item.issueNotes}
                  </div>
                )}

                {isEditingIssue && (
                  <div className="ml-6 p-3 rounded-md bg-[#FBF9F5] border border-[#E5DFD5] space-y-2">
                    <textarea
                      rows={2}
                      placeholder="Describe the issue linked to this booking (e.g., broken mic stand, late clearance, spill)..."
                      value={issueDrafts[item.id] ?? ''}
                      onChange={(e) =>
                        setIssueDrafts((prev) => ({ ...prev, [item.id]: e.target.value }))
                      }
                      className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#D8CBB8] rounded"
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        type="button"
                        size="sm"
                        disabled={busyItemId === item.id}
                        onClick={() => handleSaveIssue(item, true)}
                        className="h-7 text-xs gap-1 bg-[#B42318] hover:bg-[#912018] text-white"
                      >
                        <Save className="w-3 h-3" />
                        <span>Save Issue Note</span>
                      </Button>
                      {item.hasIssue && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={busyItemId === item.id}
                          onClick={() => handleSaveIssue(item, false)}
                          className="h-7 text-xs"
                        >
                          Resolve / Clear Issue
                        </Button>
                      )}
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setEditingIssueId(null)}
                        className="h-7 text-xs"
                      >
                        Cancel
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Add Custom Task */}
      <form
        onSubmit={handleAddCustomItem}
        className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-[#E5DFD5]"
      >
        <select
          value={newCategory}
          onChange={(e) => setNewCategory(e.target.value as OperationalChecklistCategory)}
          aria-label="New checklist task category"
          className="h-9 px-2.5 rounded-md border border-[#D8CBB8] bg-white text-xs text-[#1C1917]"
        >
          {CATEGORY_META.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </select>
        <input
          type="text"
          placeholder="Add custom checklist item for this booking..."
          value={newTitle}
          onChange={(e) => setNewTitle(e.target.value)}
          className="flex-1 h-9 px-3 rounded-md border border-[#D8CBB8] bg-white text-xs"
        />
        <Button
          type="submit"
          size="sm"
          disabled={addingItem || !newTitle.trim()}
          className="h-9 text-xs gap-1 bg-[#1A3B2B] hover:bg-[#142e22] text-white"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{addingItem ? 'Adding...' : 'Add Item'}</span>
        </Button>
      </form>
    </div>
  );
}
