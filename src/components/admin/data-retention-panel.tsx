'use client';

import * as React from 'react';
import { Archive, Trash2, CheckCircle2, FileX2, Shield, Save } from 'lucide-react';
import { DataRetentionPolicy, RetentionReviewCandidate } from '@/types';
import { Button } from '@/components/ui/button';
import { Alert } from '@/components/ui/alert';
import { formatDateInAppTz } from '@/lib/utils/timezone';

interface DataRetentionPanelProps {
  initialPolicy: DataRetentionPolicy;
  initialCandidates: RetentionReviewCandidate[];
  initialSummary: {
    totalRecords: number;
    dueForReviewCount: number;
    documentsDueCount: number;
    archivedCount: number;
    removedCount: number;
  };
}

export function DataRetentionPanel({
  initialPolicy,
  initialCandidates,
  initialSummary,
}: DataRetentionPanelProps) {
  const [policy, setPolicy] = React.useState<DataRetentionPolicy>(initialPolicy);
  const [candidates, setCandidates] = React.useState<RetentionReviewCandidate[]>(initialCandidates);
  const [summary, setSummary] = React.useState(initialSummary);
  const [filterTab, setFilterTab] = React.useState<'ALL' | 'DUE' | 'ARCHIVED' | 'REMOVED'>('ALL');
  const [savingPolicy, setSavingPolicy] = React.useState(false);
  const [busyBookingId, setBusyBookingId] = React.useState<string | null>(null);
  const [banner, setBanner] = React.useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const handleSavePolicy = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPolicy(true);
    setBanner(null);
    try {
      const res = await fetch('/api/admin/retention', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          approvedBookingRetentionDays: policy.approvedBookingRetentionDays,
          closedBookingRetentionDays: policy.closedBookingRetentionDays,
          documentRetentionDays: policy.documentRetentionDays,
          autoArchiveEnabled: policy.autoArchiveEnabled,
          policyVersion: policy.policyVersion,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setBanner({ type: 'error', text: data?.error || 'Failed to update retention policy.' });
      } else {
        setPolicy(data.policy);
        setCandidates(data.candidates || []);
        setSummary(data.summary || summary);
        setBanner({ type: 'success', text: 'Retention periods updated and records re-evaluated.' });
      }
    } catch {
      setBanner({ type: 'error', text: 'Network error while saving retention policy.' });
    } finally {
      setSavingPolicy(false);
    }
  };

  const handleAction = async (
    bookingId: string,
    action: 'REVIEW' | 'ARCHIVE' | 'REMOVE_DOCUMENTS' | 'REMOVE_RECORD'
  ) => {
    setBusyBookingId(bookingId);
    setBanner(null);
    try {
      const res = await fetch('/api/admin/retention', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bookingId, action }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setBanner({ type: 'error', text: data?.error || 'Failed to execute retention action.' });
      } else {
        setCandidates(data.candidates || []);
        setSummary(data.summary || summary);
        setBanner({
          type: 'success',
          text: `Retention action (${action.replace('_', ' ')}) completed and logged to audit trail.`,
        });
      }
    } catch {
      setBanner({ type: 'error', text: 'Network error while executing retention action.' });
    } finally {
      setBusyBookingId(null);
    }
  };

  const visibleCandidates = candidates.filter((c) => {
    if (filterTab === 'DUE') return c.bookingDueForRetention || c.documentsDueForRetention;
    if (filterTab === 'ARCHIVED') return c.retentionStatus === 'ARCHIVED';
    if (filterTab === 'REMOVED') return c.retentionStatus === 'REMOVED';
    return true;
  });

  return (
    <section className="civic-card p-6 bg-white border border-[#E5DFD5] space-y-6">
      <div className="border-b border-[#E5DFD5] pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#1C1917] flex items-center gap-2">
            <Shield className="w-5 h-5 text-[#1A3B2B]" />
            <span>Data Retention Controls (Bookings &amp; Uploaded Documents)</span>
          </h2>
          <p className="text-xs text-[#615B52] mt-0.5">
            Configure retention periods and review, archive, or remove booking records and attached documents per approved policy.
          </p>
        </div>
        <div className="text-xs text-[#615B52]">
          Policy v<span className="font-mono font-semibold text-[#1C1917]">{policy.policyVersion}</span>
        </div>
      </div>

      {banner && <Alert variant={banner.type}>{banner.text}</Alert>}

      {/* Retention Policy Configuration */}
      <form
        onSubmit={handleSavePolicy}
        className="p-4 rounded-lg bg-[#FBF9F5] border border-[#E5DFD5] space-y-4"
      >
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div>
            <label
              htmlFor="approved-retention-days"
              className="block font-semibold text-[#1C1917] mb-1"
            >
              Approved Booking Retention (Days)
            </label>
            <input
              id="approved-retention-days"
              type="number"
              min={30}
              max={3650}
              value={policy.approvedBookingRetentionDays}
              onChange={(e) =>
                setPolicy({
                  ...policy,
                  approvedBookingRetentionDays: Number(e.target.value),
                })
              }
              className="w-full h-9 px-3 rounded border border-[#D8CBB8] bg-white text-xs"
            />
          </div>
          <div>
            <label
              htmlFor="closed-retention-days"
              className="block font-semibold text-[#1C1917] mb-1"
            >
              Rejected / Cancelled Retention (Days)
            </label>
            <input
              id="closed-retention-days"
              type="number"
              min={7}
              max={3650}
              value={policy.closedBookingRetentionDays}
              onChange={(e) =>
                setPolicy({
                  ...policy,
                  closedBookingRetentionDays: Number(e.target.value),
                })
              }
              className="w-full h-9 px-3 rounded border border-[#D8CBB8] bg-white text-xs"
            />
          </div>
          <div>
            <label
              htmlFor="document-retention-days"
              className="block font-semibold text-[#1C1917] mb-1"
            >
              Uploaded Document Retention (Days)
            </label>
            <input
              id="document-retention-days"
              type="number"
              min={7}
              max={3650}
              value={policy.documentRetentionDays}
              onChange={(e) =>
                setPolicy({
                  ...policy,
                  documentRetentionDays: Number(e.target.value),
                })
              }
              className="w-full h-9 px-3 rounded border border-[#D8CBB8] bg-white text-xs"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <label className="inline-flex items-center gap-2 text-xs text-[#1C1917] cursor-pointer">
            <input
              type="checkbox"
              checked={policy.autoArchiveEnabled}
              onChange={(e) =>
                setPolicy({ ...policy, autoArchiveEnabled: e.target.checked })
              }
            />
            <span>Flag expired records automatically for scheduled archival review</span>
          </label>
          <Button
            type="submit"
            size="sm"
            disabled={savingPolicy}
            className="text-xs gap-1.5 bg-[#1A3B2B] hover:bg-[#142e22] text-white"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{savingPolicy ? 'Saving...' : 'Save Retention Policy'}</span>
          </Button>
        </div>
      </form>

      {/* Summary & Filter Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'ALL' as const, label: `All Records (${summary.totalRecords})` },
            { id: 'DUE' as const, label: `Due for Review (${summary.dueForReviewCount})` },
            { id: 'ARCHIVED' as const, label: `Archived (${summary.archivedCount})` },
            { id: 'REMOVED' as const, label: `Removed (${summary.removedCount})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterTab(tab.id)}
              className={`px-3 py-1.5 rounded-md border font-semibold transition-colors ${
                filterTab === tab.id
                  ? 'bg-[#1A3B2B] text-white border-[#1A3B2B]'
                  : 'bg-[#FBF9F5] text-[#615B52] border-[#E5DFD5] hover:text-[#1C1917]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Records Table */}
      <div className="overflow-x-auto border border-[#E5DFD5] rounded-lg">
        <table className="w-full text-left text-xs border-collapse">
          <thead className="bg-[#FBF9F5] border-b border-[#E5DFD5] text-[#615B52]">
            <tr>
              <th className="p-3">Reference &amp; Event</th>
              <th className="p-3">Requester</th>
              <th className="p-3">Age / Window</th>
              <th className="p-3">Documents</th>
              <th className="p-3">Retention Status</th>
              <th className="p-3 text-right">Staff Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5DFD5]">
            {visibleCandidates.slice(0, 25).map((c) => (
              <tr key={c.bookingId} className="hover:bg-[#FBF9F5]">
                <td className="p-3">
                  <div className="font-mono font-bold text-[#1A3B2B]">{c.referenceNumber}</div>
                  <div className="font-semibold text-[#1C1917] truncate max-w-[200px]">
                    {c.eventName}
                  </div>
                  <div className="text-[11px] text-[#615B52]">
                    {c.bookingStatus} • {formatDateInAppTz(c.eventEndTime)}
                  </div>
                </td>
                <td className="p-3">
                  <div className="font-medium text-[#1C1917]">{c.requesterName}</div>
                  <div className="font-mono text-[11px] text-[#615B52]">{c.requesterEmail}</div>
                </td>
                <td className="p-3">
                  <div className="font-semibold text-[#1C1917]">{c.ageDays} days</div>
                  <div className="text-[11px] text-[#615B52]">
                    Limit: {c.applicableRetentionDays}d
                  </div>
                  {c.bookingDueForRetention && (
                    <span className="inline-block mt-0.5 px-1.5 py-0.5 rounded bg-[#FEF3F2] text-[#B42318] text-[10px] font-semibold">
                      Retention Due
                    </span>
                  )}
                </td>
                <td className="p-3">
                  <span className="font-semibold text-[#1C1917]">{c.documentCount}</span> file(s)
                  {c.documentsDueForRetention && (
                    <span className="block text-[10px] text-[#B42318] font-semibold">
                      Docs past {c.documentRetentionDays}d
                    </span>
                  )}
                </td>
                <td className="p-3">
                  <span
                    className={`inline-block px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                      c.retentionStatus === 'ARCHIVED'
                        ? 'bg-[#EBF3EE] text-[#1A3B2B] border-[#C6DFCE]'
                        : c.retentionStatus === 'REMOVED'
                        ? 'bg-[#FEF3F2] text-[#B42318] border-[#FECDCA]'
                        : 'bg-[#FBF9F5] text-[#615B52] border-[#E5DFD5]'
                    }`}
                  >
                    {c.retentionStatus}
                  </span>
                  {c.retentionReviewedBy && (
                    <div className="text-[10px] text-[#8A8275] mt-0.5">
                      By {c.retentionReviewedBy}
                    </div>
                  )}
                </td>
                <td className="p-3 text-right whitespace-nowrap">
                  <div className="inline-flex items-center gap-1.5">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={busyBookingId === c.bookingId}
                      onClick={() => handleAction(c.bookingId, 'REVIEW')}
                      className="h-7 text-[11px] gap-1"
                      title="Mark record reviewed under retention policy"
                    >
                      <CheckCircle2 className="w-3 h-3" />
                      <span>Review</span>
                    </Button>
                    {c.retentionStatus === 'ACTIVE' && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={busyBookingId === c.bookingId}
                        onClick={() => handleAction(c.bookingId, 'ARCHIVE')}
                        className="h-7 text-[11px] gap-1 text-[#1A3B2B] border-[#C6DFCE]"
                        title="Archive booking details per policy"
                      >
                        <Archive className="w-3 h-3" />
                        <span>Archive</span>
                      </Button>
                    )}
                    {c.documentCount > 0 && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={busyBookingId === c.bookingId}
                        onClick={() => handleAction(c.bookingId, 'REMOVE_DOCUMENTS')}
                        className="h-7 text-[11px] gap-1 text-[#9A3412] border-[#F1CEBF]"
                        title="Remove uploaded documents"
                      >
                        <FileX2 className="w-3 h-3" />
                        <span>Purge Docs</span>
                      </Button>
                    )}
                    {c.retentionStatus !== 'REMOVED' && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={busyBookingId === c.bookingId}
                        onClick={() => handleAction(c.bookingId, 'REMOVE_RECORD')}
                        className="h-7 text-[11px] gap-1 text-[#B42318] border-[#FECDCA]"
                        title="Remove PII and documents per retention policy"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Remove</span>
                      </Button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
