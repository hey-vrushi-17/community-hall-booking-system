'use client';

import * as React from 'react';
import { CheckCircle2, AlertCircle, SlidersHorizontal, Clock } from 'lucide-react';
import { Booking, BookingAmendment, Hall } from '@/types';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert } from '@/components/ui/alert';
import {
  EquipmentId,
  getAvailableEquipmentForHall,
  getAvailableRoomLayoutsForHall,
  RoomLayoutId,
} from '@/lib/config/equipment-catalog';
import {
  formatTimeInAppTz,
  getAppTodayDateString,
  getDatePartInAppTz,
} from '@/lib/utils/timezone';

interface BookingAmendmentPanelProps {
  booking: Booking;
  defaultEmail?: string;
  onSubmitted?: (amendment: BookingAmendment) => void;
}

export function BookingAmendmentPanel({
  booking,
  defaultEmail,
  onSubmitted,
}: BookingAmendmentPanelProps) {
  const [hall, setHall] = React.useState<Hall | null>(null);
  const [amendments, setAmendments] = React.useState<BookingAmendment[]>([]);
  const [loading, setLoading] = React.useState(true);

  const [requestedDate, setRequestedDate] = React.useState(() =>
    getDatePartInAppTz(booking.startTime)
  );
  const [requestedStartTime, setRequestedStartTime] = React.useState(() =>
    formatTimeInAppTz(booking.startTime)
  );
  const [requestedEndTime, setRequestedEndTime] = React.useState(() =>
    formatTimeInAppTz(booking.endTime)
  );
  const [requestedAttendees, setRequestedAttendees] = React.useState<number>(
    booking.expectedAttendees
  );
  const [requestedRoomLayout, setRequestedRoomLayout] =
    React.useState<RoomLayoutId>('THEATER');
  const [equipmentQuantities, setEquipmentQuantities] = React.useState<
    Record<EquipmentId, number>
  >({
    tables: 0,
    chairs: 0,
    microphones: 0,
    projector: 0,
    podium: 0,
  });
  const [requestedNotes, setRequestedNotes] = React.useState('');
  const [reason, setReason] = React.useState('');
  const [requesterEmail, setRequesterEmail] = React.useState(defaultEmail || '');

  const [preview, setPreview] = React.useState<{
    originalEstimatedTotal: number;
    revisedBaseRentalFee: number;
    revisedSetupAndEquipmentFee: number;
    revisedSecurityDeposit: number;
    revisedEstimatedTotal: number;
    priceDifference: number;
    feeLineItems: Array<{ label: string; amount: number }>;
    slotAvailable: boolean;
    slotConflictMessage?: string;
  } | null>(null);
  const [previewError, setPreviewError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const [submitSuccess, setSubmitSuccess] = React.useState<string | null>(null);

  React.useEffect(() => {
    let active = true;
    fetch(`/api/bookings/amendments?bookingId=${encodeURIComponent(booking.id)}`, {
      cache: 'no-store',
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        setAmendments(data.amendments || []);
        setHall(data.hall || null);
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [booking.id]);

  const equipmentList = React.useMemo(
    () =>
      (Object.entries(equipmentQuantities) as Array<[EquipmentId, number]>)
        .filter(([, qty]) => qty > 0)
        .map(([id, quantity]) => ({ id, quantity })),
    [equipmentQuantities]
  );

  React.useEffect(() => {
    if (!requestedDate || !requestedStartTime || !requestedEndTime) return;
    if (requestedEndTime <= requestedStartTime) return;

    let active = true;
    const timer = setTimeout(async () => {
      try {
        const res = await fetch('/api/bookings/amendments/preview', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            bookingId: booking.id,
            requestedDate,
            requestedStartTime,
            requestedEndTime,
            requestedRoomLayout,
            requestedEquipment: equipmentList,
          }),
        });
        const data = await res.json();
        if (!active) return;
        if (!res.ok) {
          setPreview(null);
          setPreviewError(data.error || 'Unable to calculate revised price.');
        } else {
          setPreview({
            ...data.pricing,
            slotAvailable: data.slotAvailable,
            slotConflictMessage: data.slotConflictMessage,
          });
          setPreviewError(null);
        }
      } catch {
        if (active) setPreviewError('Network error while calculating revised price.');
      }
    }, 250);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [
    booking.id,
    requestedDate,
    requestedStartTime,
    requestedEndTime,
    requestedRoomLayout,
    equipmentList,
  ]);

  const layouts = React.useMemo(
    () => (hall ? getAvailableRoomLayoutsForHall(hall) : []),
    [hall]
  );
  const equipmentOptions = React.useMemo(
    () => (hall ? getAvailableEquipmentForHall(hall) : []),
    [hall]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitError(null);
    setSubmitSuccess(null);

    if (!requesterEmail.trim()) {
      setSubmitError('Please enter the email address associated with this booking.');
      return;
    }
    if (reason.trim().length < 5) {
      setSubmitError('Please provide a brief reason for the amendment (at least 5 characters).');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/bookings/amendments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bookingId: booking.id,
          requesterEmail: requesterEmail.trim(),
          reason: reason.trim(),
          requestedDate,
          requestedStartTime,
          requestedEndTime,
          requestedAttendees: Number(requestedAttendees),
          requestedRoomLayout,
          requestedEquipment: equipmentList,
          requestedNotes: requestedNotes.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSubmitError(data.error || 'Unable to submit booking amendment.');
        return;
      }

      setAmendments((prev) => [data.amendment, ...prev]);
      setReason('');
      setRequestedNotes('');
      setSubmitSuccess(
        data.message ||
          'Amendment submitted for staff review. Original booking remains unchanged until approved.'
      );
      if (onSubmitted && data.amendment) {
        onSubmitted(data.amendment);
      }
    } catch {
      setSubmitError('Network error while submitting booking amendment.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <p className="text-xs text-[#615B52] py-2">Loading amendment options...</p>;
  }

  return (
    <div className="space-y-4">
      <form
        onSubmit={handleSubmit}
        className="p-4 rounded-md border border-[#E5DFD5] bg-[#FBF9F5] space-y-4 text-xs"
      >
        <div className="flex items-center justify-between gap-2 border-b border-[#E5DFD5] pb-2">
          <div className="flex items-center gap-1.5 font-bold text-[#1C1917]">
            <SlidersHorizontal className="w-4 h-4 text-[#1A3B2B]" />
            <span>Request Booking Amendment (Requires Staff Approval)</span>
          </div>
          {hall && (
            <span className="text-[11px] text-[#615B52]">
              Max {hall.capacity} guests &bull; {hall.operatingHours.open}–{hall.operatingHours.close}
            </span>
          )}
        </div>

        {submitError && (
          <Alert variant="error" title="Unable to Submit Amendment">
            {submitError}
          </Alert>
        )}
        {submitSuccess && (
          <Alert variant="success" title="Amendment Queued for Review">
            {submitSuccess}
          </Alert>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <div>
            <label className="block text-[11px] font-semibold text-[#47433E] mb-1">
              Event Date
            </label>
            <input
              type="date"
              min={getAppTodayDateString()}
              value={requestedDate}
              onChange={(e) => setRequestedDate(e.target.value)}
              className="w-full h-9 px-2.5 rounded border border-[#D8CBB8] bg-white text-xs"
              required
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-[#47433E] mb-1">
              Start Time
            </label>
            <input
              type="time"
              value={requestedStartTime}
              onChange={(e) => setRequestedStartTime(e.target.value)}
              className="w-full h-9 px-2.5 rounded border border-[#D8CBB8] bg-white text-xs"
              required
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-[#47433E] mb-1">
              End Time
            </label>
            <input
              type="time"
              value={requestedEndTime}
              onChange={(e) => setRequestedEndTime(e.target.value)}
              className="w-full h-9 px-2.5 rounded border border-[#D8CBB8] bg-white text-xs"
              required
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-[#47433E] mb-1">
              Expected Attendance
            </label>
            <input
              type="number"
              min={1}
              max={hall?.capacity || 2000}
              value={requestedAttendees}
              onChange={(e) => setRequestedAttendees(Number(e.target.value) || 1)}
              className="w-full h-9 px-2.5 rounded border border-[#D8CBB8] bg-white text-xs"
              required
            />
          </div>
        </div>

        {layouts.length > 0 && (
          <div>
            <label className="block text-[11px] font-semibold text-[#47433E] mb-1">
              Room Setup / Layout
            </label>
            <select
              value={requestedRoomLayout}
              onChange={(e) => setRequestedRoomLayout(e.target.value as RoomLayoutId)}
              className="w-full h-9 px-2.5 rounded border border-[#D8CBB8] bg-white text-xs"
            >
              {layouts.map((l) => (
                <option key={l.id} value={l.id} disabled={!l.available}>
                  {l.label} {l.fee > 0 ? `(+₹${l.fee})` : '(Included)'}
                  {!l.available && l.unavailableReason ? ` — ${l.unavailableReason}` : ''}
                </option>
              ))}
            </select>
          </div>
        )}

        {equipmentOptions.length > 0 && (
          <div className="space-y-1.5">
            <label className="block text-[11px] font-semibold text-[#47433E]">
              Equipment Add-Ons
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {equipmentOptions.map((eq) => (
                <div
                  key={eq.id}
                  className={`flex items-center justify-between gap-2 p-2 rounded border border-[#E5DFD5] bg-white ${
                    !eq.available ? 'opacity-50' : ''
                  }`}
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-[#1C1917] truncate">{eq.label}</div>
                    <div className="text-[10px] text-[#615B52]">
                      ₹{eq.unitRate} {eq.unitLabel}
                    </div>
                  </div>
                  <input
                    type="number"
                    min={0}
                    max={eq.maxQuantity}
                    disabled={!eq.available}
                    value={equipmentQuantities[eq.id] || 0}
                    onChange={(e) =>
                      setEquipmentQuantities((prev) => ({
                        ...prev,
                        [eq.id]: Math.max(
                          0,
                          Math.min(eq.maxQuantity, Number(e.target.value) || 0)
                        ),
                      }))
                    }
                    className="w-16 h-8 px-2 rounded border border-[#D8CBB8] bg-[#FBF9F5] text-xs text-center"
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        {previewError && (
          <div className="p-2.5 rounded bg-[#FEF3F2] border border-[#FECDCA] text-[#B42318] text-[11px]">
            {previewError}
          </div>
        )}

        {preview && (
          <div className="p-3 rounded-md bg-white border border-[#D8CBB8] space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold text-[#1C1917]">Revised Price Preview</span>
              {preview.slotAvailable ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#EBF3EE] text-[#1A3B2B]">
                  <CheckCircle2 className="w-3 h-3" />
                  Requested Time Available
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#FEF3F2] text-[#B42318]">
                  <AlertCircle className="w-3 h-3" />
                  {preview.slotConflictMessage || 'Slot Conflict'}
                </span>
              )}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] text-[#615B52]">
              <div>
                Previous Est.:{' '}
                <strong className="text-[#1C1917]">
                  ₹{preview.originalEstimatedTotal.toLocaleString('en-IN')}
                </strong>
              </div>
              <div>
                Revised Rental:{' '}
                <strong className="text-[#1C1917]">
                  ₹{preview.revisedBaseRentalFee.toLocaleString('en-IN')}
                </strong>
              </div>
              <div>
                Setup &amp; Equip.:{' '}
                <strong className="text-[#1C1917]">
                  ₹{preview.revisedSetupAndEquipmentFee.toLocaleString('en-IN')}
                </strong>
              </div>
              <div>
                Revised Total:{' '}
                <strong className="text-[#1A3B2B]">
                  ₹{preview.revisedEstimatedTotal.toLocaleString('en-IN')}
                </strong>{' '}
                <span
                  className={
                    preview.priceDifference > 0
                      ? 'text-[#B42318]'
                      : preview.priceDifference < 0
                      ? 'text-[#1A3B2B]'
                      : 'text-[#615B52]'
                  }
                >
                  ({preview.priceDifference >= 0 ? '+' : ''}₹
                  {preview.priceDifference.toLocaleString('en-IN')})
                </span>
              </div>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {!defaultEmail && (
            <div>
              <label className="block text-[11px] font-semibold text-[#47433E] mb-1">
                Booking Requester Email
              </label>
              <input
                type="email"
                value={requesterEmail}
                onChange={(e) => setRequesterEmail(e.target.value)}
                placeholder="email@example.com"
                className="w-full h-9 px-2.5 rounded border border-[#D8CBB8] bg-white text-xs"
                required
              />
            </div>
          )}
          <div className={!defaultEmail ? '' : 'sm:col-span-2'}>
            <label className="block text-[11px] font-semibold text-[#47433E] mb-1">
              Reason for Amendment
            </label>
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g., Extending meeting by 1 hour and adding projector"
              className="w-full h-9 px-2.5 rounded border border-[#D8CBB8] bg-white text-xs"
              required
            />
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-[#47433E] mb-1">
            Additional Setup Notes (Optional)
          </label>
          <input
            type="text"
            value={requestedNotes}
            onChange={(e) => setRequestedNotes(e.target.value)}
            placeholder="Any extra instructions for facility staff..."
            className="w-full h-9 px-2.5 rounded border border-[#D8CBB8] bg-white text-xs"
          />
        </div>

        <div className="flex justify-end">
          <Button
            type="submit"
            size="sm"
            variant="primary"
            disabled={submitting || (preview ? !preview.slotAvailable : false)}
            className="text-xs"
          >
            {submitting ? 'Submitting Amendment...' : 'Submit Amendment for Staff Approval'}
          </Button>
        </div>
      </form>

      {amendments.length > 0 && (
        <div className="space-y-2">
          <h4 className="text-[11px] font-bold uppercase tracking-wider text-[#615B52] flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5" />
            Amendment History ({amendments.length})
          </h4>
          <div className="space-y-2">
            {amendments.map((amd) => (
              <div
                key={amd.id}
                className="p-3 rounded border border-[#E5DFD5] bg-white text-xs space-y-1"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono font-bold text-[#1A3B2B]">
                    {amd.amendmentReference}
                  </span>
                  <Badge
                    variant={
                      amd.status === 'APPROVED'
                        ? 'success'
                        : amd.status === 'REJECTED'
                        ? 'danger'
                        : 'warning'
                    }
                    className="text-[10px]"
                  >
                    {amd.status}
                  </Badge>
                </div>
                <p className="text-[#47433E]">
                  Requested: <strong>{amd.requestedDate}</strong> ({amd.requestedStartTime}–
                  {amd.requestedEndTime}) &bull; {amd.requestedAttendees} guests &bull; Revised Est.{' '}
                  <strong>₹{amd.revisedEstimatedTotal.toLocaleString('en-IN')}</strong> (
                  {amd.priceDifference >= 0 ? '+' : ''}₹
                  {amd.priceDifference.toLocaleString('en-IN')})
                </p>
                {amd.decisionNotes && (
                  <p className="text-[11px] text-[#615B52] italic">
                    Staff note: {amd.decisionNotes}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
