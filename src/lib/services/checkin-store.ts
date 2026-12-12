import { Booking, BookingCheckInRecord, CheckInStatus, FollowUpTask } from '@/types';
import { createAdminClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import {
  bookingStore,
  getAllBookings,
  getBookingByReference,
} from '@/lib/services/booking-store';

interface DatabaseCheckInRow {
  booking_id: string;
  reference_number: string;
  hall_id: string;
  hall_name: string;
  event_name: string;
  requester_name: string;
  requester_email: string;
  start_time: string;
  end_time: string;
  status: CheckInStatus;
  checked_in_at: string | null;
  checked_in_by: string | null;
  check_in_notes: string | null;
  verified_via: 'REFERENCE' | 'QR_CODE' | 'LIST' | null;
  hall_inspected: boolean;
  inspected_at: string | null;
  inspected_by: string | null;
  inspection_summary: string | null;
  follow_up_tasks: FollowUpTask[] | null;
  updated_at: string;
}

function mapCheckInRow(row: DatabaseCheckInRow): BookingCheckInRecord {
  return {
    bookingId: row.booking_id,
    referenceNumber: row.reference_number,
    hallId: row.hall_id,
    hallName: row.hall_name,
    eventName: row.event_name,
    requesterName: row.requester_name,
    requesterEmail: row.requester_email,
    startTime: row.start_time,
    endTime: row.end_time,
    status: row.status,
    checkedInAt: row.checked_in_at,
    checkedInBy: row.checked_in_by,
    checkInNotes: row.check_in_notes,
    verifiedVia: row.verified_via || undefined,
    hallInspected: Boolean(row.hall_inspected),
    inspectedAt: row.inspected_at,
    inspectedBy: row.inspected_by,
    inspectionSummary: row.inspection_summary,
    followUpTasks: Array.isArray(row.follow_up_tasks) ? row.follow_up_tasks : [],
    updatedAt: row.updated_at,
  };
}

function isMissingTableError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === '42P01' ||
    error.code === 'PGRST205' ||
    Boolean(error.message?.includes('booking_checkins'))
  );
}

/**
 * Extracts a normalized booking reference from either a plain reference string,
 * a QR code JSON payload, a prefixed CIVICSPACES:<REF> string, or a tracking URL.
 */
export function parseBookingReferenceOrQr(rawInput: string): {
  referenceNumber: string;
  detectedVia: 'REFERENCE' | 'QR_CODE';
} {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { referenceNumber: '', detectedVia: 'REFERENCE' };
  }

  // 1. JSON payload from QR pass
  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    try {
      const parsed = JSON.parse(trimmed) as { ref?: string; referenceNumber?: string };
      const candidate = (parsed.referenceNumber || parsed.ref || '').trim().toUpperCase();
      if (candidate) {
        return { referenceNumber: candidate, detectedVia: 'QR_CODE' };
      }
    } catch {
      // Fall through to pattern matching
    }
  }

  // 2. URL containing ?ref=... or /track/...
  if (/^https?:\/\//i.test(trimmed) || trimmed.includes('?ref=')) {
    try {
      const url = trimmed.startsWith('http')
        ? new URL(trimmed)
        : new URL(`https://local.invalid/${trimmed.replace(/^\/+/, '')}`);
      const refParam = url.searchParams.get('ref');
      if (refParam) {
        return { referenceNumber: refParam.trim().toUpperCase(), detectedVia: 'QR_CODE' };
      }
    } catch {
      // Fall through
    }
  }

  // 3. Prefixed QR string e.g. CIVICSPACES:CHB-2026-1234
  const prefixMatch = trimmed.match(/^CIVICSPACES:([A-Z0-9-]+)$/i);
  if (prefixMatch?.[1]) {
    return { referenceNumber: prefixMatch[1].toUpperCase(), detectedVia: 'QR_CODE' };
  }

  // 4. Direct booking reference match inside arbitrary text
  const refMatch = trimmed.match(/\b(CHB-[A-Z0-9-]+)\b/i);
  if (refMatch?.[1]) {
    return {
      referenceNumber: refMatch[1].toUpperCase(),
      detectedVia: trimmed.length > refMatch[1].length + 2 ? 'QR_CODE' : 'REFERENCE',
    };
  }

  return { referenceNumber: trimmed.toUpperCase(), detectedVia: 'REFERENCE' };
}

async function reconstructCheckInsFromAuditLogs(): Promise<Map<string, BookingCheckInRecord>> {
  const events = await bookingStore.getAuditEvents();
  const ordered = [...events].sort(
    (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
  );
  const map = new Map<string, BookingCheckInRecord>();
  for (const ev of ordered) {
    if (ev.entityType !== 'CheckIn') continue;
    const rec = ev.metadata?.checkInRecord as BookingCheckInRecord | undefined;
    if (rec?.bookingId) {
      map.set(rec.bookingId, rec);
    }
  }
  return map;
}

async function getAllCheckInRecordsMap(): Promise<Map<string, BookingCheckInRecord>> {
  if (isSupabaseConfigured()) {
    const adminClient = createAdminClient();
    if (adminClient) {
      const { data, error } = await adminClient.from('booking_checkins').select('*');
      if (!error && data) {
        const map = new Map<string, BookingCheckInRecord>();
        for (const row of data as unknown as DatabaseCheckInRow[]) {
          const mapped = mapCheckInRow(row);
          map.set(mapped.bookingId, mapped);
        }
        return map;
      }
      if (error && !isMissingTableError(error)) {
        console.error('Check-in fetch error:', error);
      }
    }
  }
  return reconstructCheckInsFromAuditLogs();
}

function buildDefaultCheckInRecord(booking: Booking): BookingCheckInRecord {
  return {
    bookingId: booking.id,
    referenceNumber: booking.referenceNumber,
    hallId: booking.hallId,
    hallName: booking.hallName || 'Community Hall',
    eventName: booking.eventName,
    requesterName: booking.requesterName,
    requesterEmail: booking.requesterEmail,
    startTime: booking.startTime,
    endTime: booking.endTime,
    status: 'NOT_CHECKED_IN',
    checkedInAt: null,
    checkedInBy: null,
    checkInNotes: null,
    hallInspected: false,
    inspectedAt: null,
    inspectedBy: null,
    inspectionSummary: null,
    followUpTasks: [],
    updatedAt: booking.updatedAt,
  };
}

async function persistCheckInRecord(
  record: BookingCheckInRecord,
  auditAction: string,
  staffEmail: string,
  summary: string
): Promise<BookingCheckInRecord> {
  if (isSupabaseConfigured()) {
    const adminClient = createAdminClient();
    if (adminClient) {
      const { data, error } = await adminClient
        .from('booking_checkins')
        .upsert(
          {
            booking_id: record.bookingId,
            reference_number: record.referenceNumber,
            hall_id: record.hallId,
            hall_name: record.hallName,
            event_name: record.eventName,
            requester_name: record.requesterName,
            requester_email: record.requesterEmail,
            start_time: record.startTime,
            end_time: record.endTime,
            status: record.status,
            checked_in_at: record.checkedInAt || null,
            checked_in_by: record.checkedInBy || null,
            check_in_notes: record.checkInNotes || null,
            verified_via: record.verifiedVia || null,
            hall_inspected: record.hallInspected,
            inspected_at: record.inspectedAt || null,
            inspected_by: record.inspectedBy || null,
            inspection_summary: record.inspectionSummary || null,
            follow_up_tasks: record.followUpTasks,
            updated_at: record.updatedAt,
          },
          { onConflict: 'booking_id' }
        )
        .select('*')
        .single();

      if (!error && data) {
        const mapped = mapCheckInRow(data as unknown as DatabaseCheckInRow);
        await bookingStore.recordAuditEvent({
          actorEmail: staffEmail,
          action: auditAction,
          entityType: 'CheckIn',
          entityId: mapped.bookingId,
          summary,
          metadata: { checkInRecord: mapped },
        });
        return mapped;
      }
    }
  }

  await bookingStore.recordAuditEvent({
    actorEmail: staffEmail,
    action: auditAction,
    entityType: 'CheckIn',
    entityId: record.bookingId,
    summary,
    metadata: { checkInRecord: record },
  });
  return record;
}

export async function listApprovedBookingsWithCheckIn(): Promise<
  Array<{ booking: Booking; checkIn: BookingCheckInRecord }>
> {
  const [approved, checkInMap] = await Promise.all([
    getAllBookings('APPROVED'),
    getAllCheckInRecordsMap(),
  ]);

  return approved
    .map((booking) => ({
      booking,
      checkIn: checkInMap.get(booking.id) || buildDefaultCheckInRecord(booking),
    }))
    .sort((a, b) => new Date(a.booking.startTime).getTime() - new Date(b.booking.startTime).getTime());
}

export async function lookupBookingForCheckIn(rawQuery: string): Promise<{
  booking: Booking;
  checkIn: BookingCheckInRecord;
  detectedVia: 'REFERENCE' | 'QR_CODE';
} | null> {
  const { referenceNumber, detectedVia } = parseBookingReferenceOrQr(rawQuery);
  if (!referenceNumber) return null;

  const booking = await getBookingByReference(referenceNumber);
  if (!booking) return null;

  const map = await getAllCheckInRecordsMap();
  const checkIn = map.get(booking.id) || buildDefaultCheckInRecord(booking);

  return { booking, checkIn, detectedVia };
}

export async function markBookingCheckedIn(params: {
  referenceNumber: string;
  verifiedVia: 'REFERENCE' | 'QR_CODE' | 'LIST';
  staffEmail: string;
  notes?: string;
}): Promise<BookingCheckInRecord> {
  const booking = await getBookingByReference(params.referenceNumber);
  if (!booking) {
    throw new Error('Booking reference not found.');
  }
  if (booking.status !== 'APPROVED') {
    throw new Error(`Cannot check in: booking status is ${booking.status} (must be APPROVED).`);
  }

  const map = await getAllCheckInRecordsMap();
  const existing = map.get(booking.id) || buildDefaultCheckInRecord(booking);
  const nowIso = new Date().toISOString();

  const updated: BookingCheckInRecord = {
    ...existing,
    status: existing.status === 'COMPLETED' ? 'COMPLETED' : 'CHECKED_IN',
    checkedInAt: existing.checkedInAt || nowIso,
    checkedInBy: existing.checkedInBy || params.staffEmail,
    checkInNotes: params.notes?.trim() || existing.checkInNotes || null,
    verifiedVia: params.verifiedVia,
    updatedAt: nowIso,
  };

  return persistCheckInRecord(
    updated,
    'BOOKING_CHECKED_IN',
    params.staffEmail,
    `Verified and checked in ${booking.referenceNumber} (${booking.hallName || 'Hall'}) via ${params.verifiedVia}`
  );
}

export async function completeEventAndInspect(params: {
  referenceNumber: string;
  staffEmail: string;
  hallInspected: boolean;
  inspectionSummary?: string;
  followUpTasks: FollowUpTask[];
}): Promise<BookingCheckInRecord> {
  const booking = await getBookingByReference(params.referenceNumber);
  if (!booking) {
    throw new Error('Booking reference not found.');
  }
  if (booking.status !== 'APPROVED') {
    throw new Error(`Cannot complete event: booking status is ${booking.status}.`);
  }

  const map = await getAllCheckInRecordsMap();
  const existing = map.get(booking.id) || buildDefaultCheckInRecord(booking);
  const nowIso = new Date().toISOString();

  const updated: BookingCheckInRecord = {
    ...existing,
    status: 'COMPLETED',
    checkedInAt: existing.checkedInAt || nowIso,
    checkedInBy: existing.checkedInBy || params.staffEmail,
    hallInspected: params.hallInspected,
    inspectedAt: params.hallInspected ? existing.inspectedAt || nowIso : null,
    inspectedBy: params.hallInspected ? params.staffEmail : null,
    inspectionSummary: params.inspectionSummary?.trim() || null,
    followUpTasks: params.followUpTasks,
    updatedAt: nowIso,
  };

  return persistCheckInRecord(
    updated,
    'EVENT_COMPLETED_INSPECTED',
    params.staffEmail,
    `Completed event ${booking.referenceNumber}; hall inspected=${params.hallInspected}; follow-up tasks=${params.followUpTasks.length}`
  );
}

export async function toggleFollowUpTask(params: {
  referenceNumber: string;
  taskId: string;
  completed: boolean;
  staffEmail: string;
}): Promise<BookingCheckInRecord> {
  const booking = await getBookingByReference(params.referenceNumber);
  if (!booking) {
    throw new Error('Booking reference not found.');
  }

  const map = await getAllCheckInRecordsMap();
  const existing = map.get(booking.id);
  if (!existing) {
    throw new Error('Check-in record not found.');
  }

  const nowIso = new Date().toISOString();
  const nextTasks = existing.followUpTasks.map((t) =>
    t.id === params.taskId
      ? { ...t, completed: params.completed, completedAt: params.completed ? nowIso : null }
      : t
  );

  const updated: BookingCheckInRecord = {
    ...existing,
    followUpTasks: nextTasks,
    updatedAt: nowIso,
  };

  return persistCheckInRecord(
    updated,
    'FOLLOWUP_TASK_UPDATED',
    params.staffEmail,
    `Updated follow-up task on ${booking.referenceNumber} (completed=${params.completed})`
  );
}
