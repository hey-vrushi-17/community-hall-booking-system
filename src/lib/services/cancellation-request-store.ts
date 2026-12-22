import { AuditEvent, BookingCancellationRequest, CancellationRequestStatus } from '@/types';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createAdminClient } from '@/lib/supabase/server';
import {
  bookingStore,
  confirmBookingCancellation,
  getAuditEvents,
  getBookingById,
} from '@/lib/services/booking-store';
import { getSystemSettings } from '@/lib/services/settings-store';

interface DbCancellationRow {
  id: string;
  request_reference: string;
  booking_id: string;
  booking_reference: string;
  hall_id: string;
  hall_name: string;
  user_id: string | null;
  requester_name: string;
  requester_email: string;
  status: CancellationRequestStatus;
  reason: string;
  within_cancellation_window: boolean;
  cancellation_window_hours: number;
  decision_notes: string | null;
  decided_by: string | null;
  decided_at: string | null;
  created_at: string;
  updated_at: string;
}

const runtimeCancellations = new Map<string, BookingCancellationRequest>();

function isMissingCancellationTable(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === '42P01' ||
    error.code === 'PGRST205' ||
    Boolean(error.message?.includes('booking_cancellation_requests'))
  );
}

function mapCancellationRow(row: DbCancellationRow): BookingCancellationRequest {
  return {
    id: row.id,
    requestReference: row.request_reference,
    bookingId: row.booking_id,
    bookingReference: row.booking_reference,
    hallId: row.hall_id,
    hallName: row.hall_name,
    userId: row.user_id,
    requesterName: row.requester_name,
    requesterEmail: row.requester_email,
    status: row.status,
    reason: row.reason,
    withinCancellationWindow: Boolean(row.within_cancellation_window),
    cancellationWindowHours: Number(row.cancellation_window_hours || 48),
    decisionNotes: row.decision_notes,
    decidedBy: row.decided_by,
    decidedAt: row.decided_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function listCancellationRequests(filters?: {
  userId?: string;
  status?: CancellationRequestStatus;
}): Promise<BookingCancellationRequest[]> {
  if (isSupabaseConfigured()) {
    const adminClient = createAdminClient();
    if (adminClient) {
      let query = adminClient
        .from('booking_cancellation_requests')
        .select('*')
        .order('created_at', { ascending: false });

      if (filters?.userId) {
        query = query.eq('user_id', filters.userId);
      }
      if (filters?.status) {
        query = query.eq('status', filters.status);
      }

      const { data, error } = await query;
      if (!error && Array.isArray(data)) {
        return (data as unknown as DbCancellationRow[]).map(mapCancellationRow);
      }
      if (error && !isMissingCancellationTable(error)) {
        console.error('Failed to list cancellation requests:', error);
      }
    }
  }

  return Array.from(runtimeCancellations.values())
    .filter((r) => {
      if (filters?.userId && r.userId !== filters.userId) return false;
      if (filters?.status && r.status !== filters.status) return false;
      return true;
    })
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export async function submitCancellationRequest(params: {
  bookingId: string;
  userId: string;
  requesterEmail: string;
  reason: string;
}): Promise<{
  success: boolean;
  request?: BookingCancellationRequest;
  error?: string;
  statusCode?: number;
}> {
  const booking = await getBookingById(params.bookingId);
  if (!booking) {
    return { success: false, error: 'Booking not found.', statusCode: 404 };
  }

  const ownsBooking =
    (booking.userId && booking.userId === params.userId) ||
    booking.requesterEmail.toLowerCase() === params.requesterEmail.toLowerCase();

  if (!ownsBooking) {
    return {
      success: false,
      error: 'You may only request cancellation for your own bookings.',
      statusCode: 403,
    };
  }

  if (booking.status !== 'APPROVED') {
    return {
      success: false,
      error: `Only APPROVED bookings require a cancellation review request (current status: ${booking.status}).`,
      statusCode: 409,
    };
  }

  const existing = await listCancellationRequests({ userId: params.userId, status: 'PENDING' });
  if (existing.some((r) => r.bookingId === booking.id)) {
    return {
      success: false,
      error: 'A pending cancellation request already exists for this booking.',
      statusCode: 409,
    };
  }

  const settings = await getSystemSettings();
  const windowHours = settings.cancellationWindowHours ?? 48;
  const hoursUntilStart = (new Date(booking.startTime).getTime() - Date.now()) / 3_600_000;
  const withinCancellationWindow = hoursUntilStart >= windowHours;

  const nowIso = new Date().toISOString();
  const id = `cancel-${Date.now().toString(36)}-${Math.floor(100 + Math.random() * 900)}`;
  const requestReference = `CAN-${new Date().getFullYear()}-${Math.floor(
    1000 + Math.random() * 9000
  )}`;

  const record: BookingCancellationRequest = {
    id,
    requestReference,
    bookingId: booking.id,
    bookingReference: booking.referenceNumber,
    hallId: booking.hallId,
    hallName: booking.hallName || 'Community Hall',
    userId: params.userId,
    requesterName: booking.requesterName,
    requesterEmail: booking.requesterEmail,
    status: 'PENDING',
    reason: params.reason.trim(),
    withinCancellationWindow,
    cancellationWindowHours: windowHours,
    decisionNotes: null,
    decidedBy: null,
    decidedAt: null,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  if (isSupabaseConfigured()) {
    const adminClient = createAdminClient();
    if (adminClient) {
      const { data, error } = await adminClient
        .from('booking_cancellation_requests')
        .insert({
          request_reference: record.requestReference,
          booking_id: record.bookingId,
          booking_reference: record.bookingReference,
          hall_id: record.hallId,
          hall_name: record.hallName,
          user_id: record.userId,
          requester_name: record.requesterName,
          requester_email: record.requesterEmail,
          status: 'PENDING',
          reason: record.reason,
          within_cancellation_window: record.withinCancellationWindow,
          cancellation_window_hours: record.cancellationWindowHours,
          created_at: nowIso,
          updated_at: nowIso,
        })
        .select('*')
        .single();

      if (!error && data) {
        const mapped = mapCancellationRow(data as unknown as DbCancellationRow);
        await bookingStore.recordAuditEvent({
          actorEmail: params.requesterEmail,
          action: 'BOOKING_CANCELLATION_REQUESTED',
          entityType: 'Booking',
          entityId: booking.id,
          summary: `Customer requested cancellation (${mapped.requestReference}) for ${booking.referenceNumber}: ${record.reason}`,
          metadata: {
            requestId: mapped.id,
            requestReference: mapped.requestReference,
            withinCancellationWindow,
            cancellationWindowHours: windowHours,
          },
        });
        return { success: true, request: mapped };
      }

      if (error && !isMissingCancellationTable(error)) {
        return {
          success: false,
          error: error.message || 'Failed to save cancellation request.',
          statusCode: 500,
        };
      }
    }
  }

  runtimeCancellations.set(record.id, record);
  await bookingStore.recordAuditEvent({
    actorEmail: params.requesterEmail,
    action: 'BOOKING_CANCELLATION_REQUESTED',
    entityType: 'Booking',
    entityId: booking.id,
    summary: `Customer requested cancellation (${record.requestReference}) for ${booking.referenceNumber}: ${record.reason}`,
    metadata: {
      requestId: record.id,
      requestReference: record.requestReference,
      withinCancellationWindow,
      cancellationWindowHours: windowHours,
    },
  });

  return { success: true, request: record };
}

export async function reviewCancellationRequest(params: {
  requestId: string;
  decision: 'APPROVED' | 'REJECTED';
  actorEmail: string;
  actorId?: string;
  decisionNotes?: string;
}): Promise<{
  success: boolean;
  request?: BookingCancellationRequest;
  booking?: Awaited<ReturnType<typeof getBookingById>>;
  error?: string;
  statusCode?: number;
}> {
  const all = await listCancellationRequests();
  const target = all.find((r) => r.id === params.requestId);
  if (!target) {
    return { success: false, error: 'Cancellation request not found.', statusCode: 404 };
  }
  if (target.status !== 'PENDING') {
    return {
      success: false,
      error: `Cancellation request ${target.requestReference} has already been ${target.status.toLowerCase()}.`,
      statusCode: 409,
    };
  }

  const nowIso = new Date().toISOString();
  const notes =
    params.decisionNotes?.trim() ||
    (params.decision === 'APPROVED'
      ? 'Cancellation approved by administrator; time slot released.'
      : 'Cancellation request declined; original reservation remains active.');

  let updatedBooking = await getBookingById(target.bookingId);
  if (params.decision === 'APPROVED') {
    const cancelRes = await confirmBookingCancellation(
      target.bookingId,
      params.actorEmail,
      notes,
      params.actorId
    );
    if (!cancelRes.success || !cancelRes.booking) {
      return {
        success: false,
        error: cancelRes.error || 'Unable to cancel the underlying booking.',
        statusCode: 400,
      };
    }
    updatedBooking = cancelRes.booking;
  }

  let updatedRequest: BookingCancellationRequest = {
    ...target,
    status: params.decision,
    decisionNotes: notes,
    decidedBy: params.actorEmail,
    decidedAt: nowIso,
    updatedAt: nowIso,
  };

  if (isSupabaseConfigured()) {
    const adminClient = createAdminClient();
    if (adminClient) {
      const { data, error } = await adminClient
        .from('booking_cancellation_requests')
        .update({
          status: params.decision,
          decision_notes: notes,
          decided_by: params.actorEmail,
          decided_at: nowIso,
          updated_at: nowIso,
        })
        .eq('id', params.requestId)
        .select('*')
        .single();

      if (!error && data) {
        updatedRequest = mapCancellationRow(data as unknown as DbCancellationRow);
      }
    }
  } else {
    runtimeCancellations.set(updatedRequest.id, updatedRequest);
  }

  await bookingStore.recordAuditEvent({
    actorEmail: params.actorEmail,
    action:
      params.decision === 'APPROVED'
        ? 'BOOKING_CANCELLATION_APPROVED'
        : 'BOOKING_CANCELLATION_REJECTED',
    entityType: 'Booking',
    entityId: target.bookingId,
    summary: `${params.decision === 'APPROVED' ? 'Approved' : 'Declined'} cancellation request ${target.requestReference} for ${target.bookingReference}. ${notes}`,
    metadata: {
      requestId: target.id,
      requestReference: target.requestReference,
      decision: params.decision,
    },
  });

  return {
    success: true,
    request: updatedRequest,
    booking: updatedBooking,
  };
}

export async function getBookingChangeHistory(bookingId?: string): Promise<AuditEvent[]> {
  const events = await getAuditEvents();
  return events.filter((ev) => {
    if (bookingId && ev.entityId !== bookingId) return false;
    return (
      ev.entityType === 'Booking' ||
      ev.action.includes('BOOKING_') ||
      ev.action.includes('AMENDMENT') ||
      ev.action.includes('CANCELLATION')
    );
  });
}
