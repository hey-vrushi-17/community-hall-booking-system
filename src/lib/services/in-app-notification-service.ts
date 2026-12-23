import { Booking, MaintenanceWindow, WaitlistEntry } from '@/types';
import { createAdminClient, createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured, rethrowNextControlFlowError } from '@/lib/supabase/config';
import { formatDateInAppTz, formatTimeInAppTz, getTimezoneLabel } from '@/lib/utils/timezone';

export type NotificationRecipientRole = 'CITIZEN' | 'ADMIN';

export type InAppNotificationType =
  | 'BOOKING_RECEIVED'
  | 'BOOKING_APPROVED'
  | 'BOOKING_REJECTED'
  | 'BOOKING_CANCELLED_BY_ADMIN'
  | 'BOOKING_CHANGED_BY_ADMIN'
  | 'ADMIN_NEW_BOOKING_REQUEST'
  | 'ADMIN_MAINTENANCE_CONFLICT'
  | 'WAITLIST_SLOT_OPEN'
  | 'EVENT_REMINDER'
  | 'DOCUMENT_REPLACEMENT_REQUIRED';

export interface InAppNotification {
  id: string;
  eventKey: string;
  recipientUserId: string | null;
  recipientRole: NotificationRecipientRole;
  notificationType: InAppNotificationType;
  title: string;
  message: string;
  linkHref: string;
  bookingId: string | null;
  referenceNumber: string | null;
  isRead: boolean;
  readAt: string | null;
  createdAt: string;
}

interface DbNotificationRow {
  id: string;
  event_key: string;
  recipient_user_id: string | null;
  recipient_role: NotificationRecipientRole;
  notification_type: InAppNotificationType;
  title: string;
  message: string;
  link_href: string;
  booking_id: string | null;
  reference_number: string | null;
  is_read: boolean;
  read_at: string | null;
  created_at: string;
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
function toNullableUuid(value?: string | null): string | null {
  return value && UUID_REGEX.test(value) ? value : null;
}

function mapRowToNotification(row: DbNotificationRow): InAppNotification {
  return {
    id: String(row.id),
    eventKey: String(row.event_key),
    recipientUserId: row.recipient_user_id ? String(row.recipient_user_id) : null,
    recipientRole: row.recipient_role === 'ADMIN' ? 'ADMIN' : 'CITIZEN',
    notificationType: row.notification_type,
    title: String(row.title),
    message: String(row.message),
    linkHref: String(row.link_href),
    bookingId: row.booking_id ? String(row.booking_id) : null,
    referenceNumber: row.reference_number ? String(row.reference_number) : null,
    isRead: Boolean(row.is_read),
    readAt: row.read_at ? String(row.read_at) : null,
    createdAt: String(row.created_at),
  };
}

function isMissingNotificationsTable(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === '42P01' ||
    error.code === 'PGRST205' ||
    Boolean(error.message?.includes('in_app_notifications'))
  );
}

// Runtime in-memory fallback (used in tests or if migration 31 is not yet applied)
const runtimeNotifications = new Map<string, InAppNotification>();

export function getInAppNotificationForTests(eventKey: string): InAppNotification | undefined {
  return runtimeNotifications.get(eventKey);
}

export interface CreateNotificationInput {
  eventKey: string;
  recipientUserId?: string | null;
  recipientRole: NotificationRecipientRole;
  notificationType: InAppNotificationType;
  title: string;
  message: string;
  linkHref: string;
  bookingId?: string | null;
  referenceNumber?: string | null;
}

export async function createInAppNotification(
  input: CreateNotificationInput
): Promise<InAppNotification | null> {
  const nowIso = new Date().toISOString();
  const recipientUuid = toNullableUuid(input.recipientUserId);

  if (input.recipientRole === 'CITIZEN' && !recipientUuid && isSupabaseConfigured()) {
    // Citizen RLS requires recipient_user_id = auth.uid()
    return null;
  }

  const record: InAppNotification = {
    id: `notif-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    eventKey: input.eventKey,
    recipientUserId: recipientUuid,
    recipientRole: input.recipientRole,
    notificationType: input.notificationType,
    title: input.title,
    message: input.message,
    linkHref: input.linkHref,
    bookingId: input.bookingId || null,
    referenceNumber: input.referenceNumber || null,
    isRead: false,
    readAt: null,
    createdAt: nowIso,
  };

  if (isSupabaseConfigured()) {
    try {
      const adminClient = createAdminClient();
      if (adminClient) {
        const { data, error } = await adminClient
          .from('in_app_notifications')
          .upsert(
            {
              id: record.id,
              event_key: record.eventKey,
              recipient_user_id: record.recipientUserId,
              recipient_role: record.recipientRole,
              notification_type: record.notificationType,
              title: record.title,
              message: record.message,
              link_href: record.linkHref,
              booking_id: record.bookingId,
              reference_number: record.referenceNumber,
              is_read: false,
              created_at: nowIso,
            },
            { onConflict: 'event_key', ignoreDuplicates: true }
          )
          .select('*')
          .maybeSingle();

        if (!error) {
          if (data) {
            return mapRowToNotification(data as unknown as DbNotificationRow);
          }
          // Duplicate event_key was ignored
          return null;
        }
        if (!isMissingNotificationsTable(error)) {
          console.error('[InAppNotifications] Insert error:', error.code || error.message);
        }
      }
    } catch (err) {
      rethrowNextControlFlowError(err);
    }
  }

  if (runtimeNotifications.has(input.eventKey)) {
    return null;
  }
  runtimeNotifications.set(input.eventKey, record);
  return record;
}

function formatBookingSlot(booking: Booking): string {
  const dateStr = formatDateInAppTz(booking.startTime);
  const timeRange = `${formatTimeInAppTz(booking.startTime)} – ${formatTimeInAppTz(
    booking.endTime
  )} (${getTimezoneLabel()})`;
  return `${dateStr} • ${timeRange}`;
}

export async function notifyCustomerBookingReceived(booking: Booking) {
  return createInAppNotification({
    eventKey: `booking:${booking.id}:CUSTOMER_RECEIVED`,
    recipientUserId: booking.userId,
    recipientRole: 'CITIZEN',
    notificationType: 'BOOKING_RECEIVED',
    title: 'Booking Request Received',
    message: `Your request ${booking.referenceNumber} for ${booking.hallName || 'Community Hall'} (${formatBookingSlot(booking)}) is PENDING administrator review.`,
    linkHref: `/track?ref=${encodeURIComponent(booking.referenceNumber)}`,
    bookingId: booking.id,
    referenceNumber: booking.referenceNumber,
  });
}

export async function notifyCustomerBookingApproved(booking: Booking) {
  if (booking.status !== 'APPROVED') return null;
  return createInAppNotification({
    eventKey: `booking:${booking.id}:CUSTOMER_APPROVED`,
    recipientUserId: booking.userId,
    recipientRole: 'CITIZEN',
    notificationType: 'BOOKING_APPROVED',
    title: 'Booking Approved',
    message: `Your booking ${booking.referenceNumber} for ${booking.hallName || 'Community Hall'} (${formatBookingSlot(booking)}) is confirmed. Your QR pass and access instructions are ready.`,
    linkHref: `/track?ref=${encodeURIComponent(booking.referenceNumber)}`,
    bookingId: booking.id,
    referenceNumber: booking.referenceNumber,
  });
}

export async function notifyCustomerBookingRejected(booking: Booking, reason?: string) {
  if (booking.status !== 'REJECTED') return null;
  return createInAppNotification({
    eventKey: `booking:${booking.id}:CUSTOMER_REJECTED`,
    recipientUserId: booking.userId,
    recipientRole: 'CITIZEN',
    notificationType: 'BOOKING_REJECTED',
    title: 'Booking Request Declined',
    message: `Your request ${booking.referenceNumber} for ${booking.hallName || 'Community Hall'} was declined.${reason ? ` Note: ${reason}` : ''}`,
    linkHref: `/track?ref=${encodeURIComponent(booking.referenceNumber)}`,
    bookingId: booking.id,
    referenceNumber: booking.referenceNumber,
  });
}

export async function notifyCustomerBookingCancelledByAdmin(booking: Booking, notes?: string) {
  return createInAppNotification({
    eventKey: `booking:${booking.id}:CUSTOMER_CANCELLED_BY_ADMIN`,
    recipientUserId: booking.userId,
    recipientRole: 'CITIZEN',
    notificationType: 'BOOKING_CANCELLED_BY_ADMIN',
    title: 'Booking Cancelled by Administrator',
    message: `Booking ${booking.referenceNumber} for ${booking.hallName || 'Community Hall'} was cancelled by an administrator.${notes ? ` Reason: ${notes}` : ''}`,
    linkHref: `/track?ref=${encodeURIComponent(booking.referenceNumber)}`,
    bookingId: booking.id,
    referenceNumber: booking.referenceNumber,
  });
}

export async function notifyEventReminder(booking: Booking, leadHours: number) {
  if (booking.status !== 'APPROVED') return null;
  return createInAppNotification({
    eventKey: `booking:${booking.id}:EVENT_REMINDER`,
    recipientUserId: booking.userId,
    recipientRole: 'CITIZEN',
    notificationType: 'EVENT_REMINDER',
    title: 'Upcoming Event Reminder',
    message: `Reminder: Your approved event ${booking.eventName} (${booking.referenceNumber}) at ${booking.hallName || 'Community Hall'} starts in about ${leadHours} hours (${formatBookingSlot(booking)}).`,
    linkHref: `/my-requests`,
    bookingId: booking.id,
    referenceNumber: booking.referenceNumber,
  });
}

export async function notifyCustomerDocumentReplacementRequired(
  booking: Booking,
  documentName: string,
  reason: string
) {
  return createInAppNotification({
    eventKey: `booking:${booking.id}:DOC_REPLACE:${documentName}:${Date.now()}`,
    recipientUserId: booking.userId,
    recipientRole: 'CITIZEN',
    notificationType: 'DOCUMENT_REPLACEMENT_REQUIRED',
    title: 'Document Replacement Required',
    message: `Your document "${documentName}" for ${booking.referenceNumber} requires replacement. Reason: ${reason}`,
    linkHref: `/my-requests`,
    bookingId: booking.id,
    referenceNumber: booking.referenceNumber,
  });
}

export async function notifyCustomerBookingChangedByAdmin(
  booking: Booking,
  changeKey: string,
  summary: string
) {
  return createInAppNotification({
    eventKey: `booking:${booking.id}:CUSTOMER_CHANGED:${changeKey}`,
    recipientUserId: booking.userId,
    recipientRole: 'CITIZEN',
    notificationType: 'BOOKING_CHANGED_BY_ADMIN',
    title: 'Booking Updated by Administrator',
    message: `${booking.referenceNumber} (${booking.hallName || 'Community Hall'}): ${summary}`,
    linkHref: `/track?ref=${encodeURIComponent(booking.referenceNumber)}`,
    bookingId: booking.id,
    referenceNumber: booking.referenceNumber,
  });
}

export async function notifyAdminsNewBookingRequest(booking: Booking) {
  return createInAppNotification({
    eventKey: `booking:${booking.id}:ADMIN_NEW_REQUEST`,
    recipientUserId: null,
    recipientRole: 'ADMIN',
    notificationType: 'ADMIN_NEW_BOOKING_REQUEST',
    title: 'New Booking Request',
    message: `${booking.referenceNumber} for ${booking.hallName || 'Community Hall'} (${formatBookingSlot(booking)}) is awaiting review.`,
    linkHref: '/admin/queue',
    bookingId: booking.id,
    referenceNumber: booking.referenceNumber,
  });
}

export async function notifyAdminsMaintenanceConflict(
  maintenance: MaintenanceWindow,
  affectedBookings: Booking[]
) {
  if (affectedBookings.length === 0) return null;
  const refs = affectedBookings.map((b) => b.referenceNumber).slice(0, 3).join(', ');
  return createInAppNotification({
    eventKey: `maintenance:${maintenance.id}:ADMIN_CONFLICT`,
    recipientUserId: null,
    recipientRole: 'ADMIN',
    notificationType: 'ADMIN_MAINTENANCE_CONFLICT',
    title: 'Maintenance Conflicts With Existing Booking',
    message: `Maintenance "${maintenance.title}" overlaps ${affectedBookings.length} approved booking(s) (${refs}). Affected users were flagged for follow-up.`,
    linkHref: '/admin/maintenance',
    bookingId: affectedBookings[0]?.id || null,
    referenceNumber: affectedBookings[0]?.referenceNumber || null,
  });
}

export async function notifyCustomerWaitlistSlotOpen(entry: WaitlistEntry) {
  return createInAppNotification({
    eventKey: `waitlist:${entry.id}:SLOT_OPEN:${entry.notifiedAt || entry.updatedAt}`,
    recipientUserId: entry.userId,
    recipientRole: 'CITIZEN',
    notificationType: 'WAITLIST_SLOT_OPEN',
    title: 'Waitlist Slot Available',
    message: `A slot opened for ${entry.hallName} on ${entry.bookingDate} (${entry.startTime}–${entry.endTime}). Open My Requests to submit your booking request before the claim window expires.`,
    linkHref: '/my-requests',
    bookingId: null,
    referenceNumber: null,
  });
}

export async function listCitizenNotifications(userId: string): Promise<InAppNotification[]> {
  if (isSupabaseConfigured()) {
    try {
      // User-scoped RLS client ensures user accesses only their own rows
      const supabase = await createClient();
      if (supabase) {
        const { data, error } = await supabase
          .from('in_app_notifications')
          .select('*')
          .eq('recipient_user_id', userId)
          .eq('recipient_role', 'CITIZEN')
          .order('created_at', { ascending: false })
          .limit(30);

        if (!error && data) {
          return (data as unknown as DbNotificationRow[]).map(mapRowToNotification);
        }
        if (error && !isMissingNotificationsTable(error)) {
          console.error('[InAppNotifications] Citizen list error:', error.code || error.message);
        }
      }
    } catch (err) {
      rethrowNextControlFlowError(err);
    }
  }

  return Array.from(runtimeNotifications.values())
    .filter((n) => n.recipientRole === 'CITIZEN' && n.recipientUserId === userId)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export async function listAdminNotifications(): Promise<InAppNotification[]> {
  if (isSupabaseConfigured()) {
    try {
      const adminClient = createAdminClient();
      if (adminClient) {
        const { data, error } = await adminClient
          .from('in_app_notifications')
          .select('*')
          .eq('recipient_role', 'ADMIN')
          .order('created_at', { ascending: false })
          .limit(30);

        if (!error && data) {
          return (data as unknown as DbNotificationRow[]).map(mapRowToNotification);
        }
        if (error && !isMissingNotificationsTable(error)) {
          console.error('[InAppNotifications] Admin list error:', error.code || error.message);
        }
      }
    } catch (err) {
      rethrowNextControlFlowError(err);
    }
  }

  return Array.from(runtimeNotifications.values())
    .filter((n) => n.recipientRole === 'ADMIN')
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export async function markNotificationAsRead(params: {
  notificationId: string;
  scope: 'citizen' | 'admin';
  userId?: string | null;
}): Promise<boolean> {
  const nowIso = new Date().toISOString();

  if (isSupabaseConfigured()) {
    try {
      if (params.scope === 'citizen') {
        if (!params.userId) return false;
        const supabase = await createClient();
        if (supabase) {
          const { error } = await supabase
            .from('in_app_notifications')
            .update({ is_read: true, read_at: nowIso })
            .eq('id', params.notificationId)
            .eq('recipient_user_id', params.userId)
            .eq('recipient_role', 'CITIZEN');
          if (!error) return true;
        }
      } else {
        const adminClient = createAdminClient();
        if (adminClient) {
          const { error } = await adminClient
            .from('in_app_notifications')
            .update({ is_read: true, read_at: nowIso })
            .eq('id', params.notificationId)
            .eq('recipient_role', 'ADMIN');
          if (!error) return true;
        }
      }
    } catch (err) {
      rethrowNextControlFlowError(err);
    }
  }

  for (const [key, n] of runtimeNotifications.entries()) {
    if (n.id !== params.notificationId) continue;
    if (params.scope === 'citizen' && n.recipientUserId !== params.userId) return false;
    if (params.scope === 'admin' && n.recipientRole !== 'ADMIN') return false;
    runtimeNotifications.set(key, { ...n, isRead: true, readAt: nowIso });
    return true;
  }
  return false;
}

export async function markAllNotificationsAsRead(params: {
  scope: 'citizen' | 'admin';
  userId?: string | null;
}): Promise<boolean> {
  const nowIso = new Date().toISOString();

  if (isSupabaseConfigured()) {
    try {
      if (params.scope === 'citizen') {
        if (!params.userId) return false;
        const supabase = await createClient();
        if (supabase) {
          const { error } = await supabase
            .from('in_app_notifications')
            .update({ is_read: true, read_at: nowIso })
            .eq('recipient_user_id', params.userId)
            .eq('recipient_role', 'CITIZEN')
            .eq('is_read', false);
          if (!error) return true;
        }
      } else {
        const adminClient = createAdminClient();
        if (adminClient) {
          const { error } = await adminClient
            .from('in_app_notifications')
            .update({ is_read: true, read_at: nowIso })
            .eq('recipient_role', 'ADMIN')
            .eq('is_read', false);
          if (!error) return true;
        }
      }
    } catch (err) {
      rethrowNextControlFlowError(err);
    }
  }

  for (const [key, n] of runtimeNotifications.entries()) {
    if (params.scope === 'citizen' && n.recipientRole === 'CITIZEN' && n.recipientUserId === params.userId) {
      runtimeNotifications.set(key, { ...n, isRead: true, readAt: nowIso });
    } else if (params.scope === 'admin' && n.recipientRole === 'ADMIN') {
      runtimeNotifications.set(key, { ...n, isRead: true, readAt: nowIso });
    }
  }
  return true;
}
