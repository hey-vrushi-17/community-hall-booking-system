import {
  AvailabilityCheckResult,
  Booking,
  MaintenanceWindow,
  TimeSlot,
} from '@/types';
import { DatabaseSetupError, getAllHalls, getHallById } from './hall-service';
import { getBookingsForHall, getMaintenanceForHall } from './booking-store';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createAdminClient, createPublicClient } from '@/lib/supabase/server';
import {
  mapBookingFromDb,
  mapMaintenanceFromDb,
  DatabaseBookingRow,
  DatabaseMaintenanceRow,
} from '@/lib/supabase/types';
import { zonedLocalToUtcDate } from '@/lib/utils/timezone';

interface PublicScheduleEntry {
  kind: 'APPROVED_BOOKING' | 'MAINTENANCE_WINDOW';
  title: string;
  start_time: string;
  end_time: string;
  status: string;
}

/**
 * Checks whether a requested time interval [requestedStart, requestedEnd] is available.
 *
 * CORE DOMAIN RULES:
 * 1. Maintenance windows (SCHEDULED / IN_PROGRESS) block availability.
 * 2. Approved bookings (status = 'APPROVED') block availability.
 * 3. Submitted requests (status = 'PENDING') do NOT block availability.
 * 4. Cancelled or Rejected bookings never block availability.
 */
export async function checkSlotAvailability(
  hallId: string,
  start: Date,
  end: Date
): Promise<AvailabilityCheckResult> {
  const hall = await getHallById(hallId);
  const dataSource = isSupabaseConfigured() ? 'LIVE_DATABASE' : 'ISOLATED_SAMPLE_STORE';

  if (!hall) {
    return {
      isAvailable: false,
      hallId,
      requestedStart: start.toISOString(),
      requestedEnd: end.toISOString(),
      conflictingBookings: [],
      conflictingMaintenance: [],
      message: 'Specified hall does not exist or is inactive.',
      dataSource,
    };
  }

  const requestedStartMs = start.getTime();
  const requestedEndMs = end.getTime();
  const setupBufferMin = Math.max(0, hall.setupBufferMinutes ?? 0);
  const cleaningBufferMin = Math.max(0, hall.cleaningBufferMinutes ?? 0);
  const setupBufferMs = setupBufferMin * 60_000;
  const cleaningBufferMs = cleaningBufferMin * 60_000;
  const bufferedQueryStartIso = new Date(requestedStartMs - cleaningBufferMs).toISOString();
  const bufferedQueryEndIso = new Date(requestedEndMs + setupBufferMs).toISOString();

  if (requestedEndMs <= requestedStartMs) {
    return {
      isAvailable: false,
      hallId,
      requestedStart: start.toISOString(),
      requestedEnd: end.toISOString(),
      conflictingBookings: [],
      conflictingMaintenance: [],
      message: 'End time must be later than start time.',
      dataSource,
    };
  }

  let conflictingBookings: Booking[] = [];
  let conflictingMaintenance: MaintenanceWindow[] = [];

  if (isSupabaseConfigured()) {
    const adminClient = createAdminClient();
    if (adminClient) {
      const [{ data: bData, error: bError }, { data: mData, error: mError }] = await Promise.all([
        adminClient
          .from('bookings')
          .select('*, halls(name)')
          .eq('hall_id', hallId)
          .eq('status', 'APPROVED')
          .lt('start_time', bufferedQueryEndIso)
          .gt('end_time', bufferedQueryStartIso),
        adminClient
          .from('maintenance_windows')
          .select('*, halls(name)')
          .eq('hall_id', hallId)
          .in('status', ['SCHEDULED', 'IN_PROGRESS'])
          .lt('start_time', end.toISOString())
          .gt('end_time', start.toISOString()),
      ]);

      if (bError) {
        throw new DatabaseSetupError(`Availability query failed: ${bError.message}`, bError.code);
      }
      if (mError) {
        throw new DatabaseSetupError(`Maintenance query failed: ${mError.message}`, mError.code);
      }

      conflictingBookings = ((bData || []) as unknown as DatabaseBookingRow[]).map((r) =>
        mapBookingFromDb(r, hall.name)
      );
      conflictingMaintenance = ((mData || []) as unknown as DatabaseMaintenanceRow[]).map((r) =>
        mapMaintenanceFromDb(r, hall.name)
      );
    } else {
      // Public client uses privacy-preserving RPC (does not expose requester PII)
      const publicClient = createPublicClient();
      if (!publicClient) {
        throw new DatabaseSetupError('Supabase client is unavailable.');
      }
      const { data: scheduleRows, error: rpcError } = await publicClient.rpc(
        'get_public_hall_schedule',
        {
          p_hall_id: hallId,
          p_day_start: bufferedQueryStartIso,
          p_day_end: bufferedQueryEndIso,
        }
      );

      if (rpcError) {
        throw new DatabaseSetupError(
          `Supabase availability RPC failed (${rpcError.code || 'DB_ERROR'}): ${rpcError.message}`,
          rpcError.code || 'DB_ERROR'
        );
      }

      const entries = (scheduleRows || []) as PublicScheduleEntry[];
      conflictingBookings = entries
        .filter((e) => e.kind === 'APPROVED_BOOKING')
        .map((e, idx) => ({
          id: `conflict-b-${idx}`,
          referenceNumber: 'RESERVED',
          hallId,
          hallName: hall.name,
          requesterName: 'Reserved',
          requesterEmail: '',
          requesterPhone: '',
          eventName: e.title,
          eventType: 'Reserved Event',
          expectedAttendees: 0,
          startTime: e.start_time,
          endTime: e.end_time,
          status: 'APPROVED',
          createdAt: e.start_time,
          updatedAt: e.start_time,
        }));

      conflictingMaintenance = entries
        .filter((e) => e.kind === 'MAINTENANCE_WINDOW')
        .map((e, idx) => ({
          id: `conflict-m-${idx}`,
          hallId,
          hallName: hall.name,
          title: e.title,
          reason: 'Scheduled Maintenance',
          startTime: e.start_time,
          endTime: e.end_time,
          status: (e.status as MaintenanceWindow['status']) || 'SCHEDULED',
          createdAt: e.start_time,
          updatedAt: e.start_time,
        }));
    }
  } else {
    const [allBookings, allMaintenance] = await Promise.all([
      getBookingsForHall(hallId),
      getMaintenanceForHall(hallId),
    ]);

    conflictingBookings = allBookings.filter((b) => {
      if (b.status !== 'APPROVED') return false;
      const bStart = new Date(b.startTime).getTime();
      const bEnd = new Date(b.endTime).getTime();
      return (
        requestedStartMs < bEnd + cleaningBufferMs &&
        requestedEndMs > bStart - setupBufferMs
      );
    });

    conflictingMaintenance = allMaintenance.filter((m) => {
      if (m.status !== 'SCHEDULED' && m.status !== 'IN_PROGRESS') return false;
      const mStart = new Date(m.startTime).getTime();
      const mEnd = new Date(m.endTime).getTime();
      return requestedStartMs < mEnd && requestedEndMs > mStart;
    });
  }

  const isAvailable =
    conflictingBookings.length === 0 && conflictingMaintenance.length === 0;

  let message = 'This time slot is available for booking requests.';
  if (conflictingBookings.length > 0 && conflictingMaintenance.length > 0) {
    message = `Unavailable: Overlaps with an approved event (${conflictingBookings[0].eventName}) and scheduled maintenance.`;
  } else if (conflictingBookings.length > 0) {
    const hasDirectEventOverlap = conflictingBookings.some((b) => {
      const bStart = new Date(b.startTime).getTime();
      const bEnd = new Date(b.endTime).getTime();
      return requestedStartMs < bEnd && requestedEndMs > bStart;
    });
    message = hasDirectEventOverlap
      ? `Unavailable: An approved event (${conflictingBookings[0].eventName}) is already confirmed for this time.`
      : `Unavailable: Overlaps with setup/cleaning buffer (${setupBufferMin}m setup / ${cleaningBufferMin}m cleaning) for an approved event (${conflictingBookings[0].eventName}).`;
  } else if (conflictingMaintenance.length > 0) {
    message = `Unavailable: Facility maintenance (${conflictingMaintenance[0].title}) is scheduled during this time.`;
  }

  return {
    isAvailable,
    hallId,
    requestedStart: start.toISOString(),
    requestedEnd: end.toISOString(),
    conflictingBookings,
    conflictingMaintenance,
    message,
    dataSource,
  };
}

interface ScheduleRange {
  startMs: number;
  endMs: number;
  title: string;
}

export interface DayAvailabilitySummary {
  date: string;
  status: 'OPEN' | 'PARTIAL' | 'UNAVAILABLE';
  availableHours: number;
  bookedHours: number;
  bufferHours?: number;
  maintenanceHours: number;
  totalHours: number;
}

/**
 * Fetches approved booking and active maintenance intervals for a hall within [rangeStart, rangeEnd].
 */
async function fetchScheduleRanges(
  hallId: string,
  rangeStart: Date,
  rangeEnd: Date,
  setupBufferMs = 0,
  cleaningBufferMs = 0
): Promise<{ approvedRanges: ScheduleRange[]; maintRanges: ScheduleRange[] }> {
  const bufferedStartIso = new Date(rangeStart.getTime() - cleaningBufferMs).toISOString();
  const bufferedEndIso = new Date(rangeEnd.getTime() + setupBufferMs).toISOString();
  if (isSupabaseConfigured()) {
    const adminClient = createAdminClient();
    if (adminClient) {
      const [{ data: bData, error: bError }, { data: mData, error: mError }] = await Promise.all([
        adminClient
          .from('bookings')
          .select('event_name, start_time, end_time')
          .eq('hall_id', hallId)
          .eq('status', 'APPROVED')
          .lt('start_time', bufferedEndIso)
          .gt('end_time', bufferedStartIso),
        adminClient
          .from('maintenance_windows')
          .select('title, start_time, end_time')
          .eq('hall_id', hallId)
          .in('status', ['SCHEDULED', 'IN_PROGRESS'])
          .lt('start_time', rangeEnd.toISOString())
          .gt('end_time', rangeStart.toISOString()),
      ]);

      if (bError) {
        throw new DatabaseSetupError(`Schedule query failed: ${bError.message}`, bError.code);
      }
      if (mError) {
        throw new DatabaseSetupError(`Maintenance schedule query failed: ${mError.message}`, mError.code);
      }

      return {
        approvedRanges: (bData || []).map((b) => ({
          startMs: new Date(b.start_time).getTime(),
          endMs: new Date(b.end_time).getTime(),
          title: b.event_name,
        })),
        maintRanges: (mData || []).map((m) => ({
          startMs: new Date(m.start_time).getTime(),
          endMs: new Date(m.end_time).getTime(),
          title: m.title,
        })),
      };
    }

    const publicClient = createPublicClient();
    if (!publicClient) {
      throw new DatabaseSetupError('Supabase client is unavailable.');
    }
    const { data: scheduleRows, error: rpcError } = await publicClient.rpc(
      'get_public_hall_schedule',
      {
        p_hall_id: hallId,
        p_day_start: bufferedStartIso,
        p_day_end: bufferedEndIso,
      }
    );

    if (rpcError) {
      throw new DatabaseSetupError(
        `Supabase schedule RPC failed (${rpcError.code || 'DB_ERROR'}): ${rpcError.message}`,
        rpcError.code || 'DB_ERROR'
      );
    }

    const entries = (scheduleRows || []) as PublicScheduleEntry[];
    return {
      approvedRanges: entries
        .filter((e) => e.kind === 'APPROVED_BOOKING')
        .map((e) => ({
          startMs: new Date(e.start_time).getTime(),
          endMs: new Date(e.end_time).getTime(),
          title: e.title,
        })),
      maintRanges: entries
        .filter((e) => e.kind === 'MAINTENANCE_WINDOW')
        .map((e) => ({
          startMs: new Date(e.start_time).getTime(),
          endMs: new Date(e.end_time).getTime(),
          title: e.title,
        })),
    };
  }

  const [allBookings, allMaintenance] = await Promise.all([
    getBookingsForHall(hallId),
    getMaintenanceForHall(hallId),
  ]);

  const startMs = rangeStart.getTime() - cleaningBufferMs;
  const endMs = rangeEnd.getTime() + setupBufferMs;

  return {
    approvedRanges: allBookings
      .filter((b) => b.status === 'APPROVED')
      .map((b) => ({
        startMs: new Date(b.startTime).getTime(),
        endMs: new Date(b.endTime).getTime(),
        title: b.eventName,
      }))
      .filter((r) => r.startMs < endMs && r.endMs > startMs),
    maintRanges: allMaintenance
      .filter((m) => m.status === 'SCHEDULED' || m.status === 'IN_PROGRESS')
      .map((m) => ({
        startMs: new Date(m.startTime).getTime(),
        endMs: new Date(m.endTime).getTime(),
        title: m.title,
      }))
      .filter((r) => r.startMs < rangeEnd.getTime() && r.endMs > rangeStart.getTime()),
  };
}

function buildDaySlots(
  dateStr: string,
  openHour: number,
  closeHour: number,
  approvedRanges: ScheduleRange[],
  maintRanges: ScheduleRange[],
  setupBufferMin = 0,
  cleaningBufferMin = 0
): TimeSlot[] {
  const slots: TimeSlot[] = [];
  const setupBufferMs = Math.max(0, setupBufferMin) * 60_000;
  const cleaningBufferMs = Math.max(0, cleaningBufferMin) * 60_000;

  for (let hour = openHour; hour < closeHour; hour++) {
    const slotStartStr = `${hour.toString().padStart(2, '0')}:00`;
    const slotEndStr = `${(hour + 1).toString().padStart(2, '0')}:00`;

    const slotStartMs = zonedLocalToUtcDate(dateStr, slotStartStr).getTime();
    const slotEndMs = zonedLocalToUtcDate(dateStr, slotEndStr).getTime();

    const maintConflict = maintRanges.find(
      (m) => slotStartMs < m.endMs && slotEndMs > m.startMs
    );

    const bookingConflict = approvedRanges.find(
      (b) => slotStartMs < b.endMs && slotEndMs > b.startMs
    );

    const bufferConflict =
      setupBufferMs > 0 || cleaningBufferMs > 0
        ? approvedRanges.find(
            (b) =>
              slotStartMs < b.endMs + cleaningBufferMs &&
              slotEndMs > b.startMs - setupBufferMs
          )
        : undefined;

    if (maintConflict) {
      slots.push({
        startTime: slotStartStr,
        endTime: slotEndStr,
        isAvailable: false,
        conflictReason: 'MAINTENANCE_WINDOW',
        conflictDetails: `Facility Maintenance: ${maintConflict.title}`,
      });
    } else if (bookingConflict) {
      slots.push({
        startTime: slotStartStr,
        endTime: slotEndStr,
        isAvailable: false,
        conflictReason: 'APPROVED_BOOKING',
        conflictDetails: `Confirmed Event: ${bookingConflict.title}`,
        bookingStatus: 'APPROVED',
      });
    } else if (bufferConflict) {
      slots.push({
        startTime: slotStartStr,
        endTime: slotEndStr,
        isAvailable: false,
        conflictReason: 'BUFFER_PERIOD',
        conflictDetails: `Setup / Cleaning Buffer (${setupBufferMin}m setup, ${cleaningBufferMin}m cleaning)`,
      });
    } else {
      slots.push({
        startTime: slotStartStr,
        endTime: slotEndStr,
        isAvailable: true,
      });
    }
  }

  return slots;
}

/**
 * Generates an hourly schedule breakdown for a hall on a specific local date (YYYY-MM-DD).
 */
export async function getDaySchedule(hallId: string, dateStr: string): Promise<TimeSlot[]> {
  const hall = await getHallById(hallId);
  if (!hall) {
    return [];
  }

  const openHour = hall.operatingHours ? parseInt(hall.operatingHours.open.split(':')[0], 10) : 8;
  const closeHour = hall.operatingHours ? parseInt(hall.operatingHours.close.split(':')[0], 10) : 22;
  const setupBufferMin = Math.max(0, hall.setupBufferMinutes ?? 0);
  const cleaningBufferMin = Math.max(0, hall.cleaningBufferMinutes ?? 0);

  const dayStart = zonedLocalToUtcDate(dateStr, '00:00');
  const dayEnd = zonedLocalToUtcDate(dateStr, '23:59');

  const { approvedRanges, maintRanges } = await fetchScheduleRanges(
    hallId,
    dayStart,
    dayEnd,
    setupBufferMin * 60_000,
    cleaningBufferMin * 60_000
  );
  return buildDaySlots(
    dateStr,
    openHour,
    closeHour,
    approvedRanges,
    maintRanges,
    setupBufferMin,
    cleaningBufferMin
  );
}

/**
 * Computes per-day availability status for an entire month (YYYY-MM) for the live calendar.
 */
export async function getMonthAvailabilitySummary(
  hallId: string,
  yearMonth: string
): Promise<Record<string, DayAvailabilitySummary>> {
  const hall = await getHallById(hallId);
  if (!hall) {
    return {};
  }

  const [yearStr, monthStr] = yearMonth.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  if (!year || !month || month < 1 || month > 12) {
    return {};
  }

  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const firstDateStr = `${yearStr}-${monthStr.padStart(2, '0')}-01`;
  const lastDateStr = `${yearStr}-${monthStr.padStart(2, '0')}-${String(daysInMonth).padStart(2, '0')}`;

  const monthStart = zonedLocalToUtcDate(firstDateStr, '00:00');
  const monthEnd = zonedLocalToUtcDate(lastDateStr, '23:59');

  const setupBufferMin = Math.max(0, hall.setupBufferMinutes ?? 0);
  const cleaningBufferMin = Math.max(0, hall.cleaningBufferMinutes ?? 0);

  const { approvedRanges, maintRanges } = await fetchScheduleRanges(
    hallId,
    monthStart,
    monthEnd,
    setupBufferMin * 60_000,
    cleaningBufferMin * 60_000
  );

  const openHour = hall.operatingHours ? parseInt(hall.operatingHours.open.split(':')[0], 10) : 8;
  const closeHour = hall.operatingHours ? parseInt(hall.operatingHours.close.split(':')[0], 10) : 22;

  const result: Record<string, DayAvailabilitySummary> = {};
  for (let day = 1; day <= daysInMonth; day++) {
    const dateStr = `${yearStr}-${monthStr.padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const slots = buildDaySlots(
      dateStr,
      openHour,
      closeHour,
      approvedRanges,
      maintRanges,
      setupBufferMin,
      cleaningBufferMin
    );
    const availableHours = slots.filter((s) => s.isAvailable).length;
    const bookedHours = slots.filter((s) => s.conflictReason === 'APPROVED_BOOKING').length;
    const bufferHours = slots.filter((s) => s.conflictReason === 'BUFFER_PERIOD').length;
    const maintenanceHours = slots.filter((s) => s.conflictReason === 'MAINTENANCE_WINDOW').length;
    const totalHours = slots.length;

    const status: DayAvailabilitySummary['status'] =
      availableHours === 0
        ? 'UNAVAILABLE'
        : bookedHours === 0 && bufferHours === 0 && maintenanceHours === 0
        ? 'OPEN'
        : 'PARTIAL';

    result[dateStr] = {
      date: dateStr,
      status,
      availableHours,
      bookedHours,
      bufferHours,
      maintenanceHours,
      totalHours,
    };
  }

  return result;
}

export interface WeekDayScheduleSummary extends DayAvailabilitySummary {
  slots: TimeSlot[];
}

/**
 * Computes 7-day availability summaries and hourly slots starting from `weekStartStr` (YYYY-MM-DD).
 */
export async function getWeekAvailabilitySummary(
  hallId: string,
  weekStartStr: string
): Promise<Record<string, WeekDayScheduleSummary>> {
  const hall = await getHallById(hallId);
  if (!hall) {
    return {};
  }

  const startDate = new Date(`${weekStartStr}T00:00:00Z`);
  if (Number.isNaN(startDate.getTime())) {
    return {};
  }

  const dateStrings: string[] = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(startDate);
    d.setUTCDate(startDate.getUTCDate() + i);
    dateStrings.push(d.toISOString().slice(0, 10));
  }

  const setupBufferMin = Math.max(0, hall.setupBufferMinutes ?? 0);
  const cleaningBufferMin = Math.max(0, hall.cleaningBufferMinutes ?? 0);

  const rangeStart = zonedLocalToUtcDate(dateStrings[0], '00:00');
  const rangeEnd = zonedLocalToUtcDate(dateStrings[6], '23:59');
  const { approvedRanges, maintRanges } = await fetchScheduleRanges(
    hallId,
    rangeStart,
    rangeEnd,
    setupBufferMin * 60_000,
    cleaningBufferMin * 60_000
  );

  const openHour = hall.operatingHours ? parseInt(hall.operatingHours.open.split(':')[0], 10) : 8;
  const closeHour = hall.operatingHours ? parseInt(hall.operatingHours.close.split(':')[0], 10) : 22;

  const result: Record<string, WeekDayScheduleSummary> = {};
  for (const dateStr of dateStrings) {
    const slots = buildDaySlots(
      dateStr,
      openHour,
      closeHour,
      approvedRanges,
      maintRanges,
      setupBufferMin,
      cleaningBufferMin
    );
    const availableHours = slots.filter((s) => s.isAvailable).length;
    const bookedHours = slots.filter((s) => s.conflictReason === 'APPROVED_BOOKING').length;
    const bufferHours = slots.filter((s) => s.conflictReason === 'BUFFER_PERIOD').length;
    const maintenanceHours = slots.filter((s) => s.conflictReason === 'MAINTENANCE_WINDOW').length;
    const totalHours = slots.length;

    const status: DayAvailabilitySummary['status'] =
      availableHours === 0
        ? 'UNAVAILABLE'
        : bookedHours === 0 && bufferHours === 0 && maintenanceHours === 0
        ? 'OPEN'
        : 'PARTIAL';

    result[dateStr] = {
      date: dateStr,
      status,
      availableHours,
      bookedHours,
      bufferHours,
      maintenanceHours,
      totalHours,
      slots,
    };
  }

  return result;
}

/**
 * Evaluates date availability across all active halls for directory filtering.
 * Returns a map of hallId -> { availableSlots, totalSlots, hasAvailability }.
 */
export async function getHallsAvailabilityForDate(
  dateStr: string
): Promise<Record<string, { availableHours: number; totalHours: number; hasAvailability: boolean }>> {
  const halls = await getAllHalls();
  const entries = await Promise.all(
    halls.map(async (hall) => {
      const slots = await getDaySchedule(hall.id, dateStr);
      const availableHours = slots.filter((s) => s.isAvailable).length;
      return [
        hall.id,
        {
          availableHours,
          totalHours: slots.length,
          hasAvailability: availableHours > 0,
        },
      ] as const;
    })
  );

  return Object.fromEntries(entries);
}
