'use client';

import * as React from 'react';
import {
  ClipboardList,
  Plus,
  Trash2,
  Calendar,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { Booking, EventPlanningCategory, EventPlanningTask } from '@/types';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

interface EventPlanningWorkspaceProps {
  booking: Booking;
  defaultExpanded?: boolean;
}

const CATEGORY_LABELS: Record<EventPlanningCategory, string> = {
  SEATING: 'Seating',
  CATERING: 'Catering',
  DECORATION: 'Decoration',
  EQUIPMENT: 'Equipment',
  FACILITY_PREP: 'Facility Prep',
  OTHER: 'Other',
};

export function EventPlanningWorkspace({
  booking,
  defaultExpanded = false,
}: EventPlanningWorkspaceProps) {
  const [expanded, setExpanded] = React.useState(defaultExpanded);
  const [tasks, setTasks] = React.useState<EventPlanningTask[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [loaded, setLoaded] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = React.useState<'ALL' | EventPlanningCategory>('ALL');

  const [newTitle, setNewTitle] = React.useState('');
  const [newCategory, setNewCategory] = React.useState<EventPlanningCategory>('SEATING');
  const [newDueDate, setNewDueDate] = React.useState('');
  const [busy, setBusy] = React.useState(false);

  const fetchTasks = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/bookings/${encodeURIComponent(booking.id)}/planning`, {
        cache: 'no-store',
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || 'Unable to load event planning checklist.');
        return;
      }
      if (Array.isArray(data.tasks)) {
        setTasks(data.tasks);
      }
      setLoaded(true);
    } catch {
      setError('Network error while loading event planning workspace.');
    } finally {
      setLoading(false);
    }
  }, [booking.id]);

  React.useEffect(() => {
    if (!defaultExpanded || loaded) return;
    let active = true;
    (async () => {
      try {
        const res = await fetch(`/api/bookings/${encodeURIComponent(booking.id)}/planning`, {
          cache: 'no-store',
        });
        const data = await res.json();
        if (!active) return;
        if (res.ok && Array.isArray(data.tasks)) {
          setTasks(data.tasks);
          setLoaded(true);
        } else if (!res.ok) {
          setError(data?.error || 'Unable to load event planning checklist.');
        }
      } catch {
        if (active) setError('Network error while loading event planning workspace.');
      }
    })();
    return () => {
      active = false;
    };
  }, [defaultExpanded, loaded, booking.id]);

  const handleToggleComplete = async (task: EventPlanningTask) => {
    setBusy(true);
    try {
      const res = await fetch(`/api/bookings/${encodeURIComponent(booking.id)}/planning`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ taskId: task.id, completed: !task.completed }),
      });
      const data = await res.json();
      if (res.ok && Array.isArray(data.tasks)) {
        setTasks(data.tasks);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleDueDateChange = async (task: EventPlanningTask, dueDate: string) => {
    setBusy(true);
    try {
      const res = await fetch(`/api/bookings/${encodeURIComponent(booking.id)}/planning`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ taskId: task.id, dueDate: dueDate || null }),
      });
      const data = await res.json();
      if (res.ok && Array.isArray(data.tasks)) {
        setTasks(data.tasks);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleAddCustomTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/bookings/${encodeURIComponent(booking.id)}/planning`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: newTitle.trim(),
          category: newCategory,
          dueDate: newDueDate || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || 'Unable to add task.');
        return;
      }
      if (Array.isArray(data.tasks)) {
        setTasks(data.tasks);
      }
      setNewTitle('');
      setNewDueDate('');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteTask = async (taskId: string) => {
    setBusy(true);
    try {
      const res = await fetch(`/api/bookings/${encodeURIComponent(booking.id)}/planning`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ taskId }),
      });
      const data = await res.json();
      if (res.ok && Array.isArray(data.tasks)) {
        setTasks(data.tasks);
      }
    } finally {
      setBusy(false);
    }
  };

  const completedCount = tasks.filter((t) => t.completed).length;
  const totalCount = tasks.length;
  const progressPercent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  const upcomingTasks = React.useMemo(
    () =>
      tasks
        .filter((t) => !t.completed)
        .sort((a, b) => (a.dueDate || '9999-12-31').localeCompare(b.dueDate || '9999-12-31'))
        .slice(0, 3),
    [tasks]
  );

  const visibleTasks = React.useMemo(
    () =>
      tasks.filter((t) => categoryFilter === 'ALL' || t.category === categoryFilter),
    [tasks, categoryFilter]
  );

  return (
    <div className="rounded-lg border border-[#E5DFD5] bg-[#FBF9F5] overflow-hidden">
      <div className="p-3.5 flex flex-wrap items-center justify-between gap-2 bg-white border-b border-[#E5DFD5]">
        <div className="flex items-center gap-2">
          <ClipboardList className="w-4 h-4 text-[#1A3B2B]" />
          <span className="text-xs font-bold text-[#1C1917]">
            Event Planning Workspace &amp; Checklist
          </span>
          {loaded && (
            <Badge variant="success" className="text-[10px]">
              {completedCount}/{totalCount} ({progressPercent}%)
            </Badge>
          )}
        </div>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => {
            const next = !expanded;
            setExpanded(next);
            if (next && !loaded) {
              void fetchTasks();
            }
          }}
          className="h-8 text-xs gap-1"
        >
          <span>{expanded ? 'Hide Workspace' : 'Open Planning Workspace'}</span>
          {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </Button>
      </div>

      {expanded && (
        <div className="p-4 space-y-4 text-xs">
          {loading ? (
            <p className="text-[#615B52] py-3">Loading event planning timeline...</p>
          ) : error ? (
            <p className="text-[#B42318]">{error}</p>
          ) : (
            <>
              {/* Progress Bar */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-semibold">
                  <span className="text-[#47433E]">Preparation Progress</span>
                  <span className="text-[#1A3B2B]">
                    {completedCount} of {totalCount} tasks complete ({progressPercent}%)
                  </span>
                </div>
                <div className="h-2 rounded-full bg-[#E5DFD5] overflow-hidden">
                  <div
                    className="h-full bg-[#1A3B2B] transition-all duration-200"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
              </div>

              {/* Upcoming Tasks Highlight */}
              {upcomingTasks.length > 0 && (
                <div className="p-3 rounded-md bg-white border border-[#E5DFD5] space-y-1.5">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#C85A32] block">
                    Upcoming Tasks
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {upcomingTasks.map((ut) => (
                      <div
                        key={ut.id}
                        className="p-2 rounded bg-[#FEF6EE] border border-[#F9DBAF] text-[11px]"
                      >
                        <span className="font-semibold text-[#1C1917] block truncate">
                          {ut.title}
                        </span>
                        <span className="text-[#615B52] flex items-center gap-1 mt-0.5">
                          <Calendar className="w-3 h-3" />
                          {ut.dueDate || 'No due date'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Category Filter */}
              <div className="flex flex-wrap gap-1.5">
                {(['ALL', 'SEATING', 'CATERING', 'DECORATION', 'EQUIPMENT', 'FACILITY_PREP', 'OTHER'] as const).map(
                  (cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategoryFilter(cat)}
                      className={`px-2.5 py-1 rounded text-[11px] font-semibold border ${
                        categoryFilter === cat
                          ? 'bg-[#1A3B2B] text-white border-[#1A3B2B]'
                          : 'bg-white text-[#47433E] border-[#E5DFD5]'
                      }`}
                    >
                      {cat === 'ALL' ? 'All Tasks' : CATEGORY_LABELS[cat]}
                    </button>
                  )
                )}
              </div>

              {/* Checklist Timeline */}
              <div className="space-y-2">
                {visibleTasks.map((task) => (
                  <div
                    key={task.id}
                    className="p-2.5 rounded-md bg-white border border-[#E5DFD5] flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <label className="flex items-start gap-2.5 cursor-pointer flex-1">
                      <input
                        type="checkbox"
                        checked={task.completed}
                        disabled={busy}
                        onChange={() => handleToggleComplete(task)}
                        className="w-4 h-4 mt-0.5 accent-[#1A3B2B]"
                      />
                      <div className="space-y-0.5">
                        <span
                          className={`font-medium block ${
                            task.completed ? 'line-through text-[#8A8275]' : 'text-[#1C1917]'
                          }`}
                        >
                          {task.title}
                        </span>
                        <span className="inline-block text-[10px] px-1.5 py-0.5 rounded bg-[#FBF9F5] border border-[#E5DFD5] text-[#615B52]">
                          {CATEGORY_LABELS[task.category]}
                        </span>
                      </div>
                    </label>

                    <div className="flex items-center gap-2 shrink-0">
                      <input
                        type="date"
                        aria-label={`Due date for ${task.title}`}
                        value={task.dueDate || ''}
                        disabled={busy}
                        onChange={(e) => handleDueDateChange(task, e.target.value)}
                        className="h-8 px-2 rounded border border-[#D8CBB8] bg-[#FBF9F5] text-[11px]"
                      />
                      {task.isCustom && (
                        <button
                          type="button"
                          aria-label={`Delete task ${task.title}`}
                          onClick={() => handleDeleteTask(task.id)}
                          className="p-1.5 text-[#B42318] hover:bg-[#FEF3F2] rounded"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Add Custom Task */}
              <form
                onSubmit={handleAddCustomTask}
                className="p-3 rounded-md bg-white border border-[#E5DFD5] grid grid-cols-1 sm:grid-cols-12 gap-2 items-end"
              >
                <div className="sm:col-span-5">
                  <label className="block text-[11px] font-semibold text-[#47433E] mb-1">
                    Custom Task
                  </label>
                  <input
                    type="text"
                    required
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder="e.g., Confirm floral stage backdrop"
                    className="w-full h-8 px-2.5 rounded border border-[#D8CBB8] bg-[#FBF9F5] text-xs"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="block text-[11px] font-semibold text-[#47433E] mb-1">
                    Category
                  </label>
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value as EventPlanningCategory)}
                    className="w-full h-8 px-2 rounded border border-[#D8CBB8] bg-[#FBF9F5] text-xs"
                  >
                    {(Object.keys(CATEGORY_LABELS) as EventPlanningCategory[]).map((cat) => (
                      <option key={cat} value={cat}>
                        {CATEGORY_LABELS[cat]}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-[#47433E] mb-1">
                    Due Date
                  </label>
                  <input
                    type="date"
                    value={newDueDate}
                    onChange={(e) => setNewDueDate(e.target.value)}
                    className="w-full h-8 px-2 rounded border border-[#D8CBB8] bg-[#FBF9F5] text-xs"
                  />
                </div>
                <div className="sm:col-span-2">
                  <Button
                    type="submit"
                    size="sm"
                    disabled={busy}
                    className="w-full h-8 bg-[#1A3B2B] text-white text-xs gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add</span>
                  </Button>
                </div>
              </form>
            </>
          )}
        </div>
      )}
    </div>
  );
}
