'use client';

import * as React from 'react';
import { Save, Clock, ShieldCheck, Bell, IndianRupee, History, FileText } from 'lucide-react';
import { AuditEvent, SystemSettings } from '@/types';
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
    generalPolicyNotes: initialSettings.generalPolicyNotes,
  });

  const [history, setHistory] = React.useState<AuditEvent[]>(initialHistory);
  const [saving, setSaving] = React.useState(false);
  const [banner, setBanner] = React.useState<{ type: 'success' | 'error'; text: string } | null>(null);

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
