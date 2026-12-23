'use client';

import * as React from 'react';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Wrench,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Download,
} from 'lucide-react';
import { Booking, DamageReport, Hall, MaintenanceWindow, StaffTask } from '@/types';
import { Button } from '@/components/ui/button';
import {
  formatTimeInAppTz,
  getAppTodayDateString,
  getDatePartInAppTz,
  getTimezoneLabel,
} from '@/lib/utils/timezone';

interface AdminCalendarClientProps {
  bookings: Booking[];
  maintenance: MaintenanceWindow[];
  halls: Hall[];
  damageReports?: DamageReport[];
  inspectionTasks?: StaffTask[];
}

type CalendarStatusFilter = 'ALL' | 'APPROVED' | 'PENDING' | 'MAINTENANCE' | 'INSPECTIONS';
type CalendarViewMode = 'month' | 'week' | 'day';

function shiftDateString(dateStr: string, deltaDays: number): string {
  const d = new Date(`${dateStr}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + deltaDays);
  return d.toISOString().slice(0, 10);
}

function getWeekDateStrings(anchorDateStr: string): string[] {
  const d = new Date(`${anchorDateStr}T12:00:00Z`);
  const sundayOffset = -d.getUTCDay();
  return Array.from({ length: 7 }, (_, i) => shiftDateString(anchorDateStr, sundayOffset + i));
}

interface CalendarInspectionItem {
  id: string;
  title: string;
  hallId?: string | null;
  hallName: string;
  dateStr: string;
  badge: string;
  details: string;
}

function spansCalendarDay(startIso: string, endIso: string, dayStr: string): boolean {
  const startDay = getDatePartInAppTz(startIso);
  const endDay = getDatePartInAppTz(endIso);
  return dayStr >= startDay && dayStr <= endDay;
}

export function AdminCalendarClient({
  bookings,
  maintenance,
  halls,
  damageReports = [],
  inspectionTasks = [],
}: AdminCalendarClientProps) {
  const todayStr = getAppTodayDateString();
  const [todayYear, todayMonth] = todayStr.split('-').map(Number);

  const [currentDate, setCurrentDate] = React.useState<Date>(
    () => new Date(Date.UTC(todayYear, todayMonth - 1, 1))
  );
  const [selectedHallId, setSelectedHallId] = React.useState<string>('ALL');
  const [statusFilter, setStatusFilter] = React.useState<CalendarStatusFilter>('ALL');
  const [viewMode, setViewMode] = React.useState<CalendarViewMode>('month');
  const [selectedDayString, setSelectedDayString] = React.useState<string>(todayStr);
  const tzLabel = getTimezoneLabel();

  const handleDatePickerChange = (dateStr: string) => {
    if (!dateStr) return;
    setSelectedDayString(dateStr);
    const [y, m] = dateStr.split('-').map(Number);
    if (y && m) {
      setCurrentDate(new Date(Date.UTC(y, m - 1, 1)));
    }
  };

  const stepPeriod = (direction: -1 | 1) => {
    if (viewMode === 'month') {
      setCurrentDate(
        new Date(Date.UTC(currentDate.getUTCFullYear(), currentDate.getUTCMonth() + direction, 1))
      );
      return;
    }
    const delta = viewMode === 'week' ? direction * 7 : direction;
    const nextDay = shiftDateString(selectedDayString, delta);
    handleDatePickerChange(nextDay);
  };

  const jumpToToday = () => {
    setCurrentDate(new Date(Date.UTC(todayYear, todayMonth - 1, 1)));
    setSelectedDayString(todayStr);
  };

  const year = currentDate.getUTCFullYear();
  const month = currentDate.getUTCMonth();
  const monthName = currentDate.toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });

  const firstDayOfWeek = new Date(Date.UTC(year, month, 1)).getUTCDay();
  const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const weekDates = getWeekDateStrings(selectedDayString);

  const exportRange =
    viewMode === 'day'
      ? { startDate: selectedDayString, endDate: selectedDayString }
      : viewMode === 'week'
      ? { startDate: weekDates[0], endDate: weekDates[6] }
      : {
          startDate: `${year}-${String(month + 1).padStart(2, '0')}-01`,
          endDate: `${year}-${String(month + 1).padStart(2, '0')}-${String(daysInMonth).padStart(2, '0')}`,
        };

  const buildExportUrl = (format: 'csv' | 'ics') => {
    const params = new URLSearchParams({
      format,
      hallId: selectedHallId,
      status: statusFilter,
      startDate: exportRange.startDate,
      endDate: exportRange.endDate,
    });
    return `/api/admin/schedule/export?${params.toString()}`;
  };

  const periodHeading =
    viewMode === 'month'
      ? monthName
      : viewMode === 'day'
      ? new Date(`${selectedDayString}T12:00:00Z`).toLocaleDateString('en-US', {
          weekday: 'short',
          month: 'long',
          day: 'numeric',
          year: 'numeric',
          timeZone: 'UTC',
        })
      : `${new Date(`${weekDates[0]}T12:00:00Z`).toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
          timeZone: 'UTC',
        })} – ${new Date(`${weekDates[6]}T12:00:00Z`).toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
          timeZone: 'UTC',
        })}`;

  const confirmedBookings = React.useMemo(() => {
    if (statusFilter !== 'ALL' && statusFilter !== 'APPROVED') return [];
    return bookings.filter(
      (b) => b.status === 'APPROVED' && (selectedHallId === 'ALL' || b.hallId === selectedHallId)
    );
  }, [bookings, selectedHallId, statusFilter]);

  const pendingBookings = React.useMemo(() => {
    if (statusFilter !== 'ALL' && statusFilter !== 'PENDING') return [];
    return bookings.filter(
      (b) => b.status === 'PENDING' && (selectedHallId === 'ALL' || b.hallId === selectedHallId)
    );
  }, [bookings, selectedHallId, statusFilter]);

  const activeMaintenance = React.useMemo(() => {
    if (statusFilter !== 'ALL' && statusFilter !== 'MAINTENANCE') return [];
    return maintenance.filter(
      (m) =>
        (m.status === 'SCHEDULED' || m.status === 'IN_PROGRESS') &&
        (selectedHallId === 'ALL' || m.hallId === selectedHallId)
    );
  }, [maintenance, selectedHallId, statusFilter]);

  const inspectionsList = React.useMemo<CalendarInspectionItem[]>(() => {
    if (statusFilter !== 'ALL' && statusFilter !== 'INSPECTIONS') return [];
    const fromReports: CalendarInspectionItem[] = damageReports.map((r) => ({
      id: `rep-${r.id}`,
      title: `${r.bookingReference} (${r.inspectionStage === 'PRE_EVENT' ? 'Pre-Event' : 'Post-Event'} Inspection)`,
      hallId: r.hallId,
      hallName: r.hallName,
      dateStr: getDatePartInAppTz(r.inspectionDate),
      badge: r.status.replace(/_/g, ' '),
      details: r.damageDescription || r.beforeConditionNotes || `Inspector: ${r.inspectorEmail}`,
    }));
    const fromTasks: CalendarInspectionItem[] = inspectionTasks.map((t) => ({
      id: `tsk-${t.id}`,
      title: t.title,
      hallId: t.hallId,
      hallName: t.hallName || 'Facility Inspection',
      dateStr: t.dueDate,
      badge: t.status,
      details: `Owner: ${t.assignedTo}${t.notes ? ` — ${t.notes}` : ''}`,
    }));
    return [...fromReports, ...fromTasks].filter(
      (item) => selectedHallId === 'ALL' || !item.hallId || item.hallId === selectedHallId
    );
  }, [damageReports, inspectionTasks, selectedHallId, statusFilter]);

  const dayBookings = React.useMemo(() => {
    return confirmedBookings.filter((b) => spansCalendarDay(b.startTime, b.endTime, selectedDayString));
  }, [confirmedBookings, selectedDayString]);

  const dayPending = React.useMemo(() => {
    return pendingBookings.filter((b) => spansCalendarDay(b.startTime, b.endTime, selectedDayString));
  }, [pendingBookings, selectedDayString]);

  const dayMaintenance = React.useMemo(() => {
    return activeMaintenance.filter((m) => spansCalendarDay(m.startTime, m.endTime, selectedDayString));
  }, [activeMaintenance, selectedDayString]);

  const dayInspections = React.useMemo(() => {
    return inspectionsList.filter((ins) => ins.dateStr === selectedDayString);
  }, [inspectionsList, selectedDayString]);

  return (
    <div className="space-y-6">
      <div className="civic-card p-4 bg-white border border-[#E5DFD5] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => stepPeriod(-1)}
              aria-label={`Previous ${viewMode}`}
              title={`Previous ${viewMode}`}
              className="p-1.5 rounded border border-[#E5DFD5] bg-[#FBF9F5] text-[#615B52] hover:text-[#1A3B2B] hover:bg-[#EBF3EE] transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => stepPeriod(1)}
              aria-label={`Next ${viewMode}`}
              title={`Next ${viewMode}`}
              className="p-1.5 rounded border border-[#E5DFD5] bg-[#FBF9F5] text-[#615B52] hover:text-[#1A3B2B] hover:bg-[#EBF3EE] transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <h2 className="text-base font-bold text-[#1C1917] flex items-center gap-2">
            <CalendarIcon className="w-4 h-4 text-[#1A3B2B]" />
            <span>{periodHeading}</span>
          </h2>

          <Button
            variant="outline"
            size="sm"
            onClick={jumpToToday}
            className="text-xs text-[#615B52] py-1 h-7"
          >
            Today
          </Button>

          <div
            role="group"
            aria-label="Schedule view mode"
            className="inline-flex rounded-md border border-[#E5DFD5] bg-[#FBF9F5] p-0.5"
          >
            {(['month', 'week', 'day'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setViewMode(mode)}
                aria-pressed={viewMode === mode}
                className={`px-2.5 py-1 text-xs font-semibold rounded capitalize transition-colors cursor-pointer ${
                  viewMode === mode
                    ? 'bg-[#1A3B2B] text-white'
                    : 'text-[#615B52] hover:text-[#1C1917]'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex flex-wrap items-center gap-3 text-[11px] font-medium text-[#615B52]">
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#1A3B2B]" />
              <span>Approved</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#D97706]" />
              <span>Pending</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#C85A32]" />
              <span>Maintenance</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#2563EB]" />
              <span>Inspections</span>
            </div>
          </div>

          <input
            type="date"
            aria-label="Filter calendar by date"
            value={selectedDayString}
            onChange={(e) => handleDatePickerChange(e.target.value)}
            className="text-xs px-2.5 py-1.5 rounded-md border border-[#E5DFD5] bg-[#FBF9F5] text-[#1C1917]"
          />

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as CalendarStatusFilter)}
            aria-label="Filter calendar by status"
            className="text-xs px-3 py-1.5 rounded-md border border-[#E5DFD5] bg-[#FBF9F5] text-[#1C1917] focus:ring-1 focus:ring-[#1A3B2B]"
          >
            <option value="ALL">All Types</option>
            <option value="APPROVED">Approved Bookings</option>
            <option value="PENDING">Pending Requests</option>
            <option value="MAINTENANCE">Maintenance</option>
            <option value="INSPECTIONS">Inspections</option>
          </select>

          <select
            value={selectedHallId}
            onChange={(e) => setSelectedHallId(e.target.value)}
            aria-label="Filter calendar by facility"
            className="text-xs px-3 py-1.5 rounded-md border border-[#E5DFD5] bg-[#FBF9F5] text-[#1C1917] focus:ring-1 focus:ring-[#1A3B2B]"
          >
            <option value="ALL">All Facilities</option>
            {halls.map((h) => (
              <option key={h.id} value={h.id}>
                {h.name}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1.5">
            <a
              href={buildExportUrl('csv')}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#D8CBB8] bg-white hover:bg-[#F3EFE8] text-xs font-semibold text-[#1C1917] transition-colors"
            >
              <Download className="w-3.5 h-3.5 text-[#1A3B2B]" />
              <span>Export CSV</span>
            </a>
            <a
              href={buildExportUrl('ics')}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#1A3B2B] hover:bg-[#142e22] text-xs font-semibold text-white transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export .ics</span>
            </a>
          </div>
        </div>
      </div>

      {viewMode === 'week' && (
        <div className="civic-card bg-white border border-[#E5DFD5] p-4 space-y-3">
          <div className="flex items-center justify-between gap-2 border-b border-[#E5DFD5] pb-2">
            <h3 className="text-sm font-bold text-[#1C1917]">
              Weekly Facility Schedule ({tzLabel})
            </h3>
            <span className="text-xs text-[#615B52]">
              Select any day to inspect full details
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-2.5">
            {weekDates.map((dayStr) => {
              const isSelected = selectedDayString === dayStr;
              const isToday = todayStr === dayStr;
              const dObj = new Date(`${dayStr}T12:00:00Z`);
              const dayEvents = confirmedBookings.filter((b) =>
                spansCalendarDay(b.startTime, b.endTime, dayStr)
              );
              const dayPend = pendingBookings.filter((b) =>
                spansCalendarDay(b.startTime, b.endTime, dayStr)
              );
              const dayMaint = activeMaintenance.filter((m) =>
                spansCalendarDay(m.startTime, m.endTime, dayStr)
              );
              const dayIns = inspectionsList.filter((ins) => ins.dateStr === dayStr);

              return (
                <div
                  key={dayStr}
                  onClick={() => setSelectedDayString(dayStr)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedDayString(dayStr);
                    }
                  }}
                  className={`rounded-md border p-2.5 space-y-2 cursor-pointer transition-colors min-h-40 ${
                    isSelected
                      ? 'border-[#1A3B2B] bg-[#EBF3EE]/40 ring-2 ring-[#1A3B2B]/20'
                      : 'border-[#E5DFD5] bg-[#FBF9F5]/40 hover:border-[#1A3B2B]/50'
                  }`}
                >
                  <div className="flex items-center justify-between border-b border-[#E5DFD5] pb-1.5">
                    <span className="text-xs font-bold text-[#1C1917]">
                      {dObj.toLocaleDateString('en-US', {
                        weekday: 'short',
                        day: 'numeric',
                        timeZone: 'UTC',
                      })}
                    </span>
                    {isToday && (
                      <span className="text-[10px] font-bold bg-[#C85A32] text-white px-1.5 py-0.5 rounded-full">
                        Today
                      </span>
                    )}
                  </div>
                  <div className="space-y-1.5">
                    {dayEvents.map((ev) => (
                      <div
                        key={ev.id}
                        className="p-1.5 rounded bg-[#EBF3EE] border border-[#CDE3D5] text-[10px] text-[#1A3B2B]"
                      >
                        <div className="font-bold truncate">{ev.eventName}</div>
                        <div className="font-mono text-[9px]">
                          {formatTimeInAppTz(ev.startTime)}–{formatTimeInAppTz(ev.endTime)}
                        </div>
                        <div className="truncate text-[#47433E]">{ev.hallName}</div>
                      </div>
                    ))}
                    {dayPend.map((ev) => (
                      <div
                        key={ev.id}
                        className="p-1.5 rounded bg-[#FEF3C7] border border-[#FDE68A] text-[10px] text-[#92400E]"
                      >
                        <div className="font-bold truncate">Pending: {ev.eventName}</div>
                        <div className="font-mono text-[9px]">
                          {formatTimeInAppTz(ev.startTime)}–{formatTimeInAppTz(ev.endTime)}
                        </div>
                      </div>
                    ))}
                    {dayMaint.map((m) => (
                      <div
                        key={m.id}
                        className="p-1.5 rounded bg-[#FAEEE8] border border-[#F1CEBF] text-[10px] text-[#C85A32]"
                      >
                        <div className="font-bold truncate">Maint: {m.title}</div>
                        <div className="font-mono text-[9px]">
                          {formatTimeInAppTz(m.startTime)}–{formatTimeInAppTz(m.endTime)}
                        </div>
                      </div>
                    ))}
                    {dayIns.map((ins) => (
                      <div
                        key={ins.id}
                        className="p-1.5 rounded bg-[#EFF6FF] border border-[#BFDBFE] text-[10px] text-[#1D4ED8]"
                      >
                        <div className="font-bold truncate">Insp: {ins.title}</div>
                      </div>
                    ))}
                    {dayEvents.length === 0 &&
                      dayPend.length === 0 &&
                      dayMaint.length === 0 &&
                      dayIns.length === 0 && (
                        <p className="text-[10px] text-[#8A8275] italic">No items</p>
                      )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className={`grid grid-cols-1 ${viewMode === 'month' ? 'lg:grid-cols-3' : ''} gap-6`}>
        {viewMode === 'month' && (
        <div className="lg:col-span-2 civic-card bg-white border border-[#E5DFD5] overflow-hidden p-4">
          <div className="grid grid-cols-7 gap-1 text-center font-bold text-[11px] text-[#8A8275] uppercase pb-2 border-b border-[#E5DFD5]">
            <div>Sun</div>
            <div>Mon</div>
            <div>Tue</div>
            <div>Wed</div>
            <div>Thu</div>
            <div>Fri</div>
            <div>Sat</div>
          </div>

          <div className="grid grid-cols-7 gap-1 pt-2">
            {Array.from({ length: firstDayOfWeek }).map((_, i) => (
              <div key={`blank-${i}`} className="min-h-20 bg-[#FBF9F5]/40 rounded p-1" />
            ))}

            {Array.from({ length: daysInMonth }).map((_, i) => {
              const dayNum = i + 1;
              const dayStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(
                dayNum
              ).padStart(2, '0')}`;
              const isSelected = selectedDayString === dayStr;
              const isToday = todayStr === dayStr;

              const dayEvents = confirmedBookings.filter((b) =>
                spansCalendarDay(b.startTime, b.endTime, dayStr)
              );
              const dayPend = pendingBookings.filter((b) =>
                spansCalendarDay(b.startTime, b.endTime, dayStr)
              );
              const dayMaint = activeMaintenance.filter((m) =>
                spansCalendarDay(m.startTime, m.endTime, dayStr)
              );
              const dayIns = inspectionsList.filter((ins) => ins.dateStr === dayStr);
              const totalCount = dayEvents.length + dayPend.length + dayMaint.length + dayIns.length;

              return (
                <button
                  key={`day-${dayNum}`}
                  type="button"
                  onClick={() => setSelectedDayString(dayStr)}
                  aria-pressed={isSelected}
                  className={`min-h-22 rounded border p-1.5 transition-all cursor-pointer flex flex-col justify-between text-left ${
                    isSelected
                      ? 'border-[#1A3B2B] bg-[#EBF3EE]/60 ring-2 ring-[#1A3B2B]/20'
                      : 'border-[#E5DFD5] hover:border-[#1A3B2B]/50 bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between w-full">
                    <span
                      className={`text-xs font-bold ${
                        isToday
                          ? 'bg-[#C85A32] text-white px-1.5 py-0.2 rounded-full'
                          : isSelected
                          ? 'text-[#1A3B2B]'
                          : 'text-[#1C1917]'
                      }`}
                    >
                      {dayNum}
                    </span>
                    {totalCount > 0 && (
                      <span className="text-[10px] text-[#8A8275]">
                        {totalCount}
                      </span>
                    )}
                  </div>

                  <div className="space-y-1 mt-1 w-full">
                    {dayEvents.slice(0, 1).map((ev) => (
                      <div
                        key={ev.id}
                        className="truncate text-[10px] bg-[#EBF3EE] text-[#1A3B2B] px-1 py-0.5 rounded font-medium border border-[#CDE3D5]"
                        title={`${ev.eventName} (${ev.hallName})`}
                      >
                        {ev.eventName}
                      </div>
                    ))}
                    {dayPend.slice(0, 1).map((ev) => (
                      <div
                        key={ev.id}
                        className="truncate text-[10px] bg-[#FEF3C7] text-[#92400E] px-1 py-0.5 rounded font-medium border border-[#FDE68A]"
                        title={`Pending: ${ev.eventName}`}
                      >
                        Pending: {ev.eventName}
                      </div>
                    ))}
                    {dayMaint.slice(0, 1).map((m) => (
                      <div
                        key={m.id}
                        className="truncate text-[10px] bg-[#FAEEE8] text-[#C85A32] px-1 py-0.5 rounded font-medium border border-[#F1CEBF]"
                        title={`Maintenance: ${m.title}`}
                      >
                        Maint: {m.title}
                      </div>
                    ))}
                    {dayIns.slice(0, 1).map((ins) => (
                      <div
                        key={ins.id}
                        className="truncate text-[10px] bg-[#EFF6FF] text-[#1D4ED8] px-1 py-0.5 rounded font-medium border border-[#BFDBFE]"
                        title={`Inspection: ${ins.title}`}
                      >
                        Insp: {ins.title}
                      </div>
                    ))}
                    {totalCount > 3 && (
                      <div className="text-[9px] text-[#8A8275] font-semibold pl-0.5">
                        +{totalCount - 3} more
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
        )}

        <div className="civic-card p-5 bg-white border border-[#E5DFD5] space-y-4">
          <div className="border-b border-[#E5DFD5] pb-3 space-y-1">
            <span className="text-[11px] font-bold text-[#8A8275] uppercase tracking-wider block">
              Daily Schedule Inspector ({tzLabel})
            </span>
            <h3 className="text-base font-bold text-[#1C1917]">
              {new Date(`${selectedDayString}T12:00:00Z`).toLocaleDateString('en-US', {
                weekday: 'long',
                month: 'long',
                day: 'numeric',
                year: 'numeric',
                timeZone: 'UTC',
              })}
            </h3>
            <p className="text-xs text-[#615B52]">
              Showing approved events and active maintenance windows for this date.
            </p>
          </div>

          {dayBookings.length === 0 &&
          dayPending.length === 0 &&
          dayMaintenance.length === 0 &&
          dayInspections.length === 0 ? (
            <div className="py-12 text-center text-xs text-[#615B52] space-y-2">
              <CheckCircle2 className="w-8 h-8 text-[#1A3B2B] mx-auto" />
              <p className="font-semibold text-[#1C1917]">No Matching Schedule Items</p>
              <p className="text-[#8A8275] max-w-xs mx-auto">
                No approved events, pending requests, maintenance closures, or inspections match the selected filters on this date.
              </p>
            </div>
          ) : (
            <div className="space-y-3 max-h-[500px] overflow-y-auto pr-1">
              {dayBookings.map((b) => (
                <div
                  key={b.id}
                  className="p-3 rounded-md bg-[#EBF3EE] border border-[#CDE3D5] text-xs space-y-1.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] font-bold text-[#1A3B2B]">
                      {b.referenceNumber}
                    </span>
                    <span className="bg-[#1A3B2B] text-white text-[10px] font-bold px-1.5 py-0.2 rounded">
                      APPROVED
                    </span>
                  </div>
                  <h4 className="font-bold text-[#1C1917]">{b.eventName}</h4>
                  <div className="text-[11px] text-[#615B52] space-y-0.5">
                    <div>
                      <strong>Venue:</strong> {b.hallName}
                    </div>
                    <div>
                      <strong>Time:</strong>{' '}
                      <span className="font-mono">
                        {formatTimeInAppTz(b.startTime)} – {formatTimeInAppTz(b.endTime)}
                      </span>
                    </div>
                    <div>
                      <strong>Organizer:</strong> {b.requesterName} ({b.expectedAttendees} guests)
                    </div>
                  </div>
                </div>
              ))}

              {dayPending.map((b) => (
                <div
                  key={b.id}
                  className="p-3 rounded-md bg-[#FEF3C7]/60 border border-[#FDE68A] text-xs space-y-1.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] font-bold text-[#92400E] flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      {b.referenceNumber}
                    </span>
                    <span className="bg-[#D97706] text-white text-[10px] font-bold px-1.5 py-0.2 rounded">
                      PENDING
                    </span>
                  </div>
                  <h4 className="font-bold text-[#1C1917]">{b.eventName}</h4>
                  <div className="text-[11px] text-[#615B52] space-y-0.5">
                    <div>
                      <strong>Venue:</strong> {b.hallName}
                    </div>
                    <div>
                      <strong>Time:</strong>{' '}
                      <span className="font-mono">
                        {formatTimeInAppTz(b.startTime)} – {formatTimeInAppTz(b.endTime)}
                      </span>
                    </div>
                    <div>
                      <strong>Requester:</strong> {b.requesterName} ({b.expectedAttendees} guests)
                    </div>
                  </div>
                </div>
              ))}

              {dayMaintenance.map((m) => (
                <div
                  key={m.id}
                  className="p-3 rounded-md bg-[#FAEEE8] border border-[#F1CEBF] text-xs space-y-1.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold text-[#C85A32] flex items-center gap-1">
                      <Wrench className="w-3.5 h-3.5" />
                      FACILITY MAINTENANCE
                    </span>
                    <span className="bg-[#C85A32] text-white text-[10px] font-bold px-1.5 py-0.2 rounded">
                      {m.status}
                    </span>
                  </div>
                  <h4 className="font-bold text-[#1C1917]">{m.title}</h4>
                  <div className="text-[11px] text-[#615B52] space-y-0.5">
                    <div>
                      <strong>Venue:</strong> {m.hallName}
                    </div>
                    <div>
                      <strong>Time:</strong>{' '}
                      <span className="font-mono">
                        {formatTimeInAppTz(m.startTime)} – {formatTimeInAppTz(m.endTime)}
                      </span>
                    </div>
                    <div>
                      <strong>Scope:</strong> {m.reason}
                    </div>
                  </div>
                </div>
              ))}

              {dayInspections.map((ins) => (
                <div
                  key={ins.id}
                  className="p-3 rounded-md bg-[#EFF6FF] border border-[#BFDBFE] text-xs space-y-1.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold text-[#1D4ED8] flex items-center gap-1">
                      <ClipboardCheck className="w-3.5 h-3.5" />
                      INSPECTION
                    </span>
                    <span className="bg-[#2563EB] text-white text-[10px] font-bold px-1.5 py-0.2 rounded">
                      {ins.badge}
                    </span>
                  </div>
                  <h4 className="font-bold text-[#1C1917]">{ins.title}</h4>
                  <div className="text-[11px] text-[#615B52] space-y-0.5">
                    <div>
                      <strong>Venue:</strong> {ins.hallName}
                    </div>
                    <div>
                      <strong>Details:</strong> {ins.details}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
