import { Booking, EventFeedback } from '@/types';
import { createAdminClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { bookingStore, getBookingByReference } from '@/lib/services/booking-store';
import { listApprovedBookingsWithCheckIn } from '@/lib/services/checkin-store';

interface DatabaseFeedbackRow {
  id: string;
  booking_id: string;
  reference_number: string;
  hall_id: string;
  hall_name: string;
  event_name: string;
  user_id: string | null;
  requester_name: string;
  requester_email: string;
  cleanliness_rating: number;
  accessibility_rating: number;
  facilities_rating: number;
  booking_process_rating: number;
  overall_rating: number;
  comments: string | null;
  admin_response: string | null;
  responded_by: string | null;
  responded_at: string | null;
  created_at: string;
  updated_at: string;
}

function mapFeedbackRow(row: DatabaseFeedbackRow): EventFeedback {
  return {
    id: row.id,
    bookingId: row.booking_id,
    referenceNumber: row.reference_number,
    hallId: row.hall_id,
    hallName: row.hall_name,
    eventName: row.event_name,
    userId: row.user_id,
    requesterName: row.requester_name,
    requesterEmail: row.requester_email,
    cleanlinessRating: Number(row.cleanliness_rating),
    accessibilityRating: Number(row.accessibility_rating),
    facilitiesRating: Number(row.facilities_rating),
    bookingProcessRating: Number(row.booking_process_rating),
    overallRating: Number(row.overall_rating),
    comments: row.comments,
    adminResponse: row.admin_response,
    respondedBy: row.responded_by,
    respondedAt: row.responded_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function isMissingTableError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === '42P01' ||
    error.code === 'PGRST205' ||
    Boolean(error.message?.includes('event_feedback'))
  );
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
function toNullableUuid(value?: string | null): string | null {
  return value && UUID_REGEX.test(value) ? value : null;
}

async function reconstructFeedbackFromAuditLogs(): Promise<EventFeedback[]> {
  const events = await bookingStore.getAuditEvents();
  const ordered = [...events].sort(
    (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
  );
  const map = new Map<string, EventFeedback>();
  for (const ev of ordered) {
    if (ev.entityType !== 'Feedback') continue;
    const item = ev.metadata?.feedback as EventFeedback | undefined;
    if (item?.id) {
      map.set(item.id, item);
    }
  }
  return Array.from(map.values()).sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

export async function getAllFeedback(): Promise<EventFeedback[]> {
  if (isSupabaseConfigured()) {
    const adminClient = createAdminClient();
    if (adminClient) {
      const { data, error } = await adminClient
        .from('event_feedback')
        .select('*')
        .order('created_at', { ascending: false });
      if (!error && data) {
        return (data as unknown as DatabaseFeedbackRow[]).map(mapFeedbackRow);
      }
      if (error && !isMissingTableError(error)) {
        console.error('Feedback fetch error:', error);
      }
    }
  }
  return reconstructFeedbackFromAuditLogs();
}

async function persistFeedback(
  item: EventFeedback,
  auditAction: string,
  actorEmail: string,
  summary: string
): Promise<EventFeedback> {
  if (isSupabaseConfigured()) {
    const adminClient = createAdminClient();
    if (adminClient) {
      const { data, error } = await adminClient
        .from('event_feedback')
        .upsert(
          {
            id: item.id,
            booking_id: item.bookingId,
            reference_number: item.referenceNumber,
            hall_id: item.hallId,
            hall_name: item.hallName,
            event_name: item.eventName,
            user_id: toNullableUuid(item.userId),
            requester_name: item.requesterName,
            requester_email: item.requesterEmail,
            cleanliness_rating: item.cleanlinessRating,
            accessibility_rating: item.accessibilityRating,
            facilities_rating: item.facilitiesRating,
            booking_process_rating: item.bookingProcessRating,
            overall_rating: item.overallRating,
            comments: item.comments || null,
            admin_response: item.adminResponse || null,
            responded_by: item.respondedBy || null,
            responded_at: item.respondedAt || null,
            created_at: item.createdAt,
            updated_at: item.updatedAt,
          },
          { onConflict: 'booking_id' }
        )
        .select('*')
        .single();

      if (!error && data) {
        const mapped = mapFeedbackRow(data as unknown as DatabaseFeedbackRow);
        await bookingStore.recordAuditEvent({
          actorId: toNullableUuid(item.userId),
          actorEmail,
          action: auditAction,
          entityType: 'Feedback',
          entityId: mapped.id,
          summary,
          metadata: { feedback: mapped },
        });
        return mapped;
      }
    }
  }

  await bookingStore.recordAuditEvent({
    actorId: toNullableUuid(item.userId),
    actorEmail,
    action: auditAction,
    entityType: 'Feedback',
    entityId: item.id,
    summary,
    metadata: { feedback: item },
  });
  return item;
}

export async function isBookingEligibleForFeedback(booking: Booking): Promise<{
  eligible: boolean;
  reason?: string;
}> {
  if (booking.status !== 'APPROVED') {
    return {
      eligible: false,
      reason: `Only approved completed events can be rated (current status: ${booking.status}).`,
    };
  }

  if (new Date(booking.endTime).getTime() <= Date.now()) {
    return { eligible: true };
  }

  // Also allow if staff already marked the event COMPLETED via Check-In console
  const checkIns = await listApprovedBookingsWithCheckIn();
  const match = checkIns.find((c) => c.booking.id === booking.id);
  if (match?.checkIn.status === 'COMPLETED') {
    return { eligible: true };
  }

  return {
    eligible: false,
    reason: 'Feedback opens after the event is completed.',
  };
}

export async function getFeedbackByReference(referenceNumber: string): Promise<EventFeedback | null> {
  const refUpper = referenceNumber.trim().toUpperCase();
  const all = await getAllFeedback();
  return all.find((f) => f.referenceNumber.toUpperCase() === refUpper) || null;
}

export async function getFeedbackForUser(
  userId: string,
  userEmail?: string | null
): Promise<EventFeedback[]> {
  const all = await getAllFeedback();
  const emailLower = userEmail?.trim().toLowerCase();
  return all.filter(
    (f) =>
      (f.userId && f.userId === userId) ||
      (emailLower && f.requesterEmail.toLowerCase() === emailLower)
  );
}

export async function submitEventFeedback(params: {
  referenceNumber: string;
  userId?: string | null;
  cleanlinessRating: number;
  accessibilityRating: number;
  facilitiesRating: number;
  bookingProcessRating: number;
  comments?: string;
}): Promise<EventFeedback> {
  const booking = await getBookingByReference(params.referenceNumber);
  if (!booking) {
    throw new Error('Booking reference not found.');
  }

  const eligibility = await isBookingEligibleForFeedback(booking);
  if (!eligibility.eligible) {
    throw new Error(eligibility.reason || 'This event is not yet eligible for feedback.');
  }

  const existing = await getFeedbackByReference(booking.referenceNumber);
  if (existing) {
    throw new Error('Feedback has already been submitted for this booking.');
  }

  const overallRating = Number(
    (
      (params.cleanlinessRating +
        params.accessibilityRating +
        params.facilitiesRating +
        params.bookingProcessRating) /
      4
    ).toFixed(2)
  );

  const nowIso = new Date().toISOString();
  const item: EventFeedback = {
    id: `fb-${Date.now().toString(36)}-${Math.floor(1000 + Math.random() * 9000)}`,
    bookingId: booking.id,
    referenceNumber: booking.referenceNumber,
    hallId: booking.hallId,
    hallName: booking.hallName || 'Community Hall',
    eventName: booking.eventName,
    userId: toNullableUuid(params.userId || booking.userId),
    requesterName: booking.requesterName,
    requesterEmail: booking.requesterEmail,
    cleanlinessRating: params.cleanlinessRating,
    accessibilityRating: params.accessibilityRating,
    facilitiesRating: params.facilitiesRating,
    bookingProcessRating: params.bookingProcessRating,
    overallRating,
    comments: params.comments?.trim() || null,
    adminResponse: null,
    respondedBy: null,
    respondedAt: null,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  return persistFeedback(
    item,
    'FEEDBACK_SUBMITTED',
    booking.requesterEmail,
    `Submitted post-event feedback (${overallRating}/5) for ${booking.referenceNumber}`
  );
}

export async function respondToFeedback(params: {
  feedbackId: string;
  adminResponse: string;
  staffEmail: string;
}): Promise<EventFeedback> {
  const all = await getAllFeedback();
  const existing = all.find((f) => f.id === params.feedbackId);
  if (!existing) {
    throw new Error('Feedback entry not found.');
  }

  const nowIso = new Date().toISOString();
  const updated: EventFeedback = {
    ...existing,
    adminResponse: params.adminResponse.trim(),
    respondedBy: params.staffEmail,
    respondedAt: nowIso,
    updatedAt: nowIso,
  };

  return persistFeedback(
    updated,
    'FEEDBACK_RESPONDED',
    params.staffEmail,
    `Admin responded to feedback for ${existing.referenceNumber}`
  );
}
