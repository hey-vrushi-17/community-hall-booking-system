'use client';

import * as React from 'react';
import { AlertTriangle, CalendarClock, CheckCircle2 } from 'lucide-react';
import { Booking, Hall, MaintenanceWindow } from '@/types';
import { Button } from '@/components/ui/button';
import { Alert } from '@/components/ui/alert';
import {
  formatDateTimeInAppTz,
  formatTimeInAppTz,
  getAppTodayDateString,
  getDatePartInAppTz,
} from '@/lib/utils/timezone';

interface ClosureRebookingBannerProps {
  booking: Booking;
  defaultEmail?: string;
}

export function ClosureRebookingBanner({
  booking,
  defaultEmail,
}: ClosureRebookingBannerProps) {
  const [closure, setClosure] = React.useState<MaintenanceWindow | null>(null);
  const [currentHall, setCurrentHall] = React.useState<Hall | null>(null);
  const [alternativeHalls, setAlternativeHalls] = React.useState<Hall[]>([]);
  const [showForm, setShowForm] = React.useState(false);

  const [targetHallId, setTargetHallId] = React.useState(booking.hallId);
  const [requestedDate, setRequestedDate] = React.useState(() =>
    getDatePartInAppTz(booking.startTime)
  );
  const [requestedStartTime, setRequestedStartTime] = React.useState(() =>
    formatTimeInAppTz(booking.startTime)
  );
  const [requestedEndTime, setRequestedEndTime] = React.useState(() =>
    formatTimeInAppTz(booking.endTime)
  );
  const [requesterEmail, setRequesterEmail] = React.useState(defaultEmail || '');
  const [notes, setNotes] = React.useState('');
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [newBookingRef, setNewBookingRef] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (booking.status !== 'APPROVED' && booking.status !== 'PENDING') return;
    let active = true;
    const qs = `?ref=${encodeURIComponent(booking.referenceNumber)}`;
    fetch(`/api/bookings/${encodeURIComponent(booking.id)}/closure-impact${qs}`, {
      cache: 'no-store',
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data?.impact?.isClosed) return;
        setClosure(data.impact.closure);
        setAlternativeHalls(data.impact.alternativeHalls || []);
        setCurrentHall(data.currentHall || null);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [booking.id, booking.referenceNumber, booking.status]);

  if (!closure) {
    return null;
  }

  const venueOptions: Hall[] = [
    ...(currentHall ? [currentHall] : []),
    ...alternativeHalls,
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch(
        `/api/bookings/${encodeURIComponent(booking.id)}/reschedule`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            requesterEmail: requesterEmail.trim(),
            targetHallId,
            requestedDate,
            requestedStartTime,
            requestedEndTime,
            notes: notes.trim() || undefined,
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Unable to submit rebooking request.');
        return;
      }
      setNewBookingRef(data.newBooking?.referenceNumber || 'Submitted');
      setShowForm(false);
    } catch {
      setError('Network error while submitting rebooking request.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="p-4 rounded-lg bg-[#FEF3F2] border border-[#FECDCA] space-y-3 text-xs">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-1.5 font-bold text-[#912018]">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>Facility Closure Notice: {closure.title}</span>
          </div>
          <p className="text-[#7A271A]">{closure.reason}</p>
          <p className="text-[11px] text-[#912018]">
            Closure window: {formatDateTimeInAppTz(closure.startTime)} –{' '}
            {formatDateTimeInAppTz(closure.endTime)}
          </p>
        </div>

        {!newBookingRef && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setShowForm((v) => !v)}
            className="bg-white text-[#912018] border-[#FECDCA] hover:bg-[#FEE4E2] text-xs gap-1.5 shrink-0"
          >
            <CalendarClock className="w-3.5 h-3.5" />
            <span>{showForm ? 'Hide Rebooking Form' : 'Request New Date or Venue'}</span>
          </Button>
        )}
      </div>

      {newBookingRef && (
        <div className="p-3 rounded bg-white border border-[#CDE3D5] text-[#1A3B2B] flex items-center gap-2 font-medium">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>
            Replacement booking request{' '}
            <strong className="font-mono">{newBookingRef}</strong> has been submitted for staff review.
          </span>
        </div>
      )}

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="p-3.5 rounded-md bg-white border border-[#E5DFD5] space-y-3"
        >
          {error && <Alert variant="error">{error}</Alert>}

          <div>
            <label className="block text-[11px] font-semibold text-[#47433E] mb-1">
              Select New Date at Same Hall or Another Available Venue
            </label>
            <select
              value={targetHallId}
              onChange={(e) => setTargetHallId(e.target.value)}
              className="w-full h-9 px-2.5 rounded border border-[#D8CBB8] bg-[#FBF9F5] text-xs"
            >
              {venueOptions.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.id === booking.hallId
                    ? `${h.name} (Same Hall — Pick New Date)`
                    : `${h.name} — ${h.neighborhood} (Cap. ${h.capacity}, ₹${h.hourlyRate}/hr)`}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label className="block text-[11px] font-semibold text-[#47433E] mb-1">
                New Date
              </label>
              <input
                type="date"
                min={getAppTodayDateString()}
                value={requestedDate}
                onChange={(e) => setRequestedDate(e.target.value)}
                required
                className="w-full h-9 px-2.5 rounded border border-[#D8CBB8] bg-[#FBF9F5] text-xs"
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
                required
                className="w-full h-9 px-2.5 rounded border border-[#D8CBB8] bg-[#FBF9F5] text-xs"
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
                required
                className="w-full h-9 px-2.5 rounded border border-[#D8CBB8] bg-[#FBF9F5] text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {!defaultEmail && (
              <div>
                <label className="block text-[11px] font-semibold text-[#47433E] mb-1">
                  Booking Requester Email
                </label>
                <input
                  type="email"
                  value={requesterEmail}
                  onChange={(e) => setRequesterEmail(e.target.value)}
                  required
                  placeholder="email@example.com"
                  className="w-full h-9 px-2.5 rounded border border-[#D8CBB8] bg-[#FBF9F5] text-xs"
                />
              </div>
            )}
            <div className={!defaultEmail ? '' : 'sm:col-span-2'}>
              <label className="block text-[11px] font-semibold text-[#47433E] mb-1">
                Notes (Optional)
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Any preferences for the replacement booking..."
                className="w-full h-9 px-2.5 rounded border border-[#D8CBB8] bg-[#FBF9F5] text-xs"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setShowForm(false)}
              className="text-xs"
            >
              Cancel
            </Button>
            <Button type="submit" size="sm" variant="primary" disabled={submitting} className="text-xs">
              {submitting ? 'Submitting...' : 'Submit Replacement Request'}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
