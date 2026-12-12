'use client';

import * as React from 'react';
import {
  ListChecks,
  Plus,
  Trash2,
  User,
  Calendar,
  Save,
  Building,
  AlertTriangle,
} from 'lucide-react';
import {
  Booking,
  Hall,
  StaffTask,
  StaffTaskCategory,
  StaffTaskStatus,
} from '@/types';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert } from '@/components/ui/alert';
import { getAppTodayDateString } from '@/lib/utils/timezone';

interface StaffTasksClientProps {
  initialTasks: StaffTask[];
  halls: Hall[];
  bookings: Booking[];
}

const CATEGORY_LABELS: Record<StaffTaskCategory, string> = {
  INSPECTION: 'Inspection',
  SETUP: 'Setup',
  CLEANING: 'Cleaning',
  MAINTENANCE: 'Maintenance',
};

export function StaffTasksClient({
  initialTasks,
  halls,
  bookings,
}: StaffTasksClientProps) {
  const todayStr = getAppTodayDateString();
  const [tasks, setTasks] = React.useState<StaffTask[]>(initialTasks);

  // Create form
  const [title, setTitle] = React.useState('');
  const [category, setCategory] = React.useState<StaffTaskCategory>('INSPECTION');
  const [assignedTo, setAssignedTo] = React.useState('');
  const [dueDate, setDueDate] = React.useState(todayStr);
  const [hallId, setHallId] = React.useState('');
  const [bookingId, setBookingId] = React.useState('');
  const [notes, setNotes] = React.useState('');
  const [submitting, setSubmitting] = React.useState(false);

  // Filters
  const [statusFilter, setStatusFilter] = React.useState<'ALL' | StaffTaskStatus>('ALL');
  const [categoryFilter, setCategoryFilter] = React.useState<'ALL' | StaffTaskCategory>('ALL');
  const [ownerSearch, setOwnerSearch] = React.useState('');

  // Inline edits
  const [draftNotes, setDraftNotes] = React.useState<Record<string, string>>({});
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [banner, setBanner] = React.useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setBanner(null);
    if (!title.trim() || !assignedTo.trim() || !dueDate) {
      setBanner({ type: 'error', text: 'Title, assigned staff owner, and due date are required.' });
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/admin/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          category,
          assignedTo: assignedTo.trim(),
          dueDate,
          hallId: hallId || undefined,
          bookingId: bookingId || undefined,
          notes: notes.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBanner({ type: 'error', text: data?.error || 'Failed to assign task.' });
        return;
      }

      setTasks((prev) => [data.task, ...prev]);
      setTitle('');
      setAssignedTo('');
      setNotes('');
      setHallId('');
      setBookingId('');
      setBanner({
        type: 'success',
        text: `Assigned "${data.task.title}" to ${data.task.assignedTo}.`,
      });
    } catch {
      setBanner({ type: 'error', text: 'Network error while assigning task.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdate = async (
    id: string,
    patch: { status?: StaffTaskStatus; notes?: string }
  ) => {
    setBusyId(id);
    setBanner(null);
    try {
      const res = await fetch('/api/admin/tasks', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, ...patch }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBanner({ type: 'error', text: data?.error || 'Failed to update task.' });
        return;
      }
      setTasks((prev) => prev.map((t) => (t.id === id ? data.task : t)));
      setBanner({ type: 'success', text: `Updated task "${data.task.title}".` });
    } catch {
      setBanner({ type: 'error', text: 'Network error while updating task.' });
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    setBusyId(id);
    try {
      const res = await fetch(`/api/admin/tasks?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        setTasks((prev) => prev.filter((t) => t.id !== id));
      }
    } finally {
      setBusyId(null);
    }
  };

  const filtered = tasks.filter((t) => {
    if (statusFilter !== 'ALL' && t.status !== statusFilter) return false;
    if (categoryFilter !== 'ALL' && t.category !== categoryFilter) return false;
    if (
      ownerSearch.trim() &&
      !t.assignedTo.toLowerCase().includes(ownerSearch.trim().toLowerCase())
    ) {
      return false;
    }
    return true;
  });

  const openCount = tasks.filter((t) => t.status === 'OPEN').length;
  const inProgressCount = tasks.filter((t) => t.status === 'IN_PROGRESS').length;
  const completedCount = tasks.filter((t) => t.status === 'COMPLETED').length;
  const overdueCount = tasks.filter(
    (t) => t.status !== 'COMPLETED' && t.dueDate < todayStr
  ).length;

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="civic-card p-4 bg-white border border-[#E5DFD5]">
          <span className="block text-[11px] font-semibold uppercase text-[#615B52]">Open</span>
          <span className="text-2xl font-bold text-[#1C1917]">{openCount}</span>
        </div>
        <div className="civic-card p-4 bg-white border border-[#E5DFD5]">
          <span className="block text-[11px] font-semibold uppercase text-[#615B52]">In Progress</span>
          <span className="text-2xl font-bold text-[#C85A32]">{inProgressCount}</span>
        </div>
        <div className="civic-card p-4 bg-white border border-[#E5DFD5]">
          <span className="block text-[11px] font-semibold uppercase text-[#615B52]">Completed</span>
          <span className="text-2xl font-bold text-[#1A3B2B]">{completedCount}</span>
        </div>
        <div className="civic-card p-4 bg-white border border-[#E5DFD5]">
          <span className="block text-[11px] font-semibold uppercase text-[#615B52]">Overdue</span>
          <span className="text-2xl font-bold text-[#B42318]">{overdueCount}</span>
        </div>
      </div>

      {banner && (
        <Alert variant={banner.type === 'success' ? 'success' : 'error'}>
          {banner.text}
        </Alert>
      )}

      {/* Assign New Task Form */}
      <form
        onSubmit={handleCreate}
        className="civic-card p-5 bg-white border border-[#E5DFD5] space-y-4"
      >
        <h2 className="text-base font-bold text-[#1C1917] flex items-center gap-2 border-b border-[#E5DFD5] pb-3">
          <Plus className="w-4 h-4 text-[#1A3B2B]" />
          <span>Assign New Staff Task</span>
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <div className="sm:col-span-5">
            <label className="block text-xs font-semibold text-[#47433E] mb-1">Task Title *</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Pre-event chair setup & mic check"
              className="w-full h-9 px-2.5 rounded border border-[#D8CBB8] bg-[#FBF9F5] text-xs"
            />
          </div>
          <div className="sm:col-span-3">
            <label className="block text-xs font-semibold text-[#47433E] mb-1">Category *</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as StaffTaskCategory)}
              className="w-full h-9 px-2.5 rounded border border-[#D8CBB8] bg-[#FBF9F5] text-xs"
            >
              <option value="INSPECTION">Inspection</option>
              <option value="SETUP">Setup</option>
              <option value="CLEANING">Cleaning</option>
              <option value="MAINTENANCE">Maintenance</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-[#47433E] mb-1">Owner *</label>
            <input
              type="text"
              required
              value={assignedTo}
              onChange={(e) => setAssignedTo(e.target.value)}
              placeholder="Staff name / email"
              className="w-full h-9 px-2.5 rounded border border-[#D8CBB8] bg-[#FBF9F5] text-xs"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-[#47433E] mb-1">Due Date *</label>
            <input
              type="date"
              required
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full h-9 px-2 rounded border border-[#D8CBB8] bg-[#FBF9F5] text-xs"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-[#47433E] mb-1">
              Related Hall (Optional)
            </label>
            <select
              value={hallId}
              onChange={(e) => setHallId(e.target.value)}
              className="w-full h-9 px-2.5 rounded border border-[#D8CBB8] bg-[#FBF9F5] text-xs"
            >
              <option value="">All / General Facility</option>
              {halls.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#47433E] mb-1">
              Related Booking (Optional)
            </label>
            <select
              value={bookingId}
              onChange={(e) => setBookingId(e.target.value)}
              className="w-full h-9 px-2.5 rounded border border-[#D8CBB8] bg-[#FBF9F5] text-xs"
            >
              <option value="">None</option>
              {bookings.slice(0, 50).map((b) => (
                <option key={b.id} value={b.id}>
                  {b.referenceNumber} — {b.eventName}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#47433E] mb-1">Notes (Optional)</label>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Checklist items, room setup details, or access notes..."
            className="w-full p-2.5 rounded border border-[#D8CBB8] bg-[#FBF9F5] text-xs"
          />
        </div>

        <div className="flex justify-end">
          <Button
            type="submit"
            disabled={submitting}
            className="bg-[#1A3B2B] hover:bg-[#132B20] text-white text-xs gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            {submitting ? 'Assigning...' : 'Assign Task'}
          </Button>
        </div>
      </form>

      {/* Filter & Task List */}
      <section className="civic-card p-5 bg-white border border-[#E5DFD5] space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-[#E5DFD5] pb-3">
          <h2 className="text-base font-bold text-[#1C1917] flex items-center gap-2">
            <ListChecks className="w-4 h-4 text-[#1A3B2B]" />
            <span>Assigned Tasks ({filtered.length})</span>
          </h2>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'ALL' | StaffTaskStatus)}
              className="h-8 px-2 rounded border border-[#D8CBB8] bg-[#FBF9F5]"
            >
              <option value="ALL">All Statuses</option>
              <option value="OPEN">Open</option>
              <option value="IN_PROGRESS">In Progress</option>
              <option value="COMPLETED">Completed</option>
            </select>
            <select
              aria-label="Filter by category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as 'ALL' | StaffTaskCategory)}
              className="h-8 px-2 rounded border border-[#D8CBB8] bg-[#FBF9F5]"
            >
              <option value="ALL">All Categories</option>
              <option value="INSPECTION">Inspection</option>
              <option value="SETUP">Setup</option>
              <option value="CLEANING">Cleaning</option>
              <option value="MAINTENANCE">Maintenance</option>
            </select>
            <input
              type="text"
              value={ownerSearch}
              onChange={(e) => setOwnerSearch(e.target.value)}
              placeholder="Filter by owner..."
              className="h-8 px-2.5 rounded border border-[#D8CBB8] bg-[#FBF9F5]"
            />
          </div>
        </div>

        {filtered.length === 0 ? (
          <p className="text-xs text-[#615B52] py-6 text-center">
            No staff tasks match the current filters.
          </p>
        ) : (
          <div className="space-y-3">
            {filtered.map((task) => {
              const isOverdue = task.status !== 'COMPLETED' && task.dueDate < todayStr;
              const currentNotes = draftNotes[task.id] ?? task.notes ?? '';
              return (
                <div
                  key={task.id}
                  className="p-4 rounded-md border border-[#E5DFD5] bg-[#FBF9F5] space-y-3 text-xs"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-sm text-[#1C1917]">{task.title}</span>
                        <Badge variant="default" className="text-[10px]">
                          {CATEGORY_LABELS[task.category]}
                        </Badge>
                        <Badge
                          variant={
                            task.status === 'COMPLETED'
                              ? 'success'
                              : task.status === 'IN_PROGRESS'
                              ? 'warning'
                              : 'default'
                          }
                          className="text-[10px]"
                        >
                          {task.status.replace('_', ' ')}
                        </Badge>
                        {isOverdue && (
                          <Badge variant="danger" className="text-[10px] inline-flex items-center gap-1">
                            <AlertTriangle className="w-3 h-3" />
                            Overdue
                          </Badge>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-3 text-[#615B52]">
                        <span className="inline-flex items-center gap-1">
                          <User className="w-3.5 h-3.5 text-[#1A3B2B]" />
                          Owner: <strong className="text-[#1C1917]">{task.assignedTo}</strong>
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5 text-[#1A3B2B]" />
                          Due: <strong className="text-[#1C1917]">{task.dueDate}</strong>
                        </span>
                        {(task.hallName || task.bookingReference) && (
                          <span className="inline-flex items-center gap-1">
                            <Building className="w-3.5 h-3.5 text-[#1A3B2B]" />
                            {[task.hallName, task.bookingReference].filter(Boolean).join(' • ')}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <select
                        aria-label={`Status for ${task.title}`}
                        value={task.status}
                        disabled={busyId === task.id}
                        onChange={(e) =>
                          handleUpdate(task.id, { status: e.target.value as StaffTaskStatus })
                        }
                        className="h-8 px-2 rounded border border-[#D8CBB8] bg-white text-xs font-semibold"
                      >
                        <option value="OPEN">Open</option>
                        <option value="IN_PROGRESS">In Progress</option>
                        <option value="COMPLETED">Completed</option>
                      </select>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={busyId === task.id}
                        onClick={() => handleDelete(task.id)}
                        className="h-8 text-xs text-[#B42318] border-[#FECDCA] hover:bg-[#FEF3F2] bg-white"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={currentNotes}
                      onChange={(e) =>
                        setDraftNotes((prev) => ({ ...prev, [task.id]: e.target.value }))
                      }
                      placeholder="Add completion notes or instructions..."
                      className="flex-1 h-8 px-2.5 rounded border border-[#D8CBB8] bg-white text-xs"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={busyId === task.id}
                      onClick={() => handleUpdate(task.id, { notes: currentNotes })}
                      className="h-8 text-xs gap-1 bg-white"
                    >
                      <Save className="w-3.5 h-3.5" />
                      Save Notes
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
