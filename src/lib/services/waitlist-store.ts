import { WaitlistEntry, WaitlistStatus } from '@/types';
import { createAdminClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { bookingStore } from '@/lib/services/booking-store';
import { getHallById } from '@/lib/services/hall-service';
import { getSystemSettings } from '@/lib/services/settings-store';
import { checkSlotAvailability } from '@/lib/services/availability-service';
import { APP_TIMEZONE } from '@/lib/config/site-config';
import { zonedLocalToUtcDate } from '@/lib/utils/timezone';
import { notifyCustomerWaitlistSlotOpen } from '@/lib/services/in-app-notification-service';

export const WAITLIST_CLAIM_WINDOW_HOURS = 4;

function format24HourHHMMInAppTz(iso: string): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: APP_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(new Date(iso));
  const hour = parts.find((p) => p.type === 'hour')?.value || '00';
  const minute = parts.find((p) => p.type === 'minute')?.value || '00';
  return `${hour === '24' ? '00' : hour}:${minute}`;
}

interface DatabaseWaitlistRow {
  id: string;
  hall_id: string;
  hall_name: string;
  user_id: string | null;
  requester_name: string;
  requester_email: string;
  requester_phone: string;
  expected_attendees?: number | null;
  booking_date: string;
  start_time: string;
  end_time: string;
  status: WaitlistStatus;
  notified_at: string | null;
  expires_at: string | null;
  created_at: string;
  updated_at: string;
}

function mapWaitlistRow(row: DatabaseWaitlistRow): WaitlistEntry {
  return {
    id: row.id,
    hallId: row.hall_id,
    hallName: row.hall_name,
    userId: row.user_id,
    requesterName: row.requester_name,
    requesterEmail: row.requester_email,
    requesterPhone: row.requester_phone,
    expectedAttendees:
      typeof row.expected_attendees === 'number' ? row.expected_attendees : null,
    bookingDate: row.booking_date,
    startTime: row.start_time,
    endTime: row.end_time,
    status: row.status,
    notifiedAt: row.notified_at,
    expiresAt: row.expires_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function isMissingTableError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === '42P01' ||
    error.code === 'PGRST205' ||
    Boolean(error.message?.includes('booking_waitlist'))
  );
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
function toNullableUuid(value?: string | null): string | null {
  return value && UUID_REGEX.test(value) ? value : null;
}

async function reconstructWaitlistFromAuditLogs(): Promise<WaitlistEntry[]> {
  const events = await bookingStore.getAuditEvents();
  const ordered = [...events].sort(
    (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
  );
  const map = new Map<string, WaitlistEntry>();
  for (const ev of ordered) {
    if (ev.entityType !== 'Waitlist') continue;
    const entry = ev.metadata?.waitlistEntry as WaitlistEntry | undefined;
    if (entry && entry.id) {
      map.set(entry.id, entry);
    }
  }
  return Array.from(map.values()).sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
  );
}

export async function getAllWaitlistEntries(): Promise<WaitlistEntry[]> {
  if (isSupabaseConfigured()) {
    const adminClient = createAdminClient();
    if (adminClient) {
      const { data, error } = await adminClient
        .from('booking_waitlist')
        .select('*')
        .order('created_at', { ascending: true });
      if (!error && data) {
        return (data as unknown as DatabaseWaitlistRow[]).map(mapWaitlistRow);
      }
      if (error && !isMissingTableError(error)) {
        console.error('Waitlist fetch error:', error);
      }
    }
  }
  return reconstructWaitlistFromAuditLogs();
}

async function persistWaitlistEntry(
  entry: WaitlistEntry,
  auditAction: string,
  summary: string
): Promise<WaitlistEntry> {
  if (isSupabaseConfigured()) {
    const adminClient = createAdminClient();
    if (adminClient) {
      const baseRow = {
        id: entry.id,
        hall_id: entry.hallId,
        hall_name: entry.hallName,
        user_id: toNullableUuid(entry.userId),
        requester_name: entry.requesterName,
        requester_email: entry.requesterEmail,
        requester_phone: entry.requesterPhone,
        booking_date: entry.bookingDate,
        start_time: entry.startTime,
        end_time: entry.endTime,
        status: entry.status,
        notified_at: entry.notifiedAt || null,
        expires_at: entry.expiresAt || null,
        created_at: entry.createdAt,
        updated_at: entry.updatedAt,
      };
      const fullRow = {
        ...baseRow,
        expected_attendees: entry.expectedAttendees ?? null,
      };

      let { data, error } = await adminClient
        .from('booking_waitlist')
        .upsert(fullRow, { onConflict: 'id' })
        .select('*')
        .single();

      if (
        error &&
        (error.code === 'PGRST204' ||
          error.code === '42703' ||
          /expected_attendees|column|schema cache/i.test(error.message || ''))
      ) {
        const fallback = await adminClient
          .from('booking_waitlist')
          .upsert(baseRow, { onConflict: 'id' })
          .select('*')
          .single();
        data = fallback.data;
        error = fallback.error;
      }

      if (!error && data) {
        const mapped = mapWaitlistRow(data as unknown as DatabaseWaitlistRow);
        await bookingStore.recordAuditEvent({
          actorId: toNullableUuid(entry.userId),
          actorEmail: entry.requesterEmail,
          action: auditAction,
          entityType: 'Waitlist',
          entityId: mapped.id,
          summary,
          metadata: { waitlistEntry: mapped },
        });
        return mapped;
      }
    }
  }

  await bookingStore.recordAuditEvent({
    actorId: toNullableUuid(entry.userId),
    actorEmail: entry.requesterEmail,
    action: auditAction,
    entityType: 'Waitlist',
    entityId: entry.id,
    summary,
    metadata: { waitlistEntry: entry },
  });
  return entry;
}

export async function joinWaitlist(params: {
  hallId: string;
  userId?: string | null;
  requesterName: string;
  requesterEmail: string;
  requesterPhone: string;
  expectedAttendees?: number | null;
  bookingDate: string;
  startTime: string;
  endTime: string;
}): Promise<{ entry: WaitlistEntry; position: number; alreadyWaiting: boolean }> {
  const hall = await getHallById(params.hallId);
  const hallName = hall?.name || 'Community Hall';
  const emailLower = params.requesterEmail.trim().toLowerCase();

  const all = await getAllWaitlistEntries();
  const matchingSlot = all.filter(
    (w) =>
      w.hallId === params.hallId &&
      w.bookingDate === params.bookingDate &&
      (w.status === 'WAITING' || w.status === 'NOTIFIED')
  );

  const existing = matchingSlot.find(
    (w) =>
      w.requesterEmail.toLowerCase() === emailLower &&
      w.startTime === params.startTime &&
      w.endTime === params.endTime
  );
  if (existing) {
    const pos = matchingSlot.findIndex((w) => w.id === existing.id) + 1;
    return { entry: existing, position: pos, alreadyWaiting: true };
  }

  const nowIso = new Date().toISOString();
  const entry: WaitlistEntry = {
    id: `wl-${Date.now().toString(36)}-${Math.floor(1000 + Math.random() * 9000)}`,
    hallId: params.hallId,
    hallName,
    userId: toNullableUuid(params.userId),
    requesterName: params.requesterName.trim(),
    requesterEmail: emailLower,
    requesterPhone: params.requesterPhone.trim(),
    expectedAttendees:
      typeof params.expectedAttendees === 'number' && params.expectedAttendees > 0
        ? params.expectedAttendees
        : null,
    bookingDate: params.bookingDate,
    startTime: params.startTime,
    endTime: params.endTime,
    status: 'WAITING',
    notifiedAt: null,
    expiresAt: null,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const saved = await persistWaitlistEntry(
    entry,
    'WAITLIST_JOINED',
    `${entry.requesterEmail} joined waitlist for ${hallName} on ${entry.bookingDate} (${entry.startTime}–${entry.endTime})`
  );

  return {
    entry: saved,
    position: matchingSlot.length + 1,
    alreadyWaiting: false,
  };
}

export async function getWaitlistForUser(
  userId: string,
  userEmail?: string | null
): Promise<WaitlistEntry[]> {
  const all = await getAllWaitlistEntries();
  const nowMs = Date.now();
  return all
    .filter(
      (w) =>
        (w.userId && w.userId === userId) ||
        (userEmail && w.requesterEmail.toLowerCase() === userEmail.toLowerCase())
    )
    .map((w) =>
      w.status === 'NOTIFIED' && w.expiresAt && new Date(w.expiresAt).getTime() < nowMs
        ? { ...w, status: 'EXPIRED' as WaitlistStatus }
        : w
    )
    .reverse();
}

export async function notifyNextWaitlistForOpenedSlot(params: {
  hallId: string;
  startTimeIso: string;
  endTimeIso: string;
  responseWindowHours?: number;
}): Promise<WaitlistEntry | null> {
  const yyyyMmDd = new Intl.DateTimeFormat('en-CA', {
    timeZone: APP_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(params.startTimeIso));

  const openStartHHMM = format24HourHHMMInAppTz(params.startTimeIso);
  const openEndHHMM = format24HourHHMMInAppTz(params.endTimeIso);

  const all = await getAllWaitlistEntries();
  const nowMs = Date.now();

  // Expire any stale NOTIFIED entries first
  for (const w of all) {
    if (
      w.hallId === params.hallId &&
      w.bookingDate === yyyyMmDd &&
      w.status === 'NOTIFIED' &&
      w.expiresAt &&
      new Date(w.expiresAt).getTime() < nowMs
    ) {
      await persistWaitlistEntry(
        { ...w, status: 'EXPIRED', updatedAt: new Date().toISOString() },
        'WAITLIST_EXPIRED',
        `Waitlist claim window expired for ${w.requesterEmail} (${w.hallName} on ${w.bookingDate})`
      );
    }
  }

  // Find next eligible WAITING user whose requested slot is genuinely available
  const candidates = all.filter(
    (w) =>
      w.hallId === params.hallId &&
      w.bookingDate === yyyyMmDd &&
      w.status === 'WAITING' &&
      w.startTime < openEndHHMM &&
      w.endTime > openStartHHMM
  );

  let next: WaitlistEntry | null = null;
  for (const candidate of candidates) {
    const startDt = zonedLocalToUtcDate(candidate.bookingDate, candidate.startTime);
    const endDt = zonedLocalToUtcDate(candidate.bookingDate, candidate.endTime);
    const availability = await checkSlotAvailability(candidate.hallId, startDt, endDt);
    if (availability.isAvailable) {
      next = candidate;
      break;
    }
  }

  if (!next) {
    return null;
  }

  let claimWindowHours = params.responseWindowHours;
  if (typeof claimWindowHours !== 'number' || claimWindowHours <= 0) {
    const settings = await getSystemSettings().catch(() => null);
    claimWindowHours = settings?.waitlistClaimWindowHours || WAITLIST_CLAIM_WINDOW_HOURS;
  }

  const nowIso = new Date().toISOString();
  const expiresIso = new Date(
    Date.now() + claimWindowHours * 60 * 60 * 1000
  ).toISOString();

  const updated: WaitlistEntry = {
    ...next,
    status: 'NOTIFIED',
    notifiedAt: nowIso,
    expiresAt: expiresIso,
    updatedAt: nowIso,
  };

  const saved = await persistWaitlistEntry(
    updated,
    'WAITLIST_NOTIFIED',
    `Notified next waitlist user ${updated.requesterEmail} for ${updated.hallName} on ${updated.bookingDate} (${claimWindowHours}h window, expires ${expiresIso})`
  );
  await notifyCustomerWaitlistSlotOpen(saved).catch(() => undefined);
  return saved;
}

export async function claimWaitlistSlot(params: {
  waitlistId: string;
  userId?: string | null;
  requesterEmail?: string | null;
  eventName?: string;
  eventType?:
    | 'Community Meeting'
    | 'Cultural & Heritage Celebration'
    | 'Private Gathering / Banquet'
    | 'Civic / Non-profit Workshop'
    | 'Performance / Rehearsal'
    | 'Educational Seminar'
    | 'Other Civic Event';
  expectedAttendees?: number;
}): Promise<
  | { success: true; entry: WaitlistEntry; bookingId: string; referenceNumber: string }
  | { success: false; status: number; error: string }
> {
  const all = await getAllWaitlistEntries();
  const entry = all.find((w) => w.id === params.waitlistId);
  if (!entry) {
    return { success: false, status: 404, error: 'Waitlist entry not found.' };
  }

  const emailMatch =
    params.requesterEmail &&
    entry.requesterEmail.toLowerCase() === params.requesterEmail.trim().toLowerCase();
  const userMatch = params.userId && entry.userId && entry.userId === params.userId;
  if (!emailMatch && !userMatch) {
    return {
      success: false,
      status: 403,
      error: 'You do not have permission to claim this waitlist entry.',
    };
  }

  if (entry.status !== 'NOTIFIED') {
    return {
      success: false,
      status: 409,
      error: `Waitlist entry is currently ${entry.status} and cannot be claimed.`,
    };
  }

  const nowMs = Date.now();
  if (entry.expiresAt && new Date(entry.expiresAt).getTime() < nowMs) {
    await persistWaitlistEntry(
      { ...entry, status: 'EXPIRED', updatedAt: new Date().toISOString() },
      'WAITLIST_EXPIRED',
      `Waitlist claim window expired for ${entry.requesterEmail} (${entry.hallName} on ${entry.bookingDate})`
    );
    const startDt = zonedLocalToUtcDate(entry.bookingDate, entry.startTime);
    const endDt = zonedLocalToUtcDate(entry.bookingDate, entry.endTime);
    await notifyNextWaitlistForOpenedSlot({
      hallId: entry.hallId,
      startTimeIso: startDt.toISOString(),
      endTimeIso: endDt.toISOString(),
    }).catch(() => null);
    return {
      success: false,
      status: 410,
      error: 'Your waitlist response window has expired; the slot has been offered to the next eligible user.',
    };
  }

  // Recheck live availability before accepting the request
  const startDt = zonedLocalToUtcDate(entry.bookingDate, entry.startTime);
  const endDt = zonedLocalToUtcDate(entry.bookingDate, entry.endTime);
  const availability = await checkSlotAvailability(entry.hallId, startDt, endDt);
  if (!availability.isAvailable) {
    return {
      success: false,
      status: 409,
      error:
        availability.message ||
        'This time slot is no longer available and cannot be accepted.',
    };
  }

  const hall = await getHallById(entry.hallId);
  const booking = await bookingStore.createBookingRequest(
    {
      hallId: entry.hallId,
      requesterName: entry.requesterName,
      requesterEmail: entry.requesterEmail,
      requesterPhone: entry.requesterPhone || '0000000000',
      eventName: params.eventName?.trim() || `${entry.hallName} Reservation`,
      eventType: params.eventType || 'Community Meeting',
      expectedAttendees: Math.min(
        hall?.capacity || 50,
        Math.max(1, params.expectedAttendees || entry.expectedAttendees || 25)
      ),
      bookingDate: entry.bookingDate,
      startTime: entry.startTime,
      endTime: entry.endTime,
      agreeToTerms: true,
      marketingOptIn: false,
      allowDuplicateBooking: false,
      equipmentRequests: [],
      documents: [],
    },
    params.userId || entry.userId
  );

  const converted = await persistWaitlistEntry(
    {
      ...entry,
      status: 'CONVERTED',
      updatedAt: new Date().toISOString(),
    },
    'WAITLIST_CONVERTED',
    `Waitlist entry claimed and converted to booking ${booking.referenceNumber}`
  );

  return {
    success: true,
    entry: converted,
    bookingId: booking.id,
    referenceNumber: booking.referenceNumber,
  };
}

export async function markWaitlistConvertedIfMatching(params: {
  hallId: string;
  bookingDate: string;
  startTime: string;
  endTime: string;
  requesterEmail: string;
  userId?: string | null;
}): Promise<WaitlistEntry | null> {
  const emailLower = params.requesterEmail.trim().toLowerCase();
  const all = await getAllWaitlistEntries();
  const match = all.find(
    (w) =>
      w.hallId === params.hallId &&
      w.bookingDate === params.bookingDate &&
      (w.status === 'NOTIFIED' || w.status === 'WAITING') &&
      w.startTime < params.endTime &&
      w.endTime > params.startTime &&
      (w.requesterEmail.toLowerCase() === emailLower ||
        (params.userId && w.userId === params.userId))
  );

  if (!match) return null;

  return persistWaitlistEntry(
    {
      ...match,
      status: 'CONVERTED',
      updatedAt: new Date().toISOString(),
    },
    'WAITLIST_CONVERTED',
    `Waitlist entry converted to booking request by ${match.requesterEmail} for ${match.hallName} on ${match.bookingDate}`
  );
}

export async function cancelWaitlistEntry(params: {
  id: string;
  userId: string;
  userEmail?: string | null;
}): Promise<{ cancelled: WaitlistEntry; wasNotified: boolean } | null> {
  const all = await getAllWaitlistEntries();
  const target = all.find((w) => w.id === params.id);
  if (!target) return null;

  const emailMatches =
    params.userEmail &&
    target.requesterEmail.toLowerCase() === params.userEmail.trim().toLowerCase();
  const userMatches = target.userId && target.userId === params.userId;

  if (!emailMatches && !userMatches) {
    throw new Error('FORBIDDEN');
  }

  if (target.status !== 'WAITING' && target.status !== 'NOTIFIED') {
    return { cancelled: target, wasNotified: false };
  }

  const wasNotified = target.status === 'NOTIFIED';
  const saved = await persistWaitlistEntry(
    {
      ...target,
      status: 'CANCELLED',
      updatedAt: new Date().toISOString(),
    },
    'WAITLIST_CANCELLED',
    `${target.requesterEmail} left waitlist for ${target.hallName} on ${target.bookingDate}`
  );

  return { cancelled: saved, wasNotified };
}
