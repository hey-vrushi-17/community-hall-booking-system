'use client';

import * as React from 'react';
import {
  Calendar,
  Clock,
  ChevronLeft,
  ChevronRight,
  AlertTriangle,
  BellPlus,
  X,
  Building2,
} from 'lucide-react';
import { TimeSlot } from '@/types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Alert } from '@/components/ui/alert';
import { APP_TIMEZONE } from '@/lib/config/site-config';
import { getAppTodayDateString, getTimezoneLabel } from '@/lib/utils/timezone';
import { useSupabaseUser } from '@/lib/supabase/use-user';
import Link from 'next/link';

export interface AvailabilityHallOption {
  id: string;
  name: string;
  slug?: string;
  location?: string;
  capacity?: number;
}

export interface AvailabilityCheckerProps {
  hallId: string;
  hallName: string;
  halls?: AvailabilityHallOption[];
  initialDate?: string;
  onSelectSlot?: (date: string, startTime: string, endTime: string, hallId?: string) => void;
}

type CalendarViewMode = 'month' | 'week' | 'day';

interface MonthDaySummary {
  date: string;
  status: 'OPEN' | 'PARTIAL' | 'UNAVAILABLE';
  availableHours: number;
  bookedHours: number;
  maintenanceHours: number;
  totalHours: number;
}

interface WeekDaySummary extends MonthDaySummary {
  slots: TimeSlot[];
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

function addDaysToIso(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

function getAppCurrentTimeHHMM(): string {
  try {
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: APP_TIMEZONE,
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(new Date());
  } catch {
    return '00:00';
  }
}

export function AvailabilityChecker({
  hallId,
  hallName,
  halls,
  initialDate,
  onSelectSlot,
}: AvailabilityCheckerProps) {
  const todayStr = React.useMemo(() => getAppTodayDateString(), []);
  const currentMonthStr = todayStr.slice(0, 7);
  const safeInitialDate =
    initialDate && initialDate >= todayStr ? initialDate : todayStr;

  const [selectedHallOverride, setSelectedHallOverride] = React.useState<string | null>(null);
  const activeHallId = selectedHallOverride ?? hallId;
  const [viewMode, setViewMode] = React.useState<CalendarViewMode>('month');
  const [selectedDate, setSelectedDate] = React.useState<string>(safeInitialDate);
  const [viewMonth, setViewMonth] = React.useState<string>(safeInitialDate.slice(0, 7));

  const [monthDays, setMonthDays] = React.useState<Record<string, MonthDaySummary>>({});
  const [isMonthLoading, setIsMonthLoading] = React.useState<boolean>(true);
  const [weekDays, setWeekDays] = React.useState<Record<string, WeekDaySummary>>({});
  const [isWeekLoading, setIsWeekLoading] = React.useState<boolean>(false);
  const [slots, setSlots] = React.useState<TimeSlot[]>([]);
  const [isLoading, setIsLoading] = React.useState<boolean>(true);
  const [error, setError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [reloadTick, setReloadTick] = React.useState(0);

  const { user, isLoading: isAuthLoading, isConfigured: isSupabaseReady } = useSupabaseUser();
  const [waitlistSlot, setWaitlistSlot] = React.useState<{ startTime: string; endTime: string } | null>(null);
  const [waitlistName, setWaitlistName] = React.useState('');
  const [waitlistEmail, setWaitlistEmail] = React.useState('');
  const [waitlistPhone, setWaitlistPhone] = React.useState('');
  const [waitlistAttendees, setWaitlistAttendees] = React.useState('50');
  const [waitlistSubmitting, setWaitlistSubmitting] = React.useState(false);
  const [waitlistError, setWaitlistError] = React.useState<string | null>(null);
  const [waitlistSuccess, setWaitlistSuccess] = React.useState<string | null>(null);

  const activeHall = React.useMemo(() => {
    const found = halls?.find((h) => h.id === activeHallId);
    return found || { id: activeHallId, name: hallName };
  }, [halls, activeHallId, hallName]);

  const handleSelectDateSafe = (nextDate: string) => {
    if (!nextDate) return;
    const clamped = nextDate < todayStr ? todayStr : nextDate;
    setSelectedDate(clamped);
    if (clamped.slice(0, 7) !== viewMonth) {
      setViewMonth(clamped.slice(0, 7));
    }
    setWaitlistSlot(null);
  };

  const effectiveWaitlistName = waitlistName.trim() || user?.profile.fullName || '';
  const effectiveWaitlistEmail = user?.email || waitlistEmail.trim();
  const effectiveWaitlistPhone = waitlistPhone.trim() || user?.profile.phone || '';

  const handleJoinWaitlist = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!waitlistSlot) return;
    setWaitlistError(null);
    setWaitlistSuccess(null);

    if (!effectiveWaitlistName || !effectiveWaitlistEmail) {
      setWaitlistError('Please enter your name and email address to join the waitlist.');
      return;
    }

    const parsedAttendees = Number(waitlistAttendees);
    if (!Number.isInteger(parsedAttendees) || parsedAttendees < 1) {
      setWaitlistError('Please enter a valid positive expected attendance.');
      return;
    }

    setWaitlistSubmitting(true);
    try {
      const res = await fetch('/api/waitlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          hallId: activeHallId,
          bookingDate: selectedDate,
          startTime: waitlistSlot.startTime,
          endTime: waitlistSlot.endTime,
          expectedAttendees: parsedAttendees,
          requesterName: effectiveWaitlistName,
          requesterEmail: effectiveWaitlistEmail,
          requesterPhone: effectiveWaitlistPhone,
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

  // Load month summary from Supabase
  React.useEffect(() => {
    let active = true;
    async function loadMonth() {
      setIsMonthLoading(true);
      try {
        const res = await fetch(
          `/api/availability?hallId=${encodeURIComponent(activeHallId)}&month=${encodeURIComponent(viewMonth)}`,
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
  }, [activeHallId, viewMonth, reloadTick]);

  // Load week schedule when in Week view
  const weekStartDate = React.useMemo(() => {
    const [y, m, d] = selectedDate.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    const dayOfWeek = dt.getUTCDay();
    const sunday = addDaysToIso(selectedDate, -dayOfWeek);
    return sunday < todayStr ? todayStr : sunday;
  }, [selectedDate, todayStr]);

  React.useEffect(() => {
    if (viewMode !== 'week') return;
    let active = true;
    async function loadWeek() {
      setIsWeekLoading(true);
      setError(null);
      try {
        const res = await fetch(
          `/api/availability?hallId=${encodeURIComponent(activeHallId)}&weekStart=${encodeURIComponent(weekStartDate)}`,
          { cache: 'no-store' }
        );
        const data = await res.json();
        if (!active) return;
        if (!res.ok) {
          setError(data.details || data.error || 'Real availability data is currently unavailable.');
        } else if (data.days) {
          setWeekDays(data.days);
        }
      } catch {
        if (!active) return;
        setError('Unable to reach the availability service. Schedule availability cannot be confirmed.');
      } finally {
        if (active) setIsWeekLoading(false);
      }
    }
    loadWeek();
    return () => {
      active = false;
    };
  }, [activeHallId, weekStartDate, viewMode, reloadTick]);

  // Load day schedule for selectedDate
  React.useEffect(() => {
    if (!selectedDate) return;
    let active = true;

    async function load() {
      setIsLoading(true);
      setError(null);
      try {
        const res = await fetch(
          `/api/availability?hallId=${encodeURIComponent(activeHallId)}&date=${encodeURIComponent(selectedDate)}`,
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
  }, [activeHallId, selectedDate, reloadTick]);

  const handleMonthStep = (delta: number) => {
    const [y, m] = viewMonth.split('-').map(Number);
    const d = new Date(Date.UTC(y, m - 1 + delta, 1));
    const nextYm = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
    if (nextYm < currentMonthStr) return;
    setViewMonth(nextYm);
  };

  const handleDateStep = (days: number) => {
    const next = addDaysToIso(selectedDate, days);
    handleSelectDateSafe(next);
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

  const currentTimeHHMM = React.useMemo(() => getAppCurrentTimeHHMM(), []);
  const isSlotInPast = React.useCallback(
    (dateStr: string, startTime: string) => {
      if (dateStr < todayStr) return true;
      if (dateStr === todayStr) return startTime <= currentTimeHHMM;
      return false;
    },
    [currentTimeHHMM, todayStr]
  );

  const availableCount = slots.filter(
    (s) => s.isAvailable && !isSlotInPast(selectedDate, s.startTime)
  ).length;
  const bookedCount = slots.filter((s) => s.conflictReason === 'APPROVED_BOOKING').length;
  const bufferCount = slots.filter((s) => s.conflictReason === 'BUFFER_PERIOD').length;
  const maintCount = slots.filter((s) => s.conflictReason === 'MAINTENANCE_WINDOW').length;
  const tzLabel = getTimezoneLabel();
  const canStepPrevDay = selectedDate > todayStr;
  const canStepPrevWeek = weekStartDate > todayStr;
  const canStepPrevMonth = viewMonth > currentMonthStr;

  return (
    <div className="civic-card p-5 sm:p-6 bg-white border border-[#E5DFD5] space-y-5">
      {/* Header + Hall Dropdown + View Mode Tabs */}
      <div className="flex flex-col gap-4 pb-5 border-b border-[#E5DFD5]">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-bold text-[#1C1917] flex items-center gap-2">
              <Calendar className="w-5 h-5 text-[#1A3B2B] shrink-0" aria-hidden="true" />
              <span>Availability Schedule — {activeHall.name}</span>
            </h3>
            <p className="text-xs text-[#615B52] mt-0.5">
              Times shown in <strong>{tzLabel}</strong>. Blocked strictly by approved bookings and scheduled maintenance.
            </p>
          </div>

          {/* Month / Week / Day View Switcher */}
          <div
            role="tablist"
            aria-label="Calendar view mode"
            className="inline-flex rounded-lg border border-[#D8CBB8] bg-[#FBF9F5] p-1 self-start lg:self-auto"
          >
            {(['month', 'week', 'day'] as const).map((mode) => {
              const active = viewMode === mode;
              const label = mode === 'month' ? 'Month' : mode === 'week' ? 'Week' : 'Day';
              return (
                <button
                  key={mode}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setViewMode(mode)}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer motion-safe:transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A3B2B] ${
                    active
                      ? 'bg-[#1A3B2B] text-white shadow-2xs'
                      : 'text-[#4D4841] hover:text-[#1C1917] hover:bg-white'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Hall Selector + Date Controls */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          {halls && halls.length > 0 && (
            <div className="flex items-center gap-2 flex-1 max-w-md">
              <label
                htmlFor="availability-hall-select"
                className="text-xs font-semibold text-[#1C1917] inline-flex items-center gap-1 shrink-0"
              >
                <Building2 className="w-3.5 h-3.5 text-[#1A3B2B]" aria-hidden="true" />
                <span>Hall:</span>
              </label>
              <select
                id="availability-hall-select"
                value={activeHallId}
                onChange={(e) => {
                  setSelectedHallOverride(e.target.value);
                  setWaitlistSlot(null);
                }}
                className="w-full min-w-0 text-xs font-medium px-2.5 py-1.5 rounded-md border border-[#CDC5B7] bg-[#FBF9F5] text-[#1C1917] focus:outline-none focus:ring-2 focus:ring-[#1A3B2B]/25 focus:border-[#1A3B2B]"
              >
                {halls.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.name}
                    {h.location ? ` — ${h.location}` : ''}
                    {h.capacity ? ` (${h.capacity} cap)` : ''}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-1.5">
            <label htmlFor="schedule-date" className="text-xs font-semibold text-[#1C1917] shrink-0 mr-1">
              Date:
            </label>
            <button
              type="button"
              disabled={!canStepPrevDay}
              onClick={() => handleDateStep(-1)}
              aria-label="Previous Day"
              title="Previous Day"
              className="p-1.5 rounded border border-[#E5DFD5] bg-[#FBF9F5] text-[#615B52] hover:text-[#1A3B2B] hover:bg-[#EBF3EE] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <input
              id="schedule-date"
              type="date"
              min={todayStr}
              value={selectedDate}
              onChange={(e) => handleSelectDateSafe(e.target.value)}
              className="text-xs font-medium px-2.5 py-1.5 rounded-md border border-[#E5DFD5] bg-[#FBF9F5] text-[#1C1917] focus:ring-1 focus:ring-[#1A3B2B] focus:border-[#1A3B2B]"
            />
            <button
              type="button"
              onClick={() => handleDateStep(1)}
              aria-label="Next Day"
              title="Next Day"
              className="p-1.5 rounded border border-[#E5DFD5] bg-[#FBF9F5] text-[#615B52] hover:text-[#1A3B2B] hover:bg-[#EBF3EE] transition-colors"
            >
              <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => handleSelectDateSafe(todayStr)}
              className="text-xs h-7 px-2"
            >
              Today
            </Button>
          </div>
        </div>
      </div>

      <Alert variant="info" className="py-2.5 text-xs">
        <strong>Privacy &amp; Availability Notice:</strong>{' '}
        {notice ||
          'Only approved bookings and active maintenance windows block slots. Private event and booker details are hidden on public calendars.'}
      </Alert>

      {/* VIEW 1: MONTH VIEW */}
      {viewMode === 'month' && (
        <div className="rounded-xl border border-[#E5DFD5] bg-[#FBF9F5] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={!canStepPrevMonth}
                onClick={() => handleMonthStep(-1)}
                aria-label="Previous Month"
                className="p-1.5 rounded border border-[#E5DFD5] bg-white text-[#615B52] hover:text-[#1A3B2B] hover:bg-[#EBF3EE] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronLeft className="w-4 h-4" aria-hidden="true" />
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
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </button>
              {isMonthLoading && (
                <span className="text-[11px] text-[#615B52] ml-1">Syncing Supabase…</span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#4D4841]">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#1A3B2B]" aria-hidden="true" />
                Available
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#C85A32]" aria-hidden="true" />
                Partial / Maintenance
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#B42318]" aria-hidden="true" />
                Booked / Full
              </span>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-[#615B52] pt-1">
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

              const statusLabel = isPast
                ? 'Past date, unavailable'
                : info
                ? `${info.availableHours} of ${info.totalHours} hours available, ${info.bookedHours} booked, ${info.maintenanceHours} maintenance`
                : 'Available';

              const statusClasses = isPast
                ? 'bg-[#F3EFE8]/60 text-[#8A8275] border-transparent cursor-not-allowed'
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
                  aria-label={`${cell.dateStr}: ${statusLabel}`}
                  aria-pressed={isSelected}
                  onClick={() => handleSelectDateSafe(cell.dateStr!)}
                  title={`${cell.dateStr} — ${statusLabel}`}
                  className={`h-10 sm:h-11 rounded-lg border text-xs font-semibold flex flex-col items-center justify-center motion-safe:transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A3B2B] ${statusClasses} ${
                    isSelected ? 'ring-2 ring-[#1A3B2B] ring-offset-1 border-[#1A3B2B]' : ''
                  }`}
                >
                  <span>{cell.day}</span>
                  {!isPast && (
                    <span
                      aria-hidden="true"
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
      )}

      {/* VIEW 2: WEEK VIEW */}
      {viewMode === 'week' && (
        <div className="rounded-xl border border-[#E5DFD5] bg-[#FBF9F5] p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={!canStepPrevWeek}
                onClick={() => handleDateStep(-7)}
                aria-label="Previous Week"
                className="p-1.5 rounded border border-[#E5DFD5] bg-white text-[#615B52] hover:text-[#1A3B2B] hover:bg-[#EBF3EE] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              </button>
              <span className="text-sm font-bold text-[#1C1917]">
                Week of {weekStartDate}
              </span>
              <button
                type="button"
                onClick={() => handleDateStep(7)}
                aria-label="Next Week"
                className="p-1.5 rounded border border-[#E5DFD5] bg-white text-[#615B52] hover:text-[#1A3B2B] hover:bg-[#EBF3EE] transition-colors"
              >
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </button>
              {isWeekLoading && (
                <span className="text-[11px] text-[#615B52] ml-1">Loading week…</span>
              )}
            </div>
            <span className="text-[11px] text-[#615B52]">
              Click an open time slot to start a booking request, or select a day to inspect all hours.
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-2.5">
            {Array.from({ length: 7 }).map((_, idx) => {
              const dateStr = addDaysToIso(weekStartDate, idx);
              const dayInfo = weekDays[dateStr];
              const isPastDay = dateStr < todayStr;
              const isSelected = dateStr === selectedDate;
              const weekdayLabel = new Date(`${dateStr}T00:00:00Z`).toLocaleDateString('en-US', {
                weekday: 'short',
                month: 'short',
                day: 'numeric',
                timeZone: 'UTC',
              });

              const openSlots = (dayInfo?.slots || []).filter(
                (s) => s.isAvailable && !isSlotInPast(dateStr, s.startTime)
              );

              return (
                <div
                  key={dateStr}
                  className={`rounded-lg border p-2.5 flex flex-col justify-between gap-2 ${
                    isSelected
                      ? 'border-[#1A3B2B] bg-white ring-2 ring-[#1A3B2B]/20'
                      : 'border-[#E5DFD5] bg-white'
                  }`}
                >
                  <button
                    type="button"
                    disabled={isPastDay}
                    onClick={() => handleSelectDateSafe(dateStr)}
                    className="text-left space-y-1 cursor-pointer disabled:cursor-not-allowed"
                  >
                    <div className="text-xs font-bold text-[#1C1917]">{weekdayLabel}</div>
                    {dayInfo && (
                      <div className="text-[11px] text-[#4D4841]">
                        {openSlots.length} open · {dayInfo.bookedHours} booked ·{' '}
                        {dayInfo.maintenanceHours} maint
                      </div>
                    )}
                  </button>

                  {openSlots.length > 0 ? (
                    <div className="flex flex-wrap gap-1 pt-1">
                      {openSlots.slice(0, 6).map((s) => (
                        <button
                          key={`${dateStr}-${s.startTime}`}
                          type="button"
                          disabled={!onSelectSlot}
                          onClick={() =>
                            onSelectSlot?.(dateStr, s.startTime, s.endTime, activeHallId)
                          }
                          className="px-1.5 py-0.5 rounded bg-[#EBF3EE] text-[#1A3B2B] hover:bg-[#1A3B2B] hover:text-white text-[10px] font-semibold cursor-pointer motion-safe:transition-colors"
                          aria-label={`Select ${dateStr} from ${s.startTime} to ${s.endTime}`}
                        >
                          {s.startTime}
                        </button>
                      ))}
                      {openSlots.length > 6 && (
                        <button
                          type="button"
                          onClick={() => {
                            handleSelectDateSafe(dateStr);
                            setViewMode('day');
                          }}
                          className="px-1.5 py-0.5 rounded bg-[#F3EFE8] text-[#4D4841] text-[10px] font-semibold hover:text-[#1A3B2B] cursor-pointer"
                        >
                          +{openSlots.length - 6} more
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="text-[11px] text-[#8A8275] pt-1">
                      {isWeekLoading ? 'Loading…' : 'No open slots'}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* DAY SCHEDULE SUMMARY & HOURLY SLOTS (Shown in Month, Week, and Day views for selectedDate) */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-sm font-bold text-[#1C1917]">
            Hourly Schedule for {selectedDate}
          </h4>
          {viewMode !== 'day' && (
            <button
              type="button"
              onClick={() => setViewMode('day')}
              className="text-xs font-semibold text-[#1A3B2B] hover:underline cursor-pointer"
            >
              Focus Day View →
            </button>
          )}
        </div>

        {!isLoading && !error && slots.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 py-3 bg-[#FBF9F5] p-3 rounded-md border border-[#E5DFD5] text-center text-xs">
            <div>
              <span className="block text-[11px] text-[#615B52] uppercase font-semibold">Available</span>
              <span className="text-base font-bold text-[#1A3B2B]">{availableCount} hrs</span>
            </div>
            <div>
              <span className="block text-[11px] text-[#615B52] uppercase font-semibold">Booked</span>
              <span className="text-base font-bold text-[#B42318]">{bookedCount} hrs</span>
            </div>
            <div>
              <span className="block text-[11px] text-[#615B52] uppercase font-semibold">Buffer</span>
              <span className="text-base font-bold text-[#92400E]">{bufferCount} hrs</span>
            </div>
            <div>
              <span className="block text-[11px] text-[#615B52] uppercase font-semibold">Maintenance</span>
              <span className="text-base font-bold text-[#C85A32]">{maintCount} hrs</span>
            </div>
          </div>
        )}

        {isLoading ? (
          <div className="py-10 text-center text-xs text-[#615B52] flex flex-col items-center justify-center gap-2">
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
              const isBuffer = slot.conflictReason === 'BUFFER_PERIOD';
              const isMaintenance = slot.conflictReason === 'MAINTENANCE_WINDOW';
              const isPastSlot = isSlotInPast(selectedDate, slot.startTime);
              const isOpenAndSelectable = slot.isAvailable && !isPastSlot;

              return (
                <div
                  key={index}
                  className={`p-3 rounded-md border text-xs flex flex-col justify-between transition-colors ${
                    isApproved
                      ? 'bg-[#FEF3F2] border-[#FECDCA] text-[#912018]'
                      : isBuffer
                      ? 'bg-[#FEF9EC] border-[#FDE68A] text-[#92400E]'
                      : isMaintenance
                      ? 'bg-[#FAEEE8] border-[#F1CEBF] text-[#A63F1B]'
                      : isPastSlot
                      ? 'bg-[#F3EFE8]/70 border-[#E5DFD5] text-[#615B52]'
                      : 'bg-white border-[#E5DFD5] text-[#1C1917] hover:border-[#1A3B2B]/50'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-bold flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 opacity-70" aria-hidden="true" />
                      {slot.startTime} – {slot.endTime}
                    </span>
                    {isApproved ? (
                      <Badge variant="danger" className="text-[10px] py-0 px-1.5">
                        Booked
                      </Badge>
                    ) : isBuffer ? (
                      <Badge
                        variant="warning"
                        className="text-[10px] py-0 px-1.5 bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]"
                      >
                        Buffer
                      </Badge>
                    ) : isMaintenance ? (
                      <Badge
                        variant="warning"
                        className="text-[10px] py-0 px-1.5 bg-[#FAEEE8] text-[#C85A32] border-[#F1CEBF]"
                      >
                        Maintenance
                      </Badge>
                    ) : isPastSlot ? (
                      <Badge variant="neutral" className="text-[10px] py-0 px-1.5">
                        Past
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

                  {isOpenAndSelectable && onSelectSlot && (
                    <button
                      type="button"
                      onClick={() =>
                        onSelectSlot(selectedDate, slot.startTime, slot.endTime, activeHallId)
                      }
                      className="mt-2 text-[11px] font-semibold text-[#1A3B2B] hover:text-[#132B20] text-left underline decoration-dotted cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A3B2B]"
                    >
                      Use this time in request →
                    </button>
                  )}
                  {!slot.isAvailable && !isPastSlot && (
                    <button
                      type="button"
                      onClick={() => {
                        setWaitlistSlot({ startTime: slot.startTime, endTime: slot.endTime });
                        setWaitlistError(null);
                        setWaitlistSuccess(null);
                      }}
                      className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-[#7A2E14] hover:text-[#5B200B] text-left underline decoration-dotted cursor-pointer"
                    >
                      <BellPlus className="w-3 h-3" aria-hidden="true" />
                      Join Waitlist →
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {waitlistSlot && (
        <div className="mt-5 p-4 rounded-lg border border-[#D8CBB8] bg-[#FBF9F5] space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h4 className="text-sm font-bold text-[#1C1917] flex items-center gap-1.5">
                <BellPlus className="w-4 h-4 text-[#C85A32]" aria-hidden="true" />
                Join Waitlist for {activeHall.name}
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
              <X className="w-4 h-4" aria-hidden="true" />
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

          {!waitlistSuccess && isSupabaseReady && !isAuthLoading && !user && (
            <div className="p-3.5 rounded-md bg-white border border-[#E5DFD5] text-xs text-[#615B52] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <span>
                Please sign in or register before joining the waitlist so we can link the request to your <strong>My Requests</strong> dashboard.
              </span>
              <Link
                href={`/login?next=${encodeURIComponent(
                  activeHall.slug ? `/halls/${activeHall.slug}` : '/halls'
                )}`}
                className="shrink-0"
              >
                <Button type="button" size="sm" variant="primary" className="text-xs">
                  Sign In / Register
                </Button>
              </Link>
            </div>
          )}

          {!waitlistSuccess && (!isSupabaseReady || Boolean(user)) && (
            <form onSubmit={handleJoinWaitlist} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 items-end">
              <div>
                <label className="block text-[11px] font-semibold text-[#47433E] mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={waitlistName || user?.profile.fullName || ''}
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
                  readOnly={Boolean(user?.email)}
                  value={user?.email || waitlistEmail}
                  onChange={(e) => setWaitlistEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full h-9 px-2.5 rounded border border-[#D8CBB8] bg-white text-xs text-[#1C1917] read-only:bg-[#F3EFE8]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#47433E] mb-1">
                  Expected Attendance *
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  max={activeHall.capacity || 2000}
                  value={waitlistAttendees}
                  onChange={(e) => setWaitlistAttendees(e.target.value)}
                  placeholder="50"
                  className="w-full h-9 px-2.5 rounded border border-[#D8CBB8] bg-white text-xs text-[#1C1917]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#47433E] mb-1">
                  Phone (Optional)
                </label>
                <input
                  type="tel"
                  value={waitlistPhone || user?.profile.phone || ''}
                  onChange={(e) => setWaitlistPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="w-full h-9 px-2.5 rounded border border-[#D8CBB8] bg-white text-xs text-[#1C1917]"
                />
              </div>
              <div className="sm:col-span-2 lg:col-span-4 flex items-center justify-end gap-2 pt-1">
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
