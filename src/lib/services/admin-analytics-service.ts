import { bookingStore } from '@/lib/services/booking-store';
import { getAllHallsAdmin } from '@/lib/services/hall-service';
import {
  formatDateInAppTz,
  formatTimeInAppTz,
  getAppTodayDateString,
  getDatePartInAppTz,
  getTimezoneLabel,
  zonedLocalToUtcDate,
} from '@/lib/utils/timezone';
import { Booking, BookingStatus, Hall, MaintenanceWindow } from '@/types';

export interface AdminAnalyticsFilters {
  startDate?: string;
  endDate?: string;
  hallId?: string;
  status?: BookingStatus | 'ALL';
}

export interface MonthlyBookingCount {
  month: string; // YYYY-MM
  label: string;
  total: number;
  approved: number;
  pending: number;
  rejected: number;
  cancelled: number;
}

export interface StatusDistributionItem {
  status: BookingStatus;
  label: string;
  count: number;
  percentage: number;
}

export interface HallAnalyticsItem {
  hallId: string;
  hallName: string;
  neighborhood: string;
  capacity: number;
  totalBookings: number;
  approvedBookings: number;
  pendingBookings: number;
  bookedHours: number;
  maintenanceHours: number;
  availableOperatingHours: number;
  utilizationRate: number;
}

export interface PeakBookingDayItem {
  dayOfWeek: string;
  count: number;
  percentage: number;
}

export interface AdminAnalyticsReport {
  filters: {
    startDate: string;
    endDate: string;
    hallId: string;
    status: BookingStatus | 'ALL';
    windowDays: number;
  };
  timezone: string;
  kpis: {
    totalHalls: number;
    activeHalls: number;
    pendingRequests: number;
    approvedBookings: number;
    totalBookings: number;
    totalBookedHours: number;
    totalMaintenanceHours: number;
    totalAvailableOperatingHours: number;
    overallUtilizationRate: number;
    cancellationRate: number;
    estimatedRevenueInr: number;
  };
  monthlyCounts: MonthlyBookingCount[];
  statusDistribution: StatusDistributionItem[];
  peakDays: PeakBookingDayItem[];
  mostBookedHalls: HallAnalyticsItem[];
  hallUtilization: HallAnalyticsItem[];
}

function addDaysIso(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

function countDaysInclusive(startDate: string, endDate: string): number {
  const startMs = new Date(`${startDate}T00:00:00Z`).getTime();
  const endMs = new Date(`${endDate}T00:00:00Z`).getTime();
  if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs < startMs) return 1;
  return Math.max(1, Math.round((endMs - startMs) / (1000 * 60 * 60 * 24)) + 1);
}

function getDailyOperatingHours(hall: Hall): number {
  const openStr = hall.operatingHours?.open || '08:00';
  const closeStr = hall.operatingHours?.close || '22:00';
  const [oh, om] = openStr.split(':').map(Number);
  const [ch, cm] = closeStr.split(':').map(Number);
  if ([oh, om, ch, cm].some((n) => Number.isNaN(n))) return 14;
  return Math.max(1, (ch * 60 + cm - (oh * 60 + om)) / 60);
}

function computeOverlapHours(
  startIso: string,
  endIso: string,
  windowStartMs: number,
  windowEndMs: number
): number {
  const s = Math.max(new Date(startIso).getTime(), windowStartMs);
  const e = Math.min(new Date(endIso).getTime(), windowEndMs);
  if (Number.isNaN(s) || Number.isNaN(e) || e <= s) return 0;
  return (e - s) / (1000 * 60 * 60);
}

function formatMonthLabel(ym: string): string {
  const [y, m] = ym.split('-').map(Number);
  if (!y || !m) return ym;
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString('en-US', {
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function filterItemsInRange(
  bookings: Booking[],
  maintenance: MaintenanceWindow[],
  filters: { startDate: string; endDate: string; hallId: string }
) {
  const windowStartMs = zonedLocalToUtcDate(filters.startDate, '00:00').getTime();
  const windowEndMs = zonedLocalToUtcDate(filters.endDate, '23:59').getTime() + 59 * 1000;

  const filteredBookings = bookings.filter((b) => {
    if (filters.hallId !== 'ALL' && b.hallId !== filters.hallId) return false;
    const startMs = new Date(b.startTime).getTime();
    const endMs = new Date(b.endTime).getTime();
    return endMs >= windowStartMs && startMs <= windowEndMs;
  });

  const filteredMaintenance = maintenance.filter((m) => {
    if (m.status === 'CANCELLED') return false;
    if (filters.hallId !== 'ALL' && m.hallId !== filters.hallId) return false;
    const startMs = new Date(m.startTime).getTime();
    const endMs = new Date(m.endTime).getTime();
    return endMs >= windowStartMs && startMs <= windowEndMs;
  });

  return { filteredBookings, filteredMaintenance, windowStartMs, windowEndMs };
}

export async function getAdminAnalyticsReport(
  rawFilters: AdminAnalyticsFilters = {}
): Promise<AdminAnalyticsReport> {
  const today = getAppTodayDateString();
  const defaultStart = addDaysIso(today, -89);
  const defaultEnd = addDaysIso(today, 30);

  const startDate =
    rawFilters.startDate && /^\d{4}-\d{2}-\d{2}$/.test(rawFilters.startDate)
      ? rawFilters.startDate
      : defaultStart;
  const endDate =
    rawFilters.endDate && /^\d{4}-\d{2}-\d{2}$/.test(rawFilters.endDate)
      ? rawFilters.endDate
      : defaultEnd;
  const safeEndDate = endDate < startDate ? startDate : endDate;
  const hallId = rawFilters.hallId?.trim() || 'ALL';
  const statusFilter: BookingStatus | 'ALL' =
    rawFilters.status && ['APPROVED', 'PENDING', 'REJECTED', 'CANCELLED'].includes(rawFilters.status)
      ? rawFilters.status
      : 'ALL';
  const windowDays = countDaysInclusive(startDate, safeEndDate);

  const [allBookings, allMaintenance, allHalls] = await Promise.all([
    bookingStore.getAllBookings(),
    bookingStore.getAllMaintenance(),
    getAllHallsAdmin(true),
  ]);

  const { filteredBookings: rangeBookings, filteredMaintenance, windowStartMs, windowEndMs } =
    filterItemsInRange(allBookings, allMaintenance, {
      startDate,
      endDate: safeEndDate,
      hallId,
    });

  const filteredBookings =
    statusFilter === 'ALL'
      ? rangeBookings
      : rangeBookings.filter((b) => b.status === statusFilter);

  const scopedHalls =
    hallId === 'ALL' ? allHalls : allHalls.filter((h) => h.id === hallId);

  // Monthly booking counts
  const monthMap = new Map<string, MonthlyBookingCount>();
  for (const b of filteredBookings) {
    const ym = getDatePartInAppTz(b.startTime).slice(0, 7);
    const entry = monthMap.get(ym) || {
      month: ym,
      label: formatMonthLabel(ym),
      total: 0,
      approved: 0,
      pending: 0,
      rejected: 0,
      cancelled: 0,
    };
    entry.total += 1;
    if (b.status === 'APPROVED') entry.approved += 1;
    else if (b.status === 'PENDING') entry.pending += 1;
    else if (b.status === 'REJECTED') entry.rejected += 1;
    else if (b.status === 'CANCELLED') entry.cancelled += 1;
    monthMap.set(ym, entry);
  }
  const monthlyCounts = Array.from(monthMap.values()).sort((a, b) =>
    a.month.localeCompare(b.month)
  );

  // Status distribution
  const totalBookings = filteredBookings.length;
  const statusLabels: Array<{ status: BookingStatus; label: string }> = [
    { status: 'APPROVED', label: 'Approved' },
    { status: 'PENDING', label: 'Pending Review' },
    { status: 'REJECTED', label: 'Declined' },
    { status: 'CANCELLED', label: 'Cancelled' },
  ];
  const statusDistribution: StatusDistributionItem[] = statusLabels.map(({ status, label }) => {
    const count = filteredBookings.filter((b) => b.status === status).length;
    const percentage =
      totalBookings > 0 ? Math.round((count / totalBookings) * 1000) / 10 : 0;
    return { status, label, count, percentage };
  });

  // Per-hall analytics & utilization
  const hallUtilization: HallAnalyticsItem[] = scopedHalls.map((hall) => {
    const hallBookings = filteredBookings.filter((b) => b.hallId === hall.id);
    const approved = hallBookings.filter((b) => b.status === 'APPROVED');
    const pending = hallBookings.filter((b) => b.status === 'PENDING');
    const hallMaint = filteredMaintenance.filter((m) => m.hallId === hall.id);

    let bookedHours = 0;
    for (const b of approved) {
      bookedHours += computeOverlapHours(b.startTime, b.endTime, windowStartMs, windowEndMs);
    }

    let maintenanceHours = 0;
    for (const m of hallMaint) {
      maintenanceHours += computeOverlapHours(m.startTime, m.endTime, windowStartMs, windowEndMs);
    }

    const grossOperatingHours = getDailyOperatingHours(hall) * windowDays;
    const availableOperatingHours = Math.max(0, grossOperatingHours - maintenanceHours);
    const utilizationRate =
      availableOperatingHours > 0
        ? Math.min(100, Math.round((bookedHours / availableOperatingHours) * 1000) / 10)
        : 0;

    return {
      hallId: hall.id,
      hallName: hall.name,
      neighborhood: hall.neighborhood,
      capacity: hall.capacity,
      totalBookings: hallBookings.length,
      approvedBookings: approved.length,
      pendingBookings: pending.length,
      bookedHours: Math.round(bookedHours * 10) / 10,
      maintenanceHours: Math.round(maintenanceHours * 10) / 10,
      availableOperatingHours: Math.round(availableOperatingHours * 10) / 10,
      utilizationRate,
    };
  });

  const mostBookedHalls = [...hallUtilization]
    .filter((h) => h.totalBookings > 0)
    .sort((a, b) => {
      if (b.approvedBookings !== a.approvedBookings) {
        return b.approvedBookings - a.approvedBookings;
      }
      if (b.totalBookings !== a.totalBookings) {
        return b.totalBookings - a.totalBookings;
      }
      return b.bookedHours - a.bookedHours;
    })
    .slice(0, 8);

  const totalBookedHours =
    Math.round(hallUtilization.reduce((sum, h) => sum + h.bookedHours, 0) * 10) / 10;
  const totalMaintenanceHours =
    Math.round(hallUtilization.reduce((sum, h) => sum + h.maintenanceHours, 0) * 10) / 10;
  const totalAvailableOperatingHours =
    Math.round(hallUtilization.reduce((sum, h) => sum + h.availableOperatingHours, 0) * 10) / 10;
  const overallUtilizationRate =
    totalAvailableOperatingHours > 0
      ? Math.min(
          100,
          Math.round((totalBookedHours / totalAvailableOperatingHours) * 1000) / 10
        )
      : 0;

  const cancelledCount = filteredBookings.filter((b) => b.status === 'CANCELLED').length;
  const cancellationRate =
    totalBookings > 0 ? Math.round((cancelledCount / totalBookings) * 1000) / 10 : 0;

  const hallRateMap = new Map(allHalls.map((h) => [h.id, h.hourlyRate || 0]));
  let estimatedRevenueInr = 0;
  for (const hItem of hallUtilization) {
    const rate = hallRateMap.get(hItem.hallId) || 0;
    if (rate > 0) {
      estimatedRevenueInr += Math.round(hItem.bookedHours * rate);
    }
  }

  const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const dayCounts = new Map<string, number>();
  for (const b of filteredBookings) {
    const dtStr = getDatePartInAppTz(b.startTime);
    const dayIdx = new Date(`${dtStr}T12:00:00Z`).getUTCDay();
    const label = dayNames[dayIdx] || 'Unknown';
    dayCounts.set(label, (dayCounts.get(label) || 0) + 1);
  }
  const peakDays: PeakBookingDayItem[] = dayNames
    .map((dayOfWeek) => {
      const count = dayCounts.get(dayOfWeek) || 0;
      const percentage = totalBookings > 0 ? Math.round((count / totalBookings) * 1000) / 10 : 0;
      return { dayOfWeek, count, percentage };
    })
    .sort((a, b) => b.count - a.count);

  return {
    filters: {
      startDate,
      endDate: safeEndDate,
      hallId,
      status: statusFilter,
      windowDays,
    },
    timezone: getTimezoneLabel(),
    kpis: {
      totalHalls: allHalls.length,
      activeHalls: allHalls.filter((h) => h.isActive).length,
      pendingRequests: filteredBookings.filter((b) => b.status === 'PENDING').length,
      approvedBookings: filteredBookings.filter((b) => b.status === 'APPROVED').length,
      totalBookings,
      totalBookedHours,
      totalMaintenanceHours,
      totalAvailableOperatingHours,
      overallUtilizationRate,
      cancellationRate,
      estimatedRevenueInr,
    },
    monthlyCounts,
    statusDistribution,
    peakDays,
    mostBookedHalls,
    hallUtilization: [...hallUtilization].sort((a, b) => b.utilizationRate - a.utilizationRate),
  };
}

function escapeCsvCell(value: string | number | null | undefined): string {
  const str = String(value ?? '');
  const safe = /^[=+\-@]/.test(str) ? `'${str}` : str;
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export async function generateAuthorizedBookingsCsv(
  rawFilters: AdminAnalyticsFilters = {}
): Promise<{ filename: string; content: string }> {
  const today = getAppTodayDateString();
  const startDate =
    rawFilters.startDate && /^\d{4}-\d{2}-\d{2}$/.test(rawFilters.startDate)
      ? rawFilters.startDate
      : addDaysIso(today, -89);
  const endDate =
    rawFilters.endDate && /^\d{4}-\d{2}-\d{2}$/.test(rawFilters.endDate)
      ? rawFilters.endDate
      : addDaysIso(today, 30);
  const safeEndDate = endDate < startDate ? startDate : endDate;
  const hallId = rawFilters.hallId?.trim() || 'ALL';

  const [allBookings, allMaintenance] = await Promise.all([
    bookingStore.getAllBookings(),
    bookingStore.getAllMaintenance(),
  ]);

  const { filteredBookings: rangeBookings } = filterItemsInRange(allBookings, allMaintenance, {
    startDate,
    endDate: safeEndDate,
    hallId,
  });

  const statusFilter: BookingStatus | 'ALL' =
    rawFilters.status && ['APPROVED', 'PENDING', 'REJECTED', 'CANCELLED'].includes(rawFilters.status)
      ? rawFilters.status
      : 'ALL';
  const filteredBookings =
    statusFilter === 'ALL'
      ? rangeBookings
      : rangeBookings.filter((b) => b.status === statusFilter);

  const headers = [
    'Reference Number',
    'Status',
    'Hall Name',
    'Event Name',
    'Event Type',
    'Expected Attendees',
    'Event Date',
    'Start Time',
    'End Time',
    'Requester Name',
    'Requester Email',
    'Requester Phone',
    'Organization',
    'Decision Notes',
    'Created At',
  ];

  const rows = filteredBookings.map((b) => [
    b.referenceNumber,
    b.status,
    b.hallName || b.hallId,
    b.eventName,
    b.eventType,
    b.expectedAttendees,
    formatDateInAppTz(b.startTime),
    formatTimeInAppTz(b.startTime),
    formatTimeInAppTz(b.endTime),
    b.requesterName,
    b.requesterEmail,
    b.requesterPhone,
    b.requesterOrg || '',
    b.decisionNotes || '',
    b.createdAt,
  ]);

  const csv = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((r) => r.map(escapeCsvCell).join(',')),
  ].join('\r\n');

  return {
    filename: `civicspaces-bookings-${startDate}-to-${safeEndDate}.csv`,
    content: csv,
  };
}
