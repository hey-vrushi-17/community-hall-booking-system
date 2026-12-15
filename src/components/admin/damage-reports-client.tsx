'use client';

import * as React from 'react';
import {
  ClipboardCheck,
  Upload,
  FileText,
  Trash2,
  History,
  AlertCircle,
  CheckCircle2,
  Edit3,
  ShieldCheck,
} from 'lucide-react';
import {
  AuditEvent,
  Booking,
  CleanlinessRating,
  DamageReport,
  DamageReportStatus,
  DepositTrackingSummary,
  EquipmentConditionRating,
  InspectionChecklistEntry,
  InspectionStage,
  UploadedBookingDocument,
} from '@/types';

const DEFAULT_INSPECTION_CHECKLIST: InspectionChecklistEntry[] = [
  { id: 'floors', label: 'Main hall floors, walls & surfaces clean', checked: true },
  { id: 'restrooms', label: 'Restrooms, lobby & waste bins cleared', checked: true },
  { id: 'furniture', label: 'Tables, chairs & stage risers intact', checked: true },
  { id: 'av_gear', label: 'Audio/AV equipment, mics & projector accounted for', checked: true },
  { id: 'safety_exits', label: 'Emergency exits & fire equipment unobstructed', checked: true },
];
import { INSPECTION_POLICY } from '@/lib/config/site-config';
import { Button } from '@/components/ui/button';
import { Alert } from '@/components/ui/alert';
import {
  formatDateInAppTz,
  formatDateTimeInAppTz,
  getAppTodayDateString,
} from '@/lib/utils/timezone';

interface DamageReportsClientProps {
  initialReports: DamageReport[];
  approvedBookings?: Booking[];
  endedBookings: Booking[];
  initialAuditHistory: AuditEvent[];
}

const STATUS_LABELS: Record<DamageReportStatus, { label: string; classes: string }> = {
  NO_DAMAGE: {
    label: 'No Damage',
    classes: 'bg-[#EBF3EE] text-[#1A3B2B] border-[#CDE3D5]',
  },
  UNDER_REVIEW: {
    label: 'Under Review',
    classes: 'bg-[#FAEEE8] text-[#9A3412] border-[#F1CEBF]',
  },
  PENALTY_ASSESSED: {
    label: 'Penalty Assessed',
    classes: 'bg-[#FEF3F2] text-[#B42318] border-[#FECDCA]',
  },
};

export function DamageReportsClient({
  initialReports,
  approvedBookings = [],
  endedBookings,
  initialAuditHistory,
}: DamageReportsClientProps) {
  const [reports, setReports] = React.useState<DamageReport[]>(initialReports);
  const [auditHistory, setAuditHistory] = React.useState<AuditEvent[]>(initialAuditHistory);

  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [inspectionStage, setInspectionStage] = React.useState<InspectionStage>('POST_EVENT');
  const selectableBookings =
    inspectionStage === 'PRE_EVENT' && approvedBookings.length > 0
      ? approvedBookings
      : endedBookings;
  const [bookingId, setBookingId] = React.useState(endedBookings[0]?.id || approvedBookings[0]?.id || '');
  const [inspectionDate, setInspectionDate] = React.useState(getAppTodayDateString());
  const [status, setStatus] = React.useState<DamageReportStatus>('NO_DAMAGE');
  const [cleanlinessRating, setCleanlinessRating] = React.useState<CleanlinessRating>('GOOD');
  const [equipmentCondition, setEquipmentCondition] =
    React.useState<EquipmentConditionRating>('INTACT');
  const [inspectionChecklist, setInspectionChecklist] = React.useState<InspectionChecklistEntry[]>(
    DEFAULT_INSPECTION_CHECKLIST
  );
  const [beforeConditionNotes, setBeforeConditionNotes] = React.useState('');
  const [damageDescription, setDamageDescription] = React.useState('');
  const [repairCost, setRepairCost] = React.useState('0');
  const [evidence, setEvidence] = React.useState<UploadedBookingDocument[]>([]);

  const [isUploading, setIsUploading] = React.useState(false);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [success, setSuccess] = React.useState<string | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

  // Deposit return drawer/inline state per report
  const [depositTargetBookingId, setDepositTargetBookingId] = React.useState<string | null>(null);
  const [depositSummary, setDepositSummary] = React.useState<DepositTrackingSummary | null>(null);
  const [depositReturnAmount, setDepositReturnAmount] = React.useState('0');
  const [depositReturnMethod, setDepositReturnMethod] = React.useState<
    'BANK_TRANSFER' | 'STRIPE_REFUND' | 'CASH_DESK'
  >('BANK_TRANSFER');
  const [depositReturnRef, setDepositReturnRef] = React.useState('');
  const [depositReturnNotes, setDepositReturnNotes] = React.useState('');
  const [depositSaving, setDepositSaving] = React.useState(false);
  const [depositFeedback, setDepositFeedback] = React.useState<string | null>(null);

  const openDepositReturn = async (targetBookingId: string, suggestedDeduction: number) => {
    if (depositTargetBookingId === targetBookingId) {
      setDepositTargetBookingId(null);
      return;
    }
    setDepositTargetBookingId(targetBookingId);
    setDepositFeedback(null);
    setDepositReturnRef('');
    setDepositReturnNotes('');
    try {
      const res = await fetch(
        `/api/admin/bookings/${encodeURIComponent(targetBookingId)}/deposit-return`,
        { cache: 'no-store' }
      );
      const data = await res.json();
      if (res.ok && data.summary) {
        const s = data.summary as DepositTrackingSummary;
        setDepositSummary(s);
        const suggestedReturn = Math.max(0, s.requiredDeposit - suggestedDeduction);
        setDepositReturnAmount(String(suggestedReturn));
      }
    } catch {
      setDepositFeedback('Unable to load deposit summary.');
    }
  };

  const handleRecordDepositReturn = async (targetBookingId: string) => {
    if (depositSaving) return;
    setDepositSaving(true);
    setDepositFeedback(null);
    try {
      const res = await fetch(
        `/api/admin/bookings/${encodeURIComponent(targetBookingId)}/deposit-return`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            returnedAmount: Number(depositReturnAmount) || 0,
            returnMethod: depositReturnMethod,
            referenceCode: depositReturnRef.trim() || undefined,
            notes: depositReturnNotes.trim() || undefined,
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        setDepositFeedback(data.error || 'Failed to record deposit return.');
        return;
      }
      if (data.summary) setDepositSummary(data.summary);
      setDepositFeedback(data.message || 'Deposit return recorded.');
    } catch {
      setDepositFeedback('Network error while recording deposit return.');
    } finally {
      setDepositSaving(false);
    }
  };

  const reloadAll = async () => {
    const res = await fetch('/api/admin/damage-reports', { cache: 'no-store' });
    if (res.ok) {
      const data = await res.json();
      setReports(data.reports || []);
      setAuditHistory(data.auditHistory || []);
    }
  };

  const resetForm = () => {
    setEditingId(null);
    setInspectionStage('POST_EVENT');
    setBookingId(endedBookings[0]?.id || approvedBookings[0]?.id || '');
    setInspectionDate(getAppTodayDateString());
    setStatus('NO_DAMAGE');
    setCleanlinessRating('GOOD');
    setEquipmentCondition('INTACT');
    setInspectionChecklist(DEFAULT_INSPECTION_CHECKLIST);
    setBeforeConditionNotes('');
    setDamageDescription('');
    setRepairCost('0');
    setEvidence([]);
    setError(null);
  };

  const startEdit = (r: DamageReport) => {
    setEditingId(r.id);
    setInspectionStage(r.inspectionStage || 'POST_EVENT');
    setBookingId(r.bookingId);
    setInspectionDate(r.inspectionDate.slice(0, 10));
    setStatus(r.status);
    setCleanlinessRating(r.cleanlinessRating || 'GOOD');
    setEquipmentCondition(r.equipmentCondition || 'INTACT');
    setInspectionChecklist(
      r.inspectionChecklist && r.inspectionChecklist.length > 0
        ? r.inspectionChecklist
        : DEFAULT_INSPECTION_CHECKLIST
    );
    setBeforeConditionNotes(r.beforeConditionNotes || '');
    setDamageDescription(r.damageDescription);
    setRepairCost(String(r.repairCost));
    setEvidence(r.evidence || []);
    setError(null);
    setSuccess(null);
  };

  const handleUploadEvidence = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError(null);
    setIsUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/admin/damage-reports/evidence', {
        method: 'POST',
        body: fd,
      });
      const data = await res.json();
      if (!res.ok || !data.evidence) {
        setError(data.error || 'Failed to upload evidence.');
        return;
      }
      setEvidence((prev) => [...prev, data.evidence]);
    } catch {
      setError('Network error while uploading evidence.');
    } finally {
      setIsUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setIsSubmitting(true);

    try {
      const isoDate = inspectionDate.includes('T')
        ? inspectionDate
        : `${inspectionDate}T12:00:00.000Z`;

      const res = await fetch(
        editingId
          ? `/api/admin/damage-reports/${encodeURIComponent(editingId)}`
          : '/api/admin/damage-reports',
        {
          method: editingId ? 'PATCH' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            bookingId,
            inspectionStage,
            inspectionDate: isoDate,
            status,
            cleanlinessRating,
            equipmentCondition,
            inspectionChecklist,
            beforeConditionNotes,
            damageDescription,
            repairCost: Number(repairCost) || 0,
            penaltyAmount: Number(repairCost) || 0,
            evidence,
          }),
        }
      );

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Unable to save inspection report.');
        return;
      }

      setSuccess(data.message || 'Inspection report saved.');
      resetForm();
      await reloadAll();
    } catch {
      setError('Network error while saving inspection report.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-8">
      {success && (
        <Alert variant="success" className="text-xs">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{success}</span>
          </div>
        </Alert>
      )}
      {error && (
        <Alert variant="error" className="text-xs">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        </Alert>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Create / Update Form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 civic-card p-5 bg-white border border-[#E5DFD5] space-y-4 text-xs"
        >
          <div className="flex items-center justify-between border-b border-[#E5DFD5] pb-3">
            <h2 className="text-sm font-bold text-[#1C1917] flex items-center gap-2">
              <ClipboardCheck className="w-4 h-4 text-[#1A3B2B]" />
              <span>{editingId ? 'Update Inspection Report' : 'New Hall Inspection Report'}</span>
            </h2>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="text-xs text-[#615B52] hover:underline"
              >
                Cancel Edit
              </button>
            )}
          </div>

          <p className="text-[11px] text-[#615B52] bg-[#FBF9F5] p-2.5 rounded border border-[#E5DFD5]">
            Policy: Dispute window <strong>{INSPECTION_POLICY.disputeDeadlineDays} days</strong> •
            Payment grace <strong>{INSPECTION_POLICY.penaltyPaymentDeadlineDays} days</strong> • No
            automatic charges are made.
          </p>

          <div>
            <label className="block font-semibold text-[#1C1917] mb-1">
              Inspection Stage *
            </label>
            <select
              disabled={Boolean(editingId)}
              value={inspectionStage}
              onChange={(e) => {
                const nextStage = e.target.value as InspectionStage;
                setInspectionStage(nextStage);
                const list = nextStage === 'PRE_EVENT' ? approvedBookings : endedBookings;
                if (list.length > 0) setBookingId(list[0].id);
              }}
              className="w-full px-3 py-2 rounded-md border border-[#E5DFD5] bg-[#FBF9F5] text-xs disabled:opacity-60"
            >
              <option value="PRE_EVENT">Pre-Event Condition Check (Before Event)</option>
              <option value="POST_EVENT">Post-Event Inspection &amp; Damage Report</option>
            </select>
          </div>

          <div>
            <label className="block font-semibold text-[#1C1917] mb-1">
              {inspectionStage === 'PRE_EVENT' ? 'Approved Booking *' : 'Ended Approved Booking *'}
            </label>
            <select
              required
              disabled={Boolean(editingId)}
              value={bookingId}
              onChange={(e) => setBookingId(e.target.value)}
              className="w-full px-3 py-2 rounded-md border border-[#E5DFD5] bg-[#FBF9F5] text-xs disabled:opacity-60"
            >
              {selectableBookings.length === 0 ? (
                <option value="">No eligible approved bookings found</option>
              ) : (
                selectableBookings.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.referenceNumber} — {b.hallName} ({formatDateInAppTz(b.endTime)})
                  </option>
                ))
              )}
            </select>
          </div>

          <div>
            <label className="block font-semibold text-[#1C1917] mb-1">
              Pre-Event Condition Notes (Before Event)
            </label>
            <textarea
              rows={2}
              value={beforeConditionNotes}
              onChange={(e) => setBeforeConditionNotes(e.target.value)}
              placeholder="Note baseline hall & equipment condition prior to handover..."
              className="w-full px-3 py-2 rounded-md border border-[#E5DFD5] bg-[#FBF9F5] text-xs"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#1C1917] mb-1">
                Inspection Date *
              </label>
              <input
                type="date"
                required
                value={inspectionDate}
                onChange={(e) => setInspectionDate(e.target.value)}
                className="w-full px-3 py-2 rounded-md border border-[#E5DFD5] bg-[#FBF9F5] text-xs"
              />
            </div>

            <div>
              <label className="block font-semibold text-[#1C1917] mb-1">
                Assessment Status *
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as DamageReportStatus)}
                className="w-full px-3 py-2 rounded-md border border-[#E5DFD5] bg-[#FBF9F5] text-xs"
              >
                <option value="NO_DAMAGE">No Damage</option>
                <option value="UNDER_REVIEW">Under Review</option>
                <option value="PENALTY_ASSESSED">Penalty Assessed</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#1C1917] mb-1">
                Cleanliness Rating *
              </label>
              <select
                value={cleanlinessRating}
                onChange={(e) => setCleanlinessRating(e.target.value as CleanlinessRating)}
                className="w-full px-3 py-2 rounded-md border border-[#E5DFD5] bg-[#FBF9F5] text-xs"
              >
                <option value="GOOD">Good / Clean</option>
                <option value="FAIR">Fair / Minor Sweep Needed</option>
                <option value="NEEDS_CLEANING">Needs Extra Cleaning</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-[#1C1917] mb-1">
                Equipment Condition *
              </label>
              <select
                value={equipmentCondition}
                onChange={(e) => setEquipmentCondition(e.target.value as EquipmentConditionRating)}
                className="w-full px-3 py-2 rounded-md border border-[#E5DFD5] bg-[#FBF9F5] text-xs"
              >
                <option value="INTACT">Intact / Working</option>
                <option value="MINOR_WEAR">Minor Wear</option>
                <option value="DAMAGED">Damaged / Missing</option>
              </select>
            </div>
          </div>

          <div className="p-3 rounded-md bg-[#FBF9F5] border border-[#E5DFD5] space-y-2">
            <span className="block font-semibold text-[#1C1917]">
              Before / After Inspection Checklist
            </span>
            <div className="space-y-1.5">
              {inspectionChecklist.map((item) => (
                <label
                  key={item.id}
                  className="flex items-center gap-2 text-[11px] text-[#4D4841] cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={item.checked}
                    onChange={(e) =>
                      setInspectionChecklist((prev) =>
                        prev.map((c) =>
                          c.id === item.id ? { ...c, checked: e.target.checked } : c
                        )
                      )
                    }
                  />
                  <span>{item.label}</span>
                </label>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between gap-2 mb-1">
              <label className="block font-semibold text-[#1C1917]">
                Estimated Repair Cost / Penalty (₹)
              </label>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => setRepairCost(String(INSPECTION_POLICY.minorDamagePenalty))}
                  className="text-[10px] px-1.5 py-0.5 rounded bg-[#F3EFE8] text-[#1C1917] hover:bg-[#E5DFD5]"
                >
                  Minor (₹{INSPECTION_POLICY.minorDamagePenalty})
                </button>
                <button
                  type="button"
                  onClick={() => setRepairCost(String(INSPECTION_POLICY.majorDamagePenalty))}
                  className="text-[10px] px-1.5 py-0.5 rounded bg-[#F3EFE8] text-[#1C1917] hover:bg-[#E5DFD5]"
                >
                  Major (₹{INSPECTION_POLICY.majorDamagePenalty})
                </button>
              </div>
            </div>
            <input
              type="number"
              min={0}
              step="1"
              value={repairCost}
              onChange={(e) => setRepairCost(e.target.value)}
              className="w-full px-3 py-2 rounded-md border border-[#E5DFD5] bg-[#FBF9F5] text-xs"
            />
          </div>

          <div>
            <label className="block font-semibold text-[#1C1917] mb-1">
              Inspection &amp; Damage Description *
            </label>
            <textarea
              required
              rows={3}
              value={damageDescription}
              onChange={(e) => setDamageDescription(e.target.value)}
              placeholder="Document hall condition, any equipment or furniture damage, and inspection findings..."
              className="w-full px-3 py-2 rounded-md border border-[#E5DFD5] bg-[#FBF9F5] text-xs"
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="font-semibold text-[#1C1917]">
                Supporting Photos / Documents
              </label>
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.jpg,.jpeg,.png,.webp"
                onChange={handleUploadEvidence}
                className="hidden"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isUploading || evidence.length >= 5}
                onClick={() => fileInputRef.current?.click()}
                className="text-xs gap-1"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{isUploading ? 'Uploading...' : 'Add Evidence'}</span>
              </Button>
            </div>

            {evidence.length > 0 && (
              <ul className="space-y-1">
                {evidence.map((ev) => (
                  <li
                    key={ev.id}
                    className="flex items-center justify-between gap-2 p-2 rounded bg-[#FBF9F5] border border-[#E5DFD5]"
                  >
                    <span className="truncate flex items-center gap-1.5">
                      <FileText className="w-3.5 h-3.5 text-[#1A3B2B] shrink-0" />
                      {ev.name}
                    </span>
                    <button
                      type="button"
                      onClick={() => setEvidence((prev) => prev.filter((x) => x.id !== ev.id))}
                      aria-label={`Remove ${ev.name}`}
                      className="text-[#8A8275] hover:text-[#B42318]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <Button
            type="submit"
            variant="primary"
            disabled={isSubmitting || (!editingId && endedBookings.length === 0)}
            className="w-full text-xs"
          >
            {isSubmitting
              ? 'Saving Report...'
              : editingId
              ? 'Save Report Changes'
              : 'Submit Inspection Report'}
          </Button>
        </form>

        {/* Reports List & Audit History */}
        <div className="lg:col-span-7 space-y-6">
          <div className="civic-card p-5 bg-white border border-[#E5DFD5] space-y-4">
            <h2 className="text-sm font-bold text-[#1C1917]">
              Recorded Damage &amp; Inspection Reports ({reports.length})
            </h2>

            {reports.length === 0 ? (
              <p className="text-xs text-[#8A8275] py-6 text-center">
                No hall inspection reports recorded yet.
              </p>
            ) : (
              <div className="space-y-3">
                {reports.map((r) => {
                  const badge = STATUS_LABELS[r.status];
                  return (
                    <div
                      key={r.id}
                      className="p-4 rounded-lg border border-[#E5DFD5] bg-[#FBF9F5] space-y-2 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="font-mono font-bold text-[#1C1917]">
                            {r.bookingReference}
                          </span>{' '}
                          <span className="text-[#615B52]">• {r.hallName}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${badge.classes}`}
                          >
                            {badge.label}
                          </span>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => openDepositReturn(r.bookingId, r.repairCost)}
                            className="h-7 px-2 text-[11px] gap-1 text-[#1A3B2B] border-[#CDE3D5]"
                          >
                            <ShieldCheck className="w-3 h-3" />
                            <span>Deposit Return</span>
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => startEdit(r)}
                            className="h-7 px-2 text-[11px] gap-1"
                          >
                            <Edit3 className="w-3 h-3" />
                            <span>Edit</span>
                          </Button>
                        </div>
                      </div>

                      <p className="text-[#4D4841]">{r.damageDescription}</p>

                      <div className="flex flex-wrap items-center gap-4 text-[11px] text-[#615B52]">
                        <span>
                          <strong>Inspection Date:</strong> {formatDateInAppTz(r.inspectionDate)}
                        </span>
                        <span>
                          <strong>Repair Cost:</strong> ₹{r.repairCost.toLocaleString('en-IN')}
                        </span>
                        <span>
                          <strong>Inspector:</strong> {r.inspectorEmail}
                        </span>
                      </div>

                      {r.evidence.length > 0 && (
                        <div className="flex flex-wrap gap-2 pt-1">
                          {r.evidence.map((ev) => (
                            <a
                              key={ev.id}
                              href={`/api/admin/damage-reports/evidence?reportId=${encodeURIComponent(r.id)}&path=${encodeURIComponent(ev.path)}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[11px] px-2 py-1 rounded bg-white border border-[#E5DFD5] text-[#1A3B2B] hover:border-[#1A3B2B]"
                            >
                              <FileText className="w-3 h-3" />
                              <span>{ev.name}</span>
                            </a>
                          ))}
                        </div>
                      )}

                      {depositTargetBookingId === r.bookingId && depositSummary && (
                        <div className="mt-2 p-3 rounded border border-[#CDE3D5] bg-white space-y-2.5 text-[11px]">
                          <div className="flex flex-wrap items-center justify-between gap-2 font-bold text-[#1C1917]">
                            <span>
                              Deposit Return — Required: ₹
                              {depositSummary.requiredDeposit.toLocaleString('en-IN')}
                            </span>
                            <span className="px-2 py-0.5 rounded-full bg-[#EBF3EE] text-[#1A3B2B] text-[10px]">
                              Status: {depositSummary.refundStatus.replace(/_/g, ' ')}
                            </span>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                            <div>
                              <label className="block font-semibold text-[#47433E] mb-1">
                                Return Amount (₹)
                              </label>
                              <input
                                type="number"
                                min={0}
                                max={depositSummary.requiredDeposit}
                                value={depositReturnAmount}
                                onChange={(e) => setDepositReturnAmount(e.target.value)}
                                className="w-full h-8 px-2 rounded border border-[#D8CBB8] bg-[#FBF9F5]"
                              />
                            </div>
                            <div>
                              <label className="block font-semibold text-[#47433E] mb-1">
                                Return Method
                              </label>
                              <select
                                value={depositReturnMethod}
                                onChange={(e) =>
                                  setDepositReturnMethod(
                                    e.target.value as 'BANK_TRANSFER' | 'STRIPE_REFUND' | 'CASH_DESK'
                                  )
                                }
                                className="w-full h-8 px-2 rounded border border-[#D8CBB8] bg-[#FBF9F5]"
                              >
                                <option value="BANK_TRANSFER">Bank Transfer</option>
                                <option value="STRIPE_REFUND">Stripe Refund</option>
                                <option value="CASH_DESK">Municipal Cash Desk</option>
                              </select>
                            </div>
                            <div>
                              <label className="block font-semibold text-[#47433E] mb-1">
                                Reference / Receipt #
                              </label>
                              <input
                                type="text"
                                value={depositReturnRef}
                                onChange={(e) => setDepositReturnRef(e.target.value)}
                                placeholder="e.g. TXN-9942"
                                className="w-full h-8 px-2 rounded border border-[#D8CBB8] bg-[#FBF9F5]"
                              />
                            </div>
                          </div>
                          <div className="flex flex-col sm:flex-row gap-2 items-stretch sm:items-center">
                            <input
                              type="text"
                              value={depositReturnNotes}
                              onChange={(e) => setDepositReturnNotes(e.target.value)}
                              placeholder="Notes (e.g., Full deposit returned after clean inspection)"
                              className="flex-1 h-8 px-2 rounded border border-[#D8CBB8] bg-[#FBF9F5]"
                            />
                            <Button
                              type="button"
                              size="sm"
                              variant="primary"
                              disabled={depositSaving}
                              onClick={() => handleRecordDepositReturn(r.bookingId)}
                              className="h-8 text-[11px] shrink-0"
                            >
                              {depositSaving ? 'Recording...' : 'Record Deposit Return'}
                            </Button>
                          </div>
                          {depositFeedback && (
                            <p className="font-semibold text-[#1A3B2B]">{depositFeedback}</p>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="civic-card p-5 bg-white border border-[#E5DFD5] space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#8A8275] flex items-center gap-1.5">
              <History className="w-3.5 h-3.5 text-[#1A3B2B]" />
              <span>Report Audit History ({auditHistory.length})</span>
            </h3>
            {auditHistory.length === 0 ? (
              <p className="text-xs text-[#8A8275]">No report audit events yet.</p>
            ) : (
              <ul className="space-y-2 text-xs">
                {auditHistory.map((ev) => (
                  <li
                    key={ev.id}
                    className="p-2.5 rounded bg-[#FBF9F5] border border-[#E5DFD5] flex flex-col sm:flex-row sm:items-center justify-between gap-1"
                  >
                    <div>
                      <span className="font-semibold text-[#1C1917]">{ev.summary}</span>
                      <span className="text-[11px] text-[#615B52] block">By {ev.actorEmail}</span>
                    </div>
                    <span className="text-[11px] text-[#8A8275] shrink-0">
                      {formatDateTimeInAppTz(ev.timestamp)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
