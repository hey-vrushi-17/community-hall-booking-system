'use client';

import * as React from 'react';
import { ClipboardCheck, Plus, Trash2 } from 'lucide-react';
import { EventPlanningCategory, EventPlanningTemplate } from '@/types';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert } from '@/components/ui/alert';

interface PlanningTemplatesClientProps {
  initialTemplates: EventPlanningTemplate[];
}

const CATEGORY_LABELS: Record<EventPlanningCategory, string> = {
  SEATING: 'Seating',
  CATERING: 'Catering',
  DECORATION: 'Decoration',
  EQUIPMENT: 'Equipment',
  FACILITY_PREP: 'Facility Prep',
  OTHER: 'Other',
};

export function PlanningTemplatesClient({
  initialTemplates,
}: PlanningTemplatesClientProps) {
  const [templates, setTemplates] = React.useState<EventPlanningTemplate[]>(initialTemplates);
  const [eventType, setEventType] = React.useState('DEFAULT');
  const [title, setTitle] = React.useState('');
  const [category, setCategory] = React.useState<EventPlanningCategory>('SEATING');
  const [daysBeforeEvent, setDaysBeforeEvent] = React.useState(3);
  const [isStaffPrep, setIsStaffPrep] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [feedback, setFeedback] = React.useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || busy) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/planning-templates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          eventType: eventType.trim() || 'DEFAULT',
          title: title.trim(),
          category,
          daysBeforeEvent,
          isStaffPrep,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'error', text: data?.error || 'Failed to add checklist template.' });
        return;
      }
      if (Array.isArray(data.templates)) {
        setTemplates(data.templates);
      }
      setTitle('');
      setFeedback({ type: 'success', text: 'Checklist template added.' });
    } catch {
      setFeedback({ type: 'error', text: 'Network error while saving template.' });
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (id: string) => {
    setBusy(true);
    try {
      const res = await fetch('/api/admin/planning-templates', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      });
      const data = await res.json();
      if (res.ok && Array.isArray(data.templates)) {
        setTemplates(data.templates);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="civic-card p-5 bg-white border border-[#E5DFD5] space-y-4">
      <div className="border-b border-[#E5DFD5] pb-3">
        <h2 className="text-base font-bold text-[#1C1917] flex items-center gap-2">
          <ClipboardCheck className="w-4 h-4 text-[#1A3B2B]" />
          Event Planning Checklist Templates &amp; Facility Prep Tasks
        </h2>
        <p className="text-xs text-[#615B52]">
          Configure default checklist items by event type (Seating, Catering, Decoration, Equipment) and available facility preparation tasks.
        </p>
      </div>

      {feedback && (
        <Alert variant={feedback.type === 'success' ? 'success' : 'error'}>
          {feedback.text}
        </Alert>
      )}

      <form
        onSubmit={handleCreate}
        className="p-3.5 rounded-lg bg-[#FBF9F5] border border-[#E5DFD5] grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end text-xs"
      >
        <div className="sm:col-span-3">
          <label className="block font-semibold text-[#1C1917] mb-1">Event Type</label>
          <input
            type="text"
            value={eventType}
            onChange={(e) => setEventType(e.target.value)}
            placeholder="DEFAULT, Wedding, Seminar..."
            className="w-full h-9 px-2.5 rounded border border-[#D8CBB8] bg-white"
          />
        </div>
        <div className="sm:col-span-4">
          <label className="block font-semibold text-[#1C1917] mb-1">Checklist Task Title</label>
          <input
            required
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., Verify catering power supply"
            className="w-full h-9 px-2.5 rounded border border-[#D8CBB8] bg-white"
          />
        </div>
        <div className="sm:col-span-2">
          <label className="block font-semibold text-[#1C1917] mb-1">Category</label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as EventPlanningCategory)}
            className="w-full h-9 px-2 rounded border border-[#D8CBB8] bg-white"
          >
            {(Object.keys(CATEGORY_LABELS) as EventPlanningCategory[]).map((cat) => (
              <option key={cat} value={cat}>
                {CATEGORY_LABELS[cat]}
              </option>
            ))}
          </select>
        </div>
        <div className="sm:col-span-1">
          <label className="block font-semibold text-[#1C1917] mb-1">Days</label>
          <input
            type="number"
            min={0}
            max={90}
            value={daysBeforeEvent}
            onChange={(e) => setDaysBeforeEvent(Number(e.target.value))}
            className="w-full h-9 px-2 rounded border border-[#D8CBB8] bg-white"
          />
        </div>
        <div className="sm:col-span-2 flex items-center gap-2">
          <label className="flex items-center gap-1 text-[11px] cursor-pointer">
            <input
              type="checkbox"
              checked={isStaffPrep}
              onChange={(e) => setIsStaffPrep(e.target.checked)}
              className="accent-[#1A3B2B]"
            />
            <span>Staff Prep</span>
          </label>
          <Button
            type="submit"
            size="sm"
            disabled={busy}
            className="h-9 bg-[#1A3B2B] text-white text-xs gap-1 flex-1"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add</span>
          </Button>
        </div>
      </form>

      <div className="divide-y divide-[#EFECE6]">
        {templates.map((tpl) => (
          <div
            key={tpl.id}
            className="py-2.5 flex items-center justify-between gap-2 text-xs"
          >
            <div className="space-y-0.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-semibold text-[#1C1917]">{tpl.title}</span>
                <Badge variant="neutral" className="text-[10px]">
                  {CATEGORY_LABELS[tpl.category]}
                </Badge>
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#FBF9F5] border border-[#E5DFD5] text-[#47433E]">
                  {tpl.eventType}
                </span>
                {tpl.isStaffPrep && (
                  <Badge variant="warning" className="text-[10px]">
                    Facility Prep
                  </Badge>
                )}
              </div>
              <span className="text-[11px] text-[#615B52]">
                Due {tpl.daysBeforeEvent} day(s) before event
              </span>
            </div>
            <button
              type="button"
              aria-label={`Remove template ${tpl.title}`}
              onClick={() => handleDelete(tpl.id)}
              className="p-1.5 text-[#B42318] hover:bg-[#FEF3F2] rounded"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}
