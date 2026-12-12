'use client';

import * as React from 'react';
import { Calendar, Clock, ChevronLeft, ChevronRight, AlertTriangle, BellPlus, X } from 'lucide-react';
import { TimeSlot } from '@/types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Alert } from '@/components/ui/alert';
import { getAppTodayDateString, getTimezoneLabel } from '@/lib/utils/timezone';

export interface AvailabilityCheckerProps {
  hallId: string;
  hallName: string;
  initialDate?: string;
  onSelectSlot?: (date: string, startTime: string, endTime: string) => void;
}

interface MonthDaySummary {
  date: string;
  status: 'OPEN' | 'PARTIAL' | 'UNAVAILABLE';
  availableHours: number;
  bookedHours: number;
  maintenanceHours: number;
  totalHours: number;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

export function AvailabilityChecker({
  hallId,
  hallName,
  initialDate,
  onSelectSlot,
}: AvailabilityCheckerProps) {
  const todayStr = React.useMemo(() => getAppTodayDateString(), []);
  const [selectedDate, setSelectedDate] = React.useState<string>(
    () => initialDate || todayStr
  );
  const [viewMonth, setViewMonth] = React.useState<string>(() =>
    (initialDate || todayStr).slice(0, 7)
  );
  const [monthDays, setMonthDays] = React.useState<Record<string, MonthDaySummary>>({});
  const [isMonthLoading, setIsMonthLoading] = React.useState<boolean>(true);
  const [slots, setSlots] = React.useState<TimeSlot[]>([]);
  const [isLoading, setIsLoading] = React.useState<boolean>(true);
  const [error, setError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [reloadTick, setReloadTick] = React.useState(0);
  const [waitlistSlot, setWaitlistSlot] = React.useState<{ startTime: string; endTime: string } | null>(null);
  const [waitlistName, setWaitlistName] = React.useState('');
  const [waitlistEmail, setWaitlistEmail] = React.useState('');
  const [waitlistPhone, setWaitlistPhone] = React.useState('');
  const [waitlistSubmitting, setWaitlistSubmitting] = React.useState(false);
  const [waitlistError, setWaitlistError] = React.useState<string | null>(null);
  const [waitlistSuccess, setWaitlistSuccess] = React.useState<string | null>(null);

  const handleJoinWaitlist = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!waitlistSlot) return;
    setWaitlistError(null);
    setWaitlistSuccess(null);

    if (!waitlistName.trim() || !waitlistEmail.trim()) {
      setWaitlistError('Please enter your name and email address to join the waitlist.');
      return;
    }

    setWaitlistSubmitting(true);
    try {
      const res = await fetch('/api/waitlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          hallId,
          bookingDate: selectedDate,
          startTime: waitlistSlot.startTime,
          endTime: waitlistSlot.endTime,
          requesterName: waitlistName.trim(),
          requesterEmail: waitlistEmail.trim(),
          requesterPhone: waitlistPhone.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setWaitlistError(data?.error || 'Could not join waitlist.');
      } else {
        setWaitlistSuccess(data?.message || 'Added to the waitlist for this slot.');
      }
    } catch {
      setWaitlistError('Network error while joining the waitlist.');
    } finally {
      setWaitlistSubmitting(false);
    }
  };

  React.useEffect(() => {
    if (selectedDate && selectedDate.slice(0, 7) !== viewMonth) {
      setViewMonth(selectedDate.slice(0, 7));
    }
  }, [selectedDate, viewMonth]);

  React.useEffect(() => {
    let active = true;
    async function loadMonth() {
      setIsMonthLoading(true);
      try {
        const res = await fetch(
          `/api/availability?hallId=${encodeURIComponent(hallId)}&month=${encodeURIComponent(viewMonth)}`,
          { cache: 'no-store' }
        );
        const data = await res.json();
        if (!active) return;
        if (res.ok && data.days) {
          setMonthDays(data.days);
        }
      } catch {
        // Keep existing calendar grid if network hiccups
      } finally {
        if (active) setIsMonthLoading(false);
      }
    }
    loadMonth();
    return () => {
      active = false;
    };
  }, [hallId, viewMonth, reloadTick]);

  React.useEffect(() => {
    if (!selectedDate) return;
    let active = true;

    async function load() {
      setIsLoading(true);
      setError(null);
      try {
        const res = await fetch(
          `/api/availability?hallId=${encodeURIComponent(hallId)}&date=${encodeURIComponent(selectedDate)}`,
          { cache: 'no-store' }
        );
        const data = await res.json();
        if (!active) return;
        if (!res.ok) {
          setSlots([]);
          setError(data.details || data.error || 'Real availability data is currently unavailable.');
        } else {
          setSlots(data.schedule || []);
          setNotice(data.notice || null);
        }
      } catch {
        if (!active) return;
        setSlots([]);
        setError('Unable to reach the availability service. Schedule availability cannot be confirmed.');
      } finally {
        if (active) setIsLoading(false);
      }
    }

    load();
    return () => {
      active = false;
    };
  }, [hallId, selectedDate, reloadTick]);

  const handleMonthStep = (delta: number) => {
    const [y, m] = viewMonth.split('-').map(Number);
    const d = new Date(Date.UTC(y, m - 1 + delta, 1));
    const nextYm = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
    setViewMonth(nextYm);
  };

  const calendarCells = React.useMemo(() => {
    const [y, m] = viewMonth.split('-').map(Number);
    const firstWeekday = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
    const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const cells: Array<{ day: number | null; dateStr: string | null }> = [];
    for (let i = 0; i < firstWeekday; i++) {
      cells.push({ day: null, dateStr: null });
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const dateStr = `${viewMonth}-${String(day).padStart(2, '0')}`;
      cells.push({ day, dateStr });
    }
    return cells;
  }, [viewMonth]);

  const viewMonthLabel = React.useMemo(() => {
    const [y, m] = viewMonth.split('-').map(Number);
    return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString('en-US', {
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    });
  }, [viewMonth]);

  const handleDateStep = (days: number) => {
    try {
      const parts = selectedDate.split('-');
      const d = new Date(Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2])));
      d.setUTCDate(d.getUTCDate() + days);
      const yyyy = d.getUTCFullYear();
      const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
      const dd = String(d.getUTCDate()).padStart(2, '0');
      setSelectedDate(`${yyyy}-${mm}-${dd}`);
    } catch {
      // ignore invalid date
    }
  };

  const availableCount = slots.filter((s) => s.isAvailable).length;
  const bookedCount = slots.filter((s) => s.conflictReason === 'APPROVED_BOOKING').length;
  const maintCount = slots.filter((s) => s.conflictReason === 'MAINTENANCE_WINDOW').length;
  const tzLabel = getTimezoneLabel();

  return (
    <div className="civic-card p-6 bg-white border border-[#E5DFD5]">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#E5DFD5]">
        <div>
          <h3 className="text-base font-bold text-[#1C1917] flex items-center gap-2">
            <Calendar className="w-5 h-5 text-[#1A3B2B]" />
            Availability Schedule — {hallName}
          </h3>
          <p className="text-xs text-[#615B52] mt-0.5">
            Times shown in <strong>{tzLabel}</strong>. Availability is blocked strictly by approved bookings and active maintenance.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <label htmlFor="schedule-date" className="text-xs font-semibold text-[#1C1917] shrink-0 mr-1">
            Date:
          </label>
          <button
            type="button"
            onClick={() => handleDateStep(-1)}
            aria-label="Previous Day"
            title="Previous Day"
            className="p-1.5 rounded border border-[#E5DFD5] bg-[#FBF9F5] text-[#615B52] hover:text-[#1A3B2B] hover:bg-[#EBF3EE] transition-colors"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <input
            id="schedule-date"
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="text-xs font-medium px-2.5 py-1.5 rounded-md border border-[#E5DFD5] bg-[#FBF9F5] text-[#1C1917] focus:ring-1 focus:ring-[#1A3B2B] focus:border-[#1A3B2B]"
          />
          <button
            type="button"
            onClick={() => handleDateStep(1)}
            aria-label="Next Day"
            title="Next Day"
            className="p-1.5 rounded border border-[#E5DFD5] bg-[#FBF9F5] text-[#615B52] hover:text-[#1A3B2B] hover:bg-[#EBF3EE] transition-colors"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setSelectedDate(getAppTodayDateString())}
            className="text-xs h-7 px-2"
          >
            Today
          </Button>
        </div>
      </div>

      <div className="py-3.5">
        <Alert variant="info" className="py-2.5 text-xs">
          <strong>Civic Transparency Notice:</strong>{' '}
          {notice ||
            'A submitted request is not an approved booking. Only confirmed administrative approvals and scheduled maintenance windows block availability.'}
        </Alert>
      </div>

      {/* Live Monthly Availability Calendar */}
      <div className="mb-6 rounded-xl border border-[#E5DFD5] bg-[#FBF9F5] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleMonthStep(-1)}
              aria-label="Previous Month"
              className="p-1.5 rounded border border-[#E5DFD5] bg-white text-[#615B52] hover:text-[#1A3B2B] hover:bg-[#EBF3EE] transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-sm font-bold text-[#1C1917] min-w-[140px] text-center">
              {viewMonthLabel}
            </span>
            <button
              type="button"
              onClick={() => handleMonthStep(1)}
              aria-label="Next Month"
              className="p-1.5 rounded border border-[#E5DFD5] bg-white text-[#615B52] hover:text-[#1A3B2B] hover:bg-[#EBF3EE] transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            {isMonthLoading && (
              <span className="text-[11px] text-[#615B52] ml-1">Syncing Supabase…</span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#615B52]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#1A3B2B]" />
              Open
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#C85A32]" />
              Partial / Maintenance
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#B42318]" />
              Unavailable
            </span>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-[#8A8275] pt-1">
          {WEEKDAYS.map((wd) => (
            <div key={wd} className="py-1">
              {wd}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1.5">
          {calendarCells.map((cell, idx) => {
            if (!cell.day || !cell.dateStr) {
              return <div key={`empty-${idx}`} className="h-10 sm:h-11" />;
            }

            const info = monthDays[cell.dateStr];
            const isPast = cell.dateStr < todayStr;
            const isSelected = cell.dateStr === selectedDate;
            const status = info?.status || 'OPEN';

            const statusClasses = isPast
              ? 'bg-[#F3EFE8]/60 text-[#A8A095] border-transparent cursor-not-allowed'
              : status === 'UNAVAILABLE'
              ? 'bg-[#FEF3F2] text-[#912018] border-[#FECDCA] hover:border-[#B42318]'
              : status === 'PARTIAL'
              ? 'bg-[#FAEEE8] text-[#9A3412] border-[#F1CEBF] hover:border-[#C85A32]'
              : 'bg-white text-[#1C1917] border-[#E5DFD5] hover:border-[#1A3B2B] hover:bg-[#EBF3EE]/50';

            return (
              <button
                key={cell.dateStr}
                type="button"
                disabled={isPast}
                onClick={() => setSelectedDate(cell.dateStr!)}
                title={
                  isPast
                    ? 'Past date'
                    : info
                    ? `${cell.dateStr}: ${info.availableHours}/${info.totalHours} hrs open (${info.bookedHours} booked, ${info.maintenanceHours} maintenance)`
                    : cell.dateStr
                }
                className={`h-10 sm:h-11 rounded-lg border text-xs font-semibold flex flex-col items-center justify-center transition-all ${statusClasses} ${
                  isSelected ? 'ring-2 ring-[#1A3B2B] ring-offset-1 border-[#1A3B2B]' : ''
                }`}
              >
                <span>{cell.day}</span>
                {!isPast && (
                  <span
                    className={`w-1.5 h-1.5 rounded-full mt-0.5 ${
                      status === 'UNAVAILABLE'
                        ? 'bg-[#B42318]'
                        : status === 'PARTIAL'
                        ? 'bg-[#C85A32]'
                        : 'bg-[#1A3B2B]'
                    }`}
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {!isLoading && !error && slots.length > 0 && (
        <div className="grid grid-cols-3 gap-3 py-3 mb-4 bg-[#FBF9F5] p-3 rounded-md border border-[#E5DFD5] text-center text-xs">
          <div>
            <span className="block text-[11px] text-[#615B52] uppercase font-semibold">Available</span>
            <span className="text-base font-bold text-[#1A3B2B]">{availableCount} hrs</span>
          </div>
          <div>
            <span className="block text-[11px] text-[#615B52] uppercase font-semibold">Approved Bookings</span>
            <span className="text-base font-bold text-[#B42318]">{bookedCount} hrs</span>
          </div>
          <div>
            <span className="block text-[11px] text-[#615B52] uppercase font-semibold">Maintenance</span>
            <span className="text-base font-bold text-[#C85A32]">{maintCount} hrs</span>
          </div>
        </div>
      )}

      {isLoading ? (
        <div className="py-12 text-center text-xs text-[#615B52] flex flex-col items-center justify-center gap-2">
          <div className="animate-spin rounded-full h-6 w-6 border-2 border-[#1A3B2B] border-t-transparent" />
          <span>Querying facility schedule records...</span>
        </div>
      ) : error ? (
        <div className="p-6 rounded-md bg-[#FEF3F2] border border-[#FECDCA] text-center space-y-2 text-xs text-[#912018]">
          <AlertTriangle className="w-6 h-6 text-[#B42318] mx-auto" />
          <p className="font-semibold">Availability Data Unavailable</p>
          <p className="max-w-md mx-auto">{error}</p>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setReloadTick((t) => t + 1)}
            className="mt-2 text-xs"
          >
            Retry Schedule Check
          </Button>
        </div>
      ) : slots.length === 0 ? (
        <div className="py-8 text-center text-xs text-[#615B52]">
          No operational hours scheduled for the selected date.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
          {slots.map((slot, index) => {
            const isApproved = slot.conflictReason === 'APPROVED_BOOKING';
            const isMaintenance = slot.conflictReason === 'MAINTENANCE_WINDOW';

            return (
              <div
                key={index}
                className={`p-3 rounded-md border text-xs flex flex-col justify-between transition-colors ${
                  isApproved
                    ? 'bg-[#FEF3F2] border-[#FECDCA] text-[#912018]'
                    : isMaintenance
                    ? 'bg-[#FAEEE8] border-[#F1CEBF] text-[#A63F1B]'
                    : 'bg-white border-[#E5DFD5] text-[#1C1917] hover:border-[#1A3B2B]/50'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="font-bold flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 opacity-70" />
                    {slot.startTime} – {slot.endTime}
                  </span>
                  {isApproved ? (
                    <Badge variant="danger" className="text-[10px] py-0 px-1.5">
                      Booked
                    </Badge>
                  ) : isMaintenance ? (
                    <Badge
                      variant="warning"
                      className="text-[10px] py-0 px-1.5 bg-[#FAEEE8] text-[#C85A32] border-[#F1CEBF]"
                    >
                      Maintenance
                    </Badge>
                  ) : (
                    <Badge variant="success" className="text-[10px] py-0 px-1.5">
                      Available
                    </Badge>
                  )}
                </div>

                {slot.conflictDetails && (
                  <p className="text-[11px] leading-snug line-clamp-2 mt-1">
                    {slot.conflictDetails}
                  </p>
                )}

                {slot.isAvailable && onSelectSlot && (
                  <button
                    type="button"
                    onClick={() => onSelectSlot(selectedDate, slot.startTime, slot.endTime)}
                    className="mt-2 text-[11px] font-semibold text-[#1A3B2B] hover:text-[#132B20] text-left underline decoration-dotted"
                  >
                    Use this time in request →
                  </button>
                )}
                {!slot.isAvailable && (
                  <button
                    type="button"
                    onClick={() => {
                      setWaitlistSlot({ startTime: slot.startTime, endTime: slot.endTime });
                      setWaitlistError(null);
                      setWaitlistSuccess(null);
                    }}
                    className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-[#7A2E14] hover:text-[#5B200B] text-left underline decoration-dotted"
                  >
                    <BellPlus className="w-3 h-3" />
                    Join Waitlist →
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {waitlistSlot && (
        <div className="mt-5 p-4 rounded-lg border border-[#D8CBB8] bg-[#FBF9F5] space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h4 className="text-sm font-bold text-[#1C1917] flex items-center gap-1.5">
                <BellPlus className="w-4 h-4 text-[#C85A32]" />
                Join Waitlist for {hallName}
              </h4>
              <p className="text-xs text-[#615B52] mt-0.5">
                Slot: <span className="font-semibold text-[#1C1917]">{selectedDate}</span> ({waitlistSlot.startTime} – {waitlistSlot.endTime}). If this slot opens up, we will email the next person in line with a 4-hour claim window.
              </p>
            </div>
            <button
              type="button"
              aria-label="Close waitlist form"
              onClick={() => setWaitlistSlot(null)}
              className="p-1 rounded hover:bg-[#EFECE6] text-[#615B52]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {waitlistError && (
            <Alert variant="error" title="Waitlist Error">
              {waitlistError}
            </Alert>
          )}
          {waitlistSuccess && (
            <Alert variant="success" title="Waitlist Confirmed">
              {waitlistSuccess}
            </Alert>
          )}

          {!waitlistSuccess && (
            <form onSubmit={handleJoinWaitlist} className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-end">
              <div>
                <label className="block text-[11px] font-semibold text-[#47433E] mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={waitlistName}
                  onChange={(e) => setWaitlistName(e.target.value)}
                  placeholder="Your name"
                  className="w-full h-9 px-2.5 rounded border border-[#D8CBB8] bg-white text-xs text-[#1C1917]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#47433E] mb-1">
                  Email Address *
                </label>
                <input
                  type="email"
                  required
                  value={waitlistEmail}
                  onChange={(e) => setWaitlistEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full h-9 px-2.5 rounded border border-[#D8CBB8] bg-white text-xs text-[#1C1917]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#47433E] mb-1">
                  Phone (Optional)
                </label>
                <input
                  type="tel"
                  value={waitlistPhone}
                  onChange={(e) => setWaitlistPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="w-full h-9 px-2.5 rounded border border-[#D8CBB8] bg-white text-xs text-[#1C1917]"
                />
              </div>
              <div className="sm:col-span-3 flex items-center justify-end gap-2 pt-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setWaitlistSlot(null)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={waitlistSubmitting}
                  className="bg-[#1A3B2B] hover:bg-[#132B20] text-white"
                >
                  {waitlistSubmitting ? 'Joining Waitlist...' : 'Notify Me If Slot Opens'}
                </Button>
              </div>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
