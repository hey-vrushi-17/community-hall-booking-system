import {
  BookingStatus,
  RecurrenceFrequency,
  RecurringBookingConflictInfo,
  RecurringBookingItem,
  RecurringBookingSeries,
  UploadedBookingDocument,
} from '@/types';
import { createAdminClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import {
  approveBookingWithConcurrencyCheck,
  bookingStore,
  createBookingRequest,
  getBookingByReference,
  rejectBooking,
} from '@/lib/services/booking-store';
import { checkSlotAvailability } from '@/lib/services/availability-service';
import { getHallById } from '@/lib/services/hall-service';
import { calculateBookingFeeSummary } from '@/lib/config/compliance-config';
import { MAX_ADVANCE_BOOKING_DAYS } from '@/lib/config/site-config';
import { getAppTodayDateString, zonedLocalToUtcDate } from '@/lib/utils/timezone';
import { formatRecurrenceLabel, generateRecurringDates } from '@/lib/utils/recurrence';

interface DatabaseRecurringBookingRow {
  id: string;
  series_reference: string;
  user_id: string | null;
  hall_id: string;
  hall_name: string;
  requester_name: string;
  requester_email: string;
  requester_phone: string;
  requester_org: string | null;
  event_name: string;
  event_type: string;
  expected_attendees: number;
  frequency: RecurrenceFrequency;
  start_date: string;
  start_time: string;
  end_time: string;
  occurrences: number;
  special_requests: string | null;
  items: RecurringBookingItem[] | null;
  total_base_rental_fee: number;
  total_security_deposit: number;
  combined_estimated_total: number;
  created_at: string;
  updated_at: string;
}

function mapRecurringRow(row: DatabaseRecurringBookingRow): RecurringBookingSeries {
  return {
    id: row.id,
    seriesReference: row.series_reference,
    userId: row.user_id,
    hallId: row.hall_id,
    hallName: row.hall_name,
    requesterName: row.requester_name,
    requesterEmail: row.requester_email,
    requesterPhone: row.requester_phone,
    requesterOrg: row.requester_org || undefined,
    eventName: row.event_name,
    eventType: row.event_type,
    expectedAttendees: Number(row.expected_attendees),
    frequency: row.frequency,
    startDate: row.start_date,
    startTime: row.start_time,
    endTime: row.end_time,
    occurrences: Number(row.occurrences),
    specialRequests: row.special_requests || undefined,
    items: Array.isArray(row.items) ? row.items : [],
    totalBaseRentalFee: Number(row.total_base_rental_fee),
    totalSecurityDeposit: Number(row.total_security_deposit),
    combinedEstimatedTotal: Number(row.combined_estimated_total),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function isMissingTableError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === '42P01' ||
    error.code === 'PGRST205' ||
    Boolean(error.message?.includes('recurring_booking_groups'))
  );
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
function toNullableUuid(value?: string | null): string | null {
  return value && UUID_REGEX.test(value) ? value : null;
}

async function reconstructRecurringSeriesFromAuditLogs(): Promise<RecurringBookingSeries[]> {
  const events = await bookingStore.getAuditEvents();
  const ordered = [...events].sort(
    (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
  );
  const map = new Map<string, RecurringBookingSeries>();
  for (const ev of ordered) {
    if (ev.entityType !== 'RecurringBooking') continue;
    const series = ev.metadata?.recurringSeries as RecurringBookingSeries | undefined;
    if (series?.seriesReference) {
      map.set(series.seriesReference, series);
    }
  }
  return Array.from(map.values()).sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

async function hydrateLiveItemStatuses(series: RecurringBookingSeries): Promise<RecurringBookingSeries> {
  const refreshedItems = await Promise.all(
    series.items.map(async (item) => {
      const live = await getBookingByReference(item.referenceNumber);
      return live ? { ...item, status: live.status } : item;
    })
  );
  return {
    ...series,
    items: refreshedItems,
  };
}

export interface RecurringSchedulePreviewDate {
  occurrenceIndex: number;
  bookingDate: string;
  startTime: string;
  endTime: string;
  isAvailable: boolean;
  conflictMessage?: string;
  baseRentalFee: number;
  securityDeposit: number;
  estimatedTotal: number;
}

export async function previewRecurringSchedule(params: {
  hallId: string;
  frequency: RecurrenceFrequency;
  startDate: string;
  startTime: string;
  endTime: string;
  occurrences: number;
  excludedDates?: string[];
}): Promise<{
  hallName: string;
  dates: RecurringSchedulePreviewDate[];
  totalBaseRentalFee: number;
  totalSecurityDeposit: number;
  combinedEstimatedTotal: number;
}> {
  const hall = await getHallById(params.hallId);
  if (!hall || !hall.isActive) {
    throw new Error('Selected community hall is not active or does not exist.');
  }
  if (params.endTime <= params.startTime) {
    throw new Error('End time must be after start time.');
  }

  const openTime = hall.operatingHours?.open || '08:00';
  const closeTime = hall.operatingHours?.close || '22:00';
  if (params.startTime < openTime || params.endTime > closeTime) {
    throw new Error(
      `Requested hours (${params.startTime}–${params.endTime}) must fall within facility operating hours (${openTime}–${closeTime}).`
    );
  }

  const fee = calculateBookingFeeSummary(hall.hourlyRate, params.startTime, params.endTime);
  if (!fee) {
    throw new Error(`Invalid time range (${params.startTime}–${params.endTime}).`);
  }

  const excludedSet = new Set(params.excludedDates || []);
  const generated = generateRecurringDates(params.startDate, params.frequency, params.occurrences);
  const activeDates = generated.filter((d) => !excludedSet.has(d));

  const dates: RecurringSchedulePreviewDate[] = await Promise.all(
    activeDates.map(async (bookingDate, idx) => {
      const startUtc = zonedLocalToUtcDate(bookingDate, params.startTime);
      const endUtc = zonedLocalToUtcDate(bookingDate, params.endTime);
      const availability = await checkSlotAvailability(hall.id, startUtc, endUtc);
      return {
        occurrenceIndex: idx + 1,
        bookingDate,
        startTime: params.startTime,
        endTime: params.endTime,
        isAvailable: availability.isAvailable,
        conflictMessage: availability.isAvailable ? undefined : availability.message,
        baseRentalFee: fee.baseRentalFee,
        securityDeposit: fee.securityDeposit,
        estimatedTotal: fee.estimatedTotalDueOnApproval,
      };
    })
  );

  const availableDates = dates.filter((d) => d.isAvailable);
  return {
    hallName: hall.name,
    dates,
    totalBaseRentalFee: availableDates.reduce((s, d) => s + d.baseRentalFee, 0),
    totalSecurityDeposit: availableDates.reduce((s, d) => s + d.securityDeposit, 0),
    combinedEstimatedTotal: availableDates.reduce((s, d) => s + d.estimatedTotal, 0),
  };
}

export async function createRecurringBookingApplication(
  params: {
    hallId: string;
    requesterName: string;
    requesterEmail: string;
    requesterPhone: string;
    requesterOrg?: string;
    eventName: string;
    eventType: string;
    expectedAttendees: number;
    frequency: RecurrenceFrequency;
    startDate: string;
    startTime: string;
    endTime: string;
    occurrences: number;
    excludedDates?: string[];
    specialRequests?: string;
    agreeToTerms: boolean;
    marketingOptIn?: boolean;
    documents?: UploadedBookingDocument[];
    userId?: string | null;
  },
  options?: { allowPastDatesForTests?: boolean; skipAvailabilityCheckOnSubmit?: boolean }
): Promise<RecurringBookingSeries> {
  const hall = await getHallById(params.hallId);
  if (!hall || !hall.isActive) {
    throw new Error('Selected community hall is not active or does not exist.');
  }

  if (params.expectedAttendees > hall.capacity) {
    throw new Error(
      `Expected attendees (${params.expectedAttendees}) exceeds ${hall.name} capacity (${hall.capacity}).`
    );
  }

  if (params.endTime <= params.startTime) {
    throw new Error('End time must be after start time.');
  }

  const openTime = hall.operatingHours?.open || '08:00';
  const closeTime = hall.operatingHours?.close || '22:00';
  if (params.startTime < openTime || params.endTime > closeTime) {
    throw new Error(
      `Requested hours (${params.startTime}–${params.endTime}) must fall within facility operating hours (${openTime}–${closeTime}).`
    );
  }

  const excludedSet = new Set(params.excludedDates || []);
  const generatedDates = generateRecurringDates(
    params.startDate,
    params.frequency,
    params.occurrences
  ).filter((d) => !excludedSet.has(d));

  if (generatedDates.length < 2) {
    throw new Error('A recurring booking schedule must include at least 2 active dates.');
  }

  const todayStr = getAppTodayDateString();
  const todayMs = Date.parse(`${todayStr}T00:00:00Z`);

  for (const dateStr of generatedDates) {
    if (!options?.allowPastDatesForTests) {
      if (dateStr < todayStr) {
        throw new Error(`Date ${dateStr} cannot be in the past.`);
      }
      const targetMs = Date.parse(`${dateStr}T00:00:00Z`);
      const diffDays = (targetMs - todayMs) / (1000 * 60 * 60 * 24);
      if (diffDays > MAX_ADVANCE_BOOKING_DAYS) {
        throw new Error(
          `Date ${dateStr} exceeds the maximum advance booking window of ${MAX_ADVANCE_BOOKING_DAYS} days.`
        );
      }
    }

    if (!options?.skipAvailabilityCheckOnSubmit) {
      const startUtc = zonedLocalToUtcDate(dateStr, params.startTime);
      const endUtc = zonedLocalToUtcDate(dateStr, params.endTime);
      const availability = await checkSlotAvailability(hall.id, startUtc, endUtc);
      if (!availability.isAvailable) {
        throw new Error(
          `Date ${dateStr} (${params.startTime}–${params.endTime}) is unavailable: ${availability.message}`
        );
      }
    }
  }

  const fee = calculateBookingFeeSummary(hall.hourlyRate, params.startTime, params.endTime);
  if (!fee) {
    throw new Error(`Invalid time range (${params.startTime}–${params.endTime}).`);
  }

  const seriesReference = `REC-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
  const freqLabel = formatRecurrenceLabel(params.frequency);
  const items: RecurringBookingItem[] = [];

  for (let i = 0; i < generatedDates.length; i++) {
    const dateStr = generatedDates[i];
    const occurrenceIndex = i + 1;

    const child = await createBookingRequest(
      {
        hallId: hall.id,
        requesterName: params.requesterName,
        requesterEmail: params.requesterEmail,
        requesterPhone: params.requesterPhone,
        requesterOrg: params.requesterOrg || '',
        eventName: `${params.eventName.trim()} [${seriesReference} #${occurrenceIndex}/${generatedDates.length}]`,
        eventType: params.eventType as Parameters<typeof createBookingRequest>[0]['eventType'],
        expectedAttendees: params.expectedAttendees,
        bookingDate: dateStr,
        startTime: params.startTime,
        endTime: params.endTime,
        specialRequests: [
          `Recurring ${freqLabel} Series ${seriesReference} (Occurrence ${occurrenceIndex} of ${generatedDates.length})`,
          params.specialRequests?.trim() || '',
        ]
          .filter(Boolean)
          .join(' — '),
        agreeToTerms: true as const,
        marketingOptIn: Boolean(params.marketingOptIn),
        allowDuplicateBooking: true,
        equipmentRequests: [],
        documents: (params.documents || []) as Parameters<typeof createBookingRequest>[0]['documents'],
      },
      params.userId || null
    );

    items.push({
      bookingId: child.id,
      referenceNumber: child.referenceNumber,
      occurrenceIndex,
      bookingDate: dateStr,
      startTime: params.startTime,
      endTime: params.endTime,
      durationHours: fee.durationHours,
      baseRentalFee: fee.baseRentalFee,
      securityDeposit: fee.securityDeposit,
      estimatedTotal: fee.estimatedTotalDueOnApproval,
      status: child.status,
    });
  }

  const totalBaseRentalFee = items.reduce((sum, it) => sum + it.baseRentalFee, 0);
  const totalSecurityDeposit = items.reduce((sum, it) => sum + it.securityDeposit, 0);
  const combinedEstimatedTotal = items.reduce((sum, it) => sum + it.estimatedTotal, 0);
  const nowIso = new Date().toISOString();

  const series: RecurringBookingSeries = {
    id: `rec-${Date.now().toString(36)}-${Math.floor(1000 + Math.random() * 9000)}`,
    seriesReference,
    userId: toNullableUuid(params.userId),
    hallId: hall.id,
    hallName: hall.name,
    requesterName: params.requesterName.trim(),
    requesterEmail: params.requesterEmail.trim(),
    requesterPhone: params.requesterPhone.trim(),
    requesterOrg: params.requesterOrg?.trim() || undefined,
    eventName: params.eventName.trim(),
    eventType: params.eventType,
    expectedAttendees: params.expectedAttendees,
    frequency: params.frequency,
    startDate: generatedDates[0],
    startTime: params.startTime,
    endTime: params.endTime,
    occurrences: items.length,
    specialRequests: params.specialRequests?.trim() || undefined,
    items,
    totalBaseRentalFee,
    totalSecurityDeposit,
    combinedEstimatedTotal,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  if (isSupabaseConfigured()) {
    const adminClient = createAdminClient();
    if (adminClient) {
      const { error } = await adminClient.from('recurring_booking_groups').insert({
        id: series.id,
        series_reference: series.seriesReference,
        user_id: series.userId,
        hall_id: series.hallId,
        hall_name: series.hallName,
        requester_name: series.requesterName,
        requester_email: series.requesterEmail,
        requester_phone: series.requesterPhone,
        requester_org: series.requesterOrg || null,
        event_name: series.eventName,
        event_type: series.eventType,
        expected_attendees: series.expectedAttendees,
        frequency: series.frequency,
        start_date: series.startDate,
        start_time: series.startTime,
        end_time: series.endTime,
        occurrences: series.occurrences,
        special_requests: series.specialRequests || null,
        items: series.items,
        total_base_rental_fee: series.totalBaseRentalFee,
        total_security_deposit: series.totalSecurityDeposit,
        combined_estimated_total: series.combinedEstimatedTotal,
        created_at: series.createdAt,
        updated_at: series.updatedAt,
      });
      if (error && !isMissingTableError(error)) {
        console.error('Recurring booking insert error:', error);
      }
    }
  }

  await bookingStore.recordAuditEvent({
    actorId: series.userId,
    actorEmail: series.requesterEmail,
    action: 'RECURRING_BOOKING_CREATED',
    entityType: 'RecurringBooking',
    entityId: series.id,
    summary: `Submitted ${freqLabel.toLowerCase()} recurring schedule ${series.seriesReference} (${items.length} dates at ${hall.name})`,
    metadata: { recurringSeries: series },
  });

  return series;
}

export async function getRecurringSeriesByReference(
  seriesReference: string
): Promise<RecurringBookingSeries | null> {
  const refUpper = seriesReference.trim().toUpperCase();
  let series: RecurringBookingSeries | null = null;

  if (isSupabaseConfigured()) {
    const adminClient = createAdminClient();
    if (adminClient) {
      const { data, error } = await adminClient
        .from('recurring_booking_groups')
        .select('*')
        .eq('series_reference', refUpper)
        .maybeSingle();
      if (!error && data) {
        series = mapRecurringRow(data as unknown as DatabaseRecurringBookingRow);
      } else if (error && !isMissingTableError(error)) {
        console.error('Recurring booking fetch error:', error);
      }
    }
  }

  if (!series) {
    const fromAudit = await reconstructRecurringSeriesFromAuditLogs();
    series = fromAudit.find((s) => s.seriesReference.toUpperCase() === refUpper) || null;
  }

  if (!series) return null;
  return hydrateLiveItemStatuses(series);
}

export async function getRecurringSeriesById(
  seriesId: string
): Promise<RecurringBookingSeries | null> {
  let series: RecurringBookingSeries | null = null;

  if (isSupabaseConfigured()) {
    const adminClient = createAdminClient();
    if (adminClient) {
      const { data, error } = await adminClient
        .from('recurring_booking_groups')
        .select('*')
        .eq('id', seriesId)
        .maybeSingle();
      if (!error && data) {
        series = mapRecurringRow(data as unknown as DatabaseRecurringBookingRow);
      } else if (error && !isMissingTableError(error)) {
        console.error('Recurring booking fetch by id error:', error);
      }
    }
  }

  if (!series) {
    const fromAudit = await reconstructRecurringSeriesFromAuditLogs();
    series = fromAudit.find((s) => s.id === seriesId) || null;
  }

  if (!series) return null;
  return hydrateLiveItemStatuses(series);
}

export async function getAllRecurringSeries(): Promise<RecurringBookingSeries[]> {
  let list: RecurringBookingSeries[] = [];

  if (isSupabaseConfigured()) {
    const adminClient = createAdminClient();
    if (adminClient) {
      const { data, error } = await adminClient
        .from('recurring_booking_groups')
        .select('*')
        .order('created_at', { ascending: false });
      if (!error && data) {
        list = (data as unknown as DatabaseRecurringBookingRow[]).map(mapRecurringRow);
      } else if (error && !isMissingTableError(error)) {
        console.error('Recurring bookings list error:', error);
      }
    }
  }

  if (list.length === 0) {
    list = await reconstructRecurringSeriesFromAuditLogs();
  }

  return Promise.all(list.map(hydrateLiveItemStatuses));
}

export async function checkRecurringSeriesConflicts(seriesId: string): Promise<{
  series: RecurringBookingSeries;
  conflicts: RecurringBookingConflictInfo[];
  hasConflicts: boolean;
  pendingCount: number;
  conflictingPendingCount: number;
} | null> {
  const series = await getRecurringSeriesById(seriesId);
  if (!series) return null;

  const conflicts: RecurringBookingConflictInfo[] = await Promise.all(
    series.items.map(async (item) => {
      const startUtc = zonedLocalToUtcDate(item.bookingDate, item.startTime);
      const endUtc = zonedLocalToUtcDate(item.bookingDate, item.endTime);
      const availability = await checkSlotAvailability(series.hallId, startUtc, endUtc);

      // Exclude this occurrence's own booking if it is already APPROVED
      const otherBookings = availability.conflictingBookings.filter(
        (b) => b.id !== item.bookingId
      );
      const otherMaintenance = availability.conflictingMaintenance;
      const isAvailable = otherBookings.length === 0 && otherMaintenance.length === 0;

      const conflictMessage = isAvailable
        ? undefined
        : otherBookings.length > 0
        ? `Overlaps with approved booking ${otherBookings[0].referenceNumber} (${otherBookings[0].eventName})`
        : `Overlaps with maintenance window: ${otherMaintenance[0].title}`;

      return {
        bookingId: item.bookingId,
        referenceNumber: item.referenceNumber,
        occurrenceIndex: item.occurrenceIndex,
        bookingDate: item.bookingDate,
        startTime: item.startTime,
        endTime: item.endTime,
        status: (item.status || 'PENDING') as BookingStatus,
        isAvailable,
        conflictMessage,
        conflictingBookings: otherBookings.map((b) => ({
          id: b.id,
          referenceNumber: b.referenceNumber,
          eventName: b.eventName,
          startTime: b.startTime,
          endTime: b.endTime,
        })),
        conflictingMaintenance: otherMaintenance.map((m) => ({
          id: m.id,
          title: m.title,
          startTime: m.startTime,
          endTime: m.endTime,
        })),
      };
    })
  );

  const pendingConflicts = conflicts.filter((c) => c.status === 'PENDING' && !c.isAvailable);

  return {
    series,
    conflicts,
    hasConflicts: conflicts.some((c) => !c.isAvailable),
    pendingCount: conflicts.filter((c) => c.status === 'PENDING').length,
    conflictingPendingCount: pendingConflicts.length,
  };
}

export async function approveRecurringSeries(params: {
  seriesId: string;
  actorEmail: string;
  actorId?: string | null;
  decisionNotes?: string;
  skipConflicts?: boolean;
}): Promise<{
  success: boolean;
  error?: string;
  series?: RecurringBookingSeries;
  approvedDates: string[];
  skippedDates: Array<{ bookingDate: string; referenceNumber: string; reason: string }>;
  failedDates: Array<{ bookingDate: string; referenceNumber: string; reason: string }>;
  conflictingDates?: RecurringBookingConflictInfo[];
}> {
  const check = await checkRecurringSeriesConflicts(params.seriesId);
  if (!check) {
    return {
      success: false,
      error: 'Recurring booking series not found.',
      approvedDates: [],
      skippedDates: [],
      failedDates: [],
    };
  }

  const pendingItems = check.conflicts.filter((c) => c.status === 'PENDING');
  if (pendingItems.length === 0) {
    return {
      success: false,
      error: 'No pending dates remain in this recurring series.',
      series: check.series,
      approvedDates: [],
      skippedDates: [],
      failedDates: [],
    };
  }

  const conflictingPending = pendingItems.filter((c) => !c.isAvailable);
  if (!params.skipConflicts && conflictingPending.length > 0) {
    return {
      success: false,
      error: `Cannot approve entire recurring series: ${conflictingPending.length} requested date(s) have scheduling conflicts (${conflictingPending
        .map((c) => c.bookingDate)
        .join(', ')}).`,
      series: check.series,
      approvedDates: [],
      skippedDates: [],
      failedDates: [],
      conflictingDates: conflictingPending,
    };
  }

  const notes =
    params.decisionNotes?.trim() ||
    `Approved as part of recurring schedule ${check.series.seriesReference}.`;

  const approvedDates: string[] = [];
  const skippedDates: Array<{ bookingDate: string; referenceNumber: string; reason: string }> = [];
  const failedDates: Array<{ bookingDate: string; referenceNumber: string; reason: string }> = [];

  for (const item of pendingItems) {
    if (!item.isAvailable) {
      skippedDates.push({
        bookingDate: item.bookingDate,
        referenceNumber: item.referenceNumber,
        reason: item.conflictMessage || 'Scheduling conflict detected',
      });
      continue;
    }

    const res = await approveBookingWithConcurrencyCheck(
      item.bookingId,
      params.actorEmail,
      notes,
      params.actorId
    );
    if (res.success) {
      approvedDates.push(item.bookingDate);
    } else {
      failedDates.push({
        bookingDate: item.bookingDate,
        referenceNumber: item.referenceNumber,
        reason: res.error || 'Conflict detected during approval',
      });
    }
  }

  const updatedSeries = await getRecurringSeriesById(params.seriesId);

  await bookingStore.recordAuditEvent({
    actorId: params.actorId || null,
    actorEmail: params.actorEmail,
    action: 'RECURRING_SERIES_APPROVED',
    entityType: 'RecurringBooking',
    entityId: check.series.id,
    summary: `Reviewed recurring series ${check.series.seriesReference}: ${approvedDates.length} approved, ${skippedDates.length} skipped, ${failedDates.length} failed`,
    metadata: {
      seriesReference: check.series.seriesReference,
      approvedDates,
      skippedDates,
      failedDates,
    },
  });

  return {
    success: approvedDates.length > 0,
    error:
      approvedDates.length === 0
        ? 'No dates could be approved due to scheduling conflicts.'
        : undefined,
    series: updatedSeries || check.series,
    approvedDates,
    skippedDates,
    failedDates,
  };
}

export async function rejectRecurringSeries(params: {
  seriesId: string;
  actorEmail: string;
  actorId?: string | null;
  decisionNotes: string;
}): Promise<{
  success: boolean;
  error?: string;
  series?: RecurringBookingSeries;
  rejectedCount: number;
}> {
  const series = await getRecurringSeriesById(params.seriesId);
  if (!series) {
    return { success: false, error: 'Recurring booking series not found.', rejectedCount: 0 };
  }

  const pendingItems = series.items.filter((it) => (it.status || 'PENDING') === 'PENDING');
  if (pendingItems.length === 0) {
    return {
      success: false,
      error: 'No pending dates remain in this recurring series.',
      series,
      rejectedCount: 0,
    };
  }

  let rejectedCount = 0;
  for (const item of pendingItems) {
    const res = await rejectBooking(
      item.bookingId,
      params.actorEmail,
      params.decisionNotes,
      params.actorId
    );
    if (res.success) {
      rejectedCount++;
    }
  }

  const updatedSeries = await getRecurringSeriesById(params.seriesId);

  await bookingStore.recordAuditEvent({
    actorId: params.actorId || null,
    actorEmail: params.actorEmail,
    action: 'RECURRING_SERIES_REJECTED',
    entityType: 'RecurringBooking',
    entityId: series.id,
    summary: `Declined ${rejectedCount} pending date(s) in recurring series ${series.seriesReference}`,
    metadata: {
      seriesReference: series.seriesReference,
      decisionNotes: params.decisionNotes,
      rejectedCount,
    },
  });

  return {
    success: true,
    series: updatedSeries || series,
    rejectedCount,
  };
}
