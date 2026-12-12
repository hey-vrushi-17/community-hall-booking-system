import { WaitlistEntry, WaitlistStatus } from '@/types';
import { createAdminClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { bookingStore } from '@/lib/services/booking-store';
import { getHallById } from '@/lib/services/hall-service';
import { formatDateInAppTz, formatTimeInAppTz } from '@/lib/utils/timezone';

export const WAITLIST_CLAIM_WINDOW_HOURS = 4;

interface DatabaseWaitlistRow {
  id: string;
  hall_id: string;
  hall_name: string;
  user_id: string | null;
  requester_name: string;
  requester_email: string;
  requester_phone: string;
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
      const { data, error } = await adminClient
        .from('booking_waitlist')
        .upsert(
          {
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
          },
          { onConflict: 'id' }
        )
        .select('*')
        .single();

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
      w.status === 'WAITING'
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
}): Promise<WaitlistEntry | null> {
  const localDate = formatDateInAppTz(params.startTimeIso, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  // formatDateInAppTz with en-US may return MM/DD/YYYY; parse YYYY-MM-DD in Asia/Kolkata safely
  const yyyyMmDd = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(params.startTimeIso));

  const openStartHHMM = formatTimeInAppTz(params.startTimeIso);
  const openEndHHMM = formatTimeInAppTz(params.endTimeIso);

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

  const next = all.find(
    (w) =>
      w.hallId === params.hallId &&
      w.bookingDate === yyyyMmDd &&
      w.status === 'WAITING' &&
      w.startTime < openEndHHMM &&
      w.endTime > openStartHHMM
  );

  if (!next) {
    void localDate;
    return null;
  }

  const nowIso = new Date().toISOString();
  const expiresIso = new Date(
    Date.now() + WAITLIST_CLAIM_WINDOW_HOURS * 60 * 60 * 1000
  ).toISOString();

  const updated: WaitlistEntry = {
    ...next,
    status: 'NOTIFIED',
    notifiedAt: nowIso,
    expiresAt: expiresIso,
    updatedAt: nowIso,
  };

  return persistWaitlistEntry(
    updated,
    'WAITLIST_NOTIFIED',
    `Notified next waitlist user ${updated.requesterEmail} for ${updated.hallName} on ${updated.bookingDate} (expires ${expiresIso})`
  );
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
