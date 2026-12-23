'use client';

import * as React from 'react';
import { Save, Clock, ShieldCheck, Bell, IndianRupee, History, FileText, Plus, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { ApprovalWorkflowStage, AuditEvent, EventDocumentRequirement, SystemSettings } from '@/types';
import { Button } from '@/components/ui/button';
import { Alert } from '@/components/ui/alert';
import { formatDateTimeInAppTz } from '@/lib/utils/timezone';

interface SettingsManagementClientProps {
  initialSettings: SystemSettings;
  initialHistory: AuditEvent[];
}

export function SettingsManagementClient({
  initialSettings,
  initialHistory,
}: SettingsManagementClientProps) {
  const [form, setForm] = React.useState({
    defaultOpeningHour: initialSettings.defaultOpeningHour,
    defaultClosingHour: initialSettings.defaultClosingHour,
    maxAdvanceBookingDays: initialSettings.maxAdvanceBookingDays,
    cancellationWindowHours: initialSettings.cancellationWindowHours,
    changeRequestDeadlineHours: initialSettings.changeRequestDeadlineHours,
    depositPercentage: initialSettings.depositPercentage,
    minimumDepositInr: initialSettings.minimumDepositInr,
    waitlistClaimWindowHours: initialSettings.waitlistClaimWindowHours,
    sendConfirmationEmails: initialSettings.sendConfirmationEmails,
    sendApprovalEmails: initialSettings.sendApprovalEmails,
    sendMaintenanceImpactEmails: initialSettings.sendMaintenanceImpactEmails,
    sendFeedbackInvitations: initialSettings.sendFeedbackInvitations,
    sendEventReminders: initialSettings.sendEventReminders ?? true,
    eventReminderLeadHours: initialSettings.eventReminderLeadHours ?? 24,
    defaultSetupBufferMinutes: initialSettings.defaultSetupBufferMinutes ?? 0,
    defaultCleaningBufferMinutes: initialSettings.defaultCleaningBufferMinutes ?? 0,
    generalPolicyNotes: initialSettings.generalPolicyNotes,
  });

  const [history, setHistory] = React.useState<AuditEvent[]>(initialHistory);
  const [saving, setSaving] = React.useState(false);
  const [runningReminders, setRunningReminders] = React.useState(false);
  const [reminderRunMessage, setReminderRunMessage] = React.useState<string | null>(null);
  const [banner, setBanner] = React.useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [docRequirements, setDocRequirements] = React.useState<EventDocumentRequirement[]>([]);
  const [newDocEventType, setNewDocEventType] = React.useState('Community Meeting');
  const [newDocName, setNewDocName] = React.useState('');
  const [newDocRequired, setNewDocRequired] = React.useState(true);
  const [savingDocs, setSavingDocs] = React.useState(false);
  const [docBanner, setDocBanner] = React.useState<string | null>(null);
  const [workflowStages, setWorkflowStages] = React.useState<ApprovalWorkflowStage[]>([]);
  const [newStageName, setNewStageName] = React.useState('');
  const [newStageRole, setNewStageRole] = React.useState<'ADMIN' | 'STAFF'>('STAFF');
  const [newStageEmails, setNewStageEmails] = React.useState('');
  const [savingWorkflow, setSavingWorkflow] = React.useState(false);
  const [workflowBanner, setWorkflowBanner] = React.useState<string | null>(null);

  React.useEffect(() => {
    fetch('/api/admin/document-requirements', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (Array.isArray(data?.requirements)) {
          setDocRequirements(data.requirements);
        }
      })
      .catch(() => undefined);

    fetch('/api/admin/approval-workflows', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (Array.isArray(data?.stages)) {
          setWorkflowStages(data.stages);
        }
      })
      .catch(() => undefined);
  }, []);

  const handleSaveWorkflowStages = async () => {
    if (workflowStages.length === 0) return;
    setSavingWorkflow(true);
    setWorkflowBanner(null);
    try {
      const res = await fetch('/api/admin/approval-workflows', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ stages: workflowStages }),
      });
      const data = await res.json();
      if (!res.ok) {
        setWorkflowBanner(data?.error || 'Failed to save approval workflow stages.');
        return;
      }
      if (Array.isArray(data?.stages)) {
        setWorkflowStages(data.stages);
      }
      setWorkflowBanner('Approval workflow stages saved.');
    } catch {
      setWorkflowBanner('Network error while saving approval workflow.');
    } finally {
      setSavingWorkflow(false);
    }
  };

  const handleSaveDocRequirements = async () => {
    setSavingDocs(true);
    setDocBanner(null);
    try {
      const res = await fetch('/api/admin/document-requirements', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requirements: docRequirements }),
      });
      const data = await res.json();
      if (!res.ok) {
        setDocBanner(data?.error || 'Failed to save document requirements.');
        return;
      }
      if (Array.isArray(data?.requirements)) {
        setDocRequirements(data.requirements);
      }
      setDocBanner('Required document rules saved.');
    } catch {
      setDocBanner('Network error while saving document requirements.');
    } finally {
      setSavingDocs(false);
    }
  };

  const handleRunRemindersNow = async () => {
    setRunningReminders(true);
    setReminderRunMessage(null);
    try {
      const res = await fetch('/api/cron/reminders', { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok) {
        setReminderRunMessage(data?.error || 'Failed to run event reminders.');
        return;
      }
      if (data.skipped) {
        setReminderRunMessage('Event reminders are currently disabled in settings.');
        return;
      }
      const processedCount = Array.isArray(data.processedBookingIds)
        ? data.processedBookingIds.length
        : 0;
      setReminderRunMessage(
        `Evaluated ${data.evaluatedCount ?? 0} approved booking(s): ${processedCount} due reminder(s) processed (${data.sentCount ?? 0} email(s) dispatched).`
      );
    } catch {
      setReminderRunMessage('Network error while triggering event reminders.');
    } finally {
      setRunningReminders(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setBanner(null);

    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setBanner({ type: 'error', text: data?.error || 'Failed to save configuration settings.' });
        return;
      }
      if (data.history) {
        setHistory(data.history);
      }
      setBanner({
        type: 'success',
        text: 'Configuration settings saved and recorded in the audit history.',
      });
    } catch {
      setBanner({ type: 'error', text: 'Network error while saving settings.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {banner && (
        <Alert variant={banner.type === 'success' ? 'success' : 'error'}>
          {banner.text}
        </Alert>
      )}

      <form onSubmit={handleSave} className="space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Operating Hours & Booking Horizon */}
          <section className="civic-card p-5 bg-white border border-[#E5DFD5] space-y-4">
            <h2 className="text-base font-bold text-[#1C1917] flex items-center gap-2 border-b border-[#E5DFD5] pb-3">
              <Clock className="w-4 h-4 text-[#1A3B2B]" />
              <span>Operating Hours &amp; Booking Horizon</span>
            </h2>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-[#47433E] mb-1">
                  Default Opening Hour
                </label>
                <input
                  type="time"
                  required
                  value={form.defaultOpeningHour}
                  onChange={(e) => setForm((p) => ({ ...p, defaultOpeningHour: e.target.value }))}
                  className="w-full h-9 px-2.5 rounded border border-[#D8CBB8] bg-[#FBF9F5]"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#47433E] mb-1">
                  Default Closing Hour
                </label>
                <input
                  type="time"
                  required
                  value={form.defaultClosingHour}
                  onChange={(e) => setForm((p) => ({ ...p, defaultClosingHour: e.target.value }))}
                  className="w-full h-9 px-2.5 rounded border border-[#D8CBB8] bg-[#FBF9F5]"
                />
              </div>
            </div>
            <div className="text-xs">
              <label className="block font-semibold text-[#47433E] mb-1">
                Max Advance Booking Window (Days)
              </label>
              <input
                type="number"
                min={7}
                max={730}
                value={form.maxAdvanceBookingDays}
                onChange={(e) =>
                  setForm((p) => ({ ...p, maxAdvanceBookingDays: Number(e.target.value) }))
                }
                className="w-full h-9 px-2.5 rounded border border-[#D8CBB8] bg-[#FBF9F5]"
              />
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs pt-2 border-t border-[#E5DFD5]">
              <div>
                <label className="block font-semibold text-[#47433E] mb-1">
                  Default Setup Buffer (min)
                </label>
                <input
                  type="number"
                  min={0}
                  max={240}
                  step={5}
                  value={form.defaultSetupBufferMinutes}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      defaultSetupBufferMinutes: Math.max(0, Math.min(240, Number(e.target.value) || 0)),
                    }))
                  }
                  className="w-full h-9 px-2.5 rounded border border-[#D8CBB8] bg-[#FBF9F5]"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#47433E] mb-1">
                  Default Cleaning Buffer (min)
                </label>
                <input
                  type="number"
                  min={0}
                  max={240}
                  step={5}
                  value={form.defaultCleaningBufferMinutes}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      defaultCleaningBufferMinutes: Math.max(0, Math.min(240, Number(e.target.value) || 0)),
                    }))
                  }
                  className="w-full h-9 px-2.5 rounded border border-[#D8CBB8] bg-[#FBF9F5]"
                />
              </div>
            </div>
          </section>

          {/* Cancellation & Waitlist Windows */}
          <section className="civic-card p-5 bg-white border border-[#E5DFD5] space-y-4">
            <h2 className="text-base font-bold text-[#1C1917] flex items-center gap-2 border-b border-[#E5DFD5] pb-3">
              <ShieldCheck className="w-4 h-4 text-[#1A3B2B]" />
              <span>Cancellation, Change &amp; Waitlist Windows</span>
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-[#47433E] mb-1">
                  Cancellation Notice (Hours)
                </label>
                <input
                  type="number"
                  min={0}
                  max={720}
                  value={form.cancellationWindowHours}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, cancellationWindowHours: Number(e.target.value) }))
                  }
                  className="w-full h-9 px-2.5 rounded border border-[#D8CBB8] bg-[#FBF9F5]"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#47433E] mb-1">
                  Change Request Cutoff (Hours)
                </label>
                <input
                  type="number"
                  min={0}
                  max={720}
                  value={form.changeRequestDeadlineHours}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, changeRequestDeadlineHours: Number(e.target.value) }))
                  }
                  className="w-full h-9 px-2.5 rounded border border-[#D8CBB8] bg-[#FBF9F5]"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#47433E] mb-1">
                  Waitlist Claim Window (Hours)
                </label>
                <input
                  type="number"
                  min={1}
                  max={72}
                  value={form.waitlistClaimWindowHours}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, waitlistClaimWindowHours: Number(e.target.value) }))
                  }
                  className="w-full h-9 px-2.5 rounded border border-[#D8CBB8] bg-[#FBF9F5]"
                />
              </div>
            </div>
          </section>

          {/* Deposit Rules */}
          <section className="civic-card p-5 bg-white border border-[#E5DFD5] space-y-4">
            <h2 className="text-base font-bold text-[#1C1917] flex items-center gap-2 border-b border-[#E5DFD5] pb-3">
              <IndianRupee className="w-4 h-4 text-[#1A3B2B]" />
              <span>Deposit &amp; Fee Rules</span>
            </h2>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-[#47433E] mb-1">
                  Security Deposit (%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step="0.5"
                  value={form.depositPercentage}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, depositPercentage: Number(e.target.value) }))
                  }
                  className="w-full h-9 px-2.5 rounded border border-[#D8CBB8] bg-[#FBF9F5]"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#47433E] mb-1">
                  Minimum Security Deposit (₹)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100000}
                  value={form.minimumDepositInr}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, minimumDepositInr: Number(e.target.value) }))
                  }
                  className="w-full h-9 px-2.5 rounded border border-[#D8CBB8] bg-[#FBF9F5]"
                />
              </div>
            </div>
          </section>

          {/* Notification Preferences */}
          <section className="civic-card p-5 bg-white border border-[#E5DFD5] space-y-3">
            <h2 className="text-base font-bold text-[#1C1917] flex items-center gap-2 border-b border-[#E5DFD5] pb-3">
              <Bell className="w-4 h-4 text-[#1A3B2B]" />
              <span>Notification Preferences</span>
            </h2>
            <div className="space-y-2.5 text-xs">
              {(
                [
                  ['sendConfirmationEmails', 'Send confirmation email when a booking request is submitted'],
                  ['sendApprovalEmails', 'Send approval, decline, and receipt emails after staff review'],
                  ['sendMaintenanceImpactEmails', 'Notify affected booking holders when maintenance overlaps'],
                  ['sendFeedbackInvitations', 'Send post-event feedback survey invitation after completion'],
                  ['sendEventReminders', 'Send upcoming event reminders before approved reservations'],
                ] as const
              ).map(([key, label]) => (
                <label key={key} className="flex items-center gap-2.5 cursor-pointer text-[#1C1917]">
                  <input
                    type="checkbox"
                    checked={Boolean(form[key])}
                    onChange={(e) => setForm((p) => ({ ...p, [key]: e.target.checked }))}
                    className="w-4 h-4 accent-[#1A3B2B]"
                  />
                  <span>{label}</span>
                </label>
              ))}
              <div className="pt-2 border-t border-[#E5DFD5] flex items-center justify-between gap-3">
                <label
                  htmlFor="event-reminder-lead-hours"
                  className="font-semibold text-[#47433E]"
                >
                  Default Reminder Lead Time (Hours Before Event)
                </label>
                <input
                  id="event-reminder-lead-hours"
                  type="number"
                  min={1}
                  max={168}
                  value={form.eventReminderLeadHours ?? 24}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, eventReminderLeadHours: Number(e.target.value) }))
                  }
                  className="w-24 h-8 px-2.5 rounded border border-[#D8CBB8] bg-[#FBF9F5] text-right"
                />
              </div>
              <div className="pt-2 border-t border-[#E5DFD5] flex flex-col gap-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] text-[#615B52]">
                    Scheduled hourly via <code className="font-mono">/api/cron/reminders</code>.
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleRunRemindersNow}
                    isLoading={runningReminders}
                    className="text-xs h-8"
                  >
                    Run Due Reminders Now
                  </Button>
                </div>
                {reminderRunMessage && (
                  <p className="text-[11px] font-medium text-[#1A3B2B] bg-[#EBF3EE] border border-[#CDE3D5] rounded px-2.5 py-1.5">
                    {reminderRunMessage}
                  </p>
                )}
              </div>
            </div>
          </section>
        </div>

        {/* General Policy Notes */}
        <section className="civic-card p-5 bg-white border border-[#E5DFD5] space-y-3">
          <h2 className="text-base font-bold text-[#1C1917] flex items-center gap-2 border-b border-[#E5DFD5] pb-3">
            <FileText className="w-4 h-4 text-[#1A3B2B]" />
            <span>General Booking &amp; Facility Policies</span>
          </h2>
          <textarea
            rows={3}
            value={form.generalPolicyNotes}
            onChange={(e) => setForm((p) => ({ ...p, generalPolicyNotes: e.target.value }))}
            className="w-full p-3 rounded border border-[#D8CBB8] bg-[#FBF9F5] text-xs text-[#1C1917]"
          />
          <div className="flex justify-end">
            <Button
              type="submit"
              disabled={saving}
              className="bg-[#1A3B2B] hover:bg-[#132B20] text-white text-xs gap-1.5"
            >
              <Save className="w-3.5 h-3.5" />
              {saving ? 'Saving Settings...' : 'Save Configuration Settings'}
            </Button>
          </div>
        </section>
      </form>

      {/* Required Documents by Event Type & Retention */}
      <section className="civic-card p-5 bg-white border border-[#E5DFD5] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5DFD5] pb-3">
          <div>
            <h2 className="text-base font-bold text-[#1C1917] flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#1A3B2B]" />
              <span>Required Documents by Event Type</span>
            </h2>
            <p className="text-xs text-[#615B52]">
              Configure which permits or authorization letters applicants must upload per event category.
            </p>
          </div>
          <Link
            href="/admin/records"
            className="text-xs font-semibold text-[#1A3B2B] hover:underline"
          >
            Configure Document Retention Periods →
          </Link>
        </div>

        {docBanner && (
          <p className="text-xs font-medium text-[#1A3B2B] bg-[#EBF3EE] border border-[#CDE3D5] rounded px-3 py-2">
            {docBanner}
          </p>
        )}

        <div className="space-y-2">
          {docRequirements.map((req) => (
            <div
              key={req.id}
              className="p-2.5 rounded border border-[#E5DFD5] bg-[#FBF9F5] flex flex-wrap items-center justify-between gap-2 text-xs"
            >
              <div>
                <span className="font-bold text-[#1C1917]">{req.documentName}</span>{' '}
                <span className="text-[#615B52]">({req.eventType})</span>
              </div>
              <div className="flex items-center gap-2">
                <label className="inline-flex items-center gap-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={req.isRequired}
                    onChange={(e) =>
                      setDocRequirements((prev) =>
                        prev.map((item) =>
                          item.id === req.id ? { ...item, isRequired: e.target.checked } : item
                        )
                      )
                    }
                    className="accent-[#1A3B2B]"
                  />
                  <span>Required</span>
                </label>
                <button
                  type="button"
                  aria-label={`Remove ${req.documentName}`}
                  onClick={() =>
                    setDocRequirements((prev) => prev.filter((item) => item.id !== req.id))
                  }
                  className="p-1 text-[#B42318] hover:bg-[#FEF3F2] rounded"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-[#E5DFD5] text-xs">
          <select
            aria-label="Event type for new document rule"
            value={newDocEventType}
            onChange={(e) => setNewDocEventType(e.target.value)}
            className="h-9 px-2.5 rounded border border-[#D8CBB8] bg-[#FBF9F5]"
          >
            {[
              'Community Meeting',
              'Cultural & Heritage Celebration',
              'Private Gathering / Banquet',
              'Civic / Non-profit Workshop',
              'Performance / Rehearsal',
              'Educational Seminar',
              'Other Civic Event',
            ].map((et) => (
              <option key={et} value={et}>
                {et}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={newDocName}
            onChange={(e) => setNewDocName(e.target.value)}
            placeholder="Document name (e.g. Event Permission Letter)"
            className="h-9 px-2.5 rounded border border-[#D8CBB8] bg-[#FBF9F5]"
          />
          <div className="flex items-center gap-2">
            <label className="inline-flex items-center gap-1 cursor-pointer shrink-0">
              <input
                type="checkbox"
                checked={newDocRequired}
                onChange={(e) => setNewDocRequired(e.target.checked)}
                className="accent-[#1A3B2B]"
              />
              <span>Required</span>
            </label>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                if (!newDocName.trim()) return;
                setDocRequirements((prev) => [
                  ...prev,
                  {
                    id: `req-${Date.now().toString(36)}`,
                    eventType: newDocEventType,
                    documentName: newDocName.trim(),
                    isRequired: newDocRequired,
                    updatedAt: new Date().toISOString(),
                  },
                ]);
                setNewDocName('');
              }}
              className="h-9 gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Rule
            </Button>
          </div>
        </div>

        <div className="flex justify-end">
          <Button
            type="button"
            variant="primary"
            size="sm"
            isLoading={savingDocs}
            onClick={handleSaveDocRequirements}
            className="text-xs gap-1.5"
          >
            <Save className="w-3.5 h-3.5" />
            Save Document Rules
          </Button>
        </div>
      </section>

      {/* Approval Workflow Stages */}
      <section className="civic-card p-5 bg-white border border-[#E5DFD5] space-y-4">
        <div className="border-b border-[#E5DFD5] pb-3">
          <h2 className="text-base font-bold text-[#1C1917] flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#1A3B2B]" />
            <span>Booking Approval Workflow Stages</span>
          </h2>
          <p className="text-xs text-[#615B52]">
            Configure single or multi-stage review steps and assign authorized reviewers. Final availability checks always run before final approval.
          </p>
        </div>

        {workflowBanner && (
          <p className="text-xs font-medium text-[#1A3B2B] bg-[#EBF3EE] border border-[#CDE3D5] rounded px-3 py-2">
            {workflowBanner}
          </p>
        )}

        <div className="space-y-2">
          {workflowStages.map((st, idx) => (
            <div
              key={st.id}
              className="p-3 rounded border border-[#E5DFD5] bg-[#FBF9F5] flex flex-wrap items-center justify-between gap-2 text-xs"
            >
              <div>
                <div className="font-bold text-[#1C1917]">
                  Stage {idx + 1}: {st.name}
                </div>
                <div className="text-[11px] text-[#615B52]">
                  Roles: {st.allowedRoles.join(', ')}
                  {st.reviewerEmails.length > 0
                    ? ` • Assigned Reviewers: ${st.reviewerEmails.join(', ')}`
                    : ' • Any authorized user in role'}
                </div>
              </div>
              {workflowStages.length > 1 && (
                <button
                  type="button"
                  aria-label={`Remove ${st.name}`}
                  onClick={() =>
                    setWorkflowStages((prev) =>
                      prev
                        .filter((item) => item.id !== st.id)
                        .map((item, i) => ({ ...item, stageOrder: i + 1 }))
                    )
                  }
                  className="p-1 text-[#B42318] hover:bg-[#FEF3F2] rounded"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 pt-2 border-t border-[#E5DFD5] text-xs">
          <input
            type="text"
            value={newStageName}
            onChange={(e) => setNewStageName(e.target.value)}
            placeholder="Stage name (e.g. Facility Staff Review)"
            className="h-9 px-2.5 rounded border border-[#D8CBB8] bg-[#FBF9F5]"
          />
          <select
            aria-label="Allowed role for stage"
            value={newStageRole}
            onChange={(e) => setNewStageRole(e.target.value as 'ADMIN' | 'STAFF')}
            className="h-9 px-2.5 rounded border border-[#D8CBB8] bg-[#FBF9F5]"
          >
            <option value="STAFF">Hall Staff + Admin</option>
            <option value="ADMIN">Administrator Only</option>
          </select>
          <input
            type="text"
            value={newStageEmails}
            onChange={(e) => setNewStageEmails(e.target.value)}
            placeholder="Reviewer emails (comma-separated, optional)"
            className="h-9 px-2.5 rounded border border-[#D8CBB8] bg-[#FBF9F5]"
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              if (!newStageName.trim()) return;
              const parsedEmails = newStageEmails
                .split(',')
                .map((e) => e.trim().toLowerCase())
                .filter(Boolean);
              setWorkflowStages((prev) => [
                ...prev,
                {
                  id: `stage-${Date.now().toString(36)}`,
                  stageOrder: prev.length + 1,
                  name: newStageName.trim(),
                  allowedRoles: newStageRole === 'STAFF' ? ['STAFF', 'ADMIN'] : ['ADMIN'],
                  reviewerEmails: parsedEmails,
                  updatedAt: new Date().toISOString(),
                },
              ]);
              setNewStageName('');
              setNewStageEmails('');
            }}
            className="h-9 gap-1"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Stage
          </Button>
        </div>

        <div className="flex justify-end">
          <Button
            type="button"
            variant="primary"
            size="sm"
            isLoading={savingWorkflow}
            onClick={handleSaveWorkflowStages}
            className="text-xs gap-1.5"
          >
            <Save className="w-3.5 h-3.5" />
            Save Workflow Stages
          </Button>
        </div>
      </section>

      {/* Settings Audit History */}
      <section className="civic-card p-5 bg-white border border-[#E5DFD5] space-y-3">
        <h2 className="text-base font-bold text-[#1C1917] flex items-center gap-2 border-b border-[#E5DFD5] pb-3">
          <History className="w-4 h-4 text-[#1A3B2B]" />
          <span>Settings Change Audit History ({history.length})</span>
        </h2>
        {history.length === 0 ? (
          <p className="text-xs text-[#615B52] py-4 text-center">
            No settings changes recorded yet.
          </p>
        ) : (
          <div className="divide-y divide-[#E5DFD5]">
            {history.map((ev) => (
              <div
                key={ev.id}
                className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
              >
                <div>
                  <p className="font-semibold text-[#1C1917]">{ev.summary}</p>
                  <p className="text-[11px] text-[#615B52]">Changed by: {ev.actorEmail}</p>
                </div>
                <span className="text-[11px] text-[#8A8275] shrink-0">
                  {formatDateTimeInAppTz(ev.timestamp)}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
