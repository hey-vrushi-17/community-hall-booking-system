import {
  SupportTicket,
  SupportTicketCategory,
  SupportTicketStatus,
} from '@/types';
import { createAdminClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { bookingStore, getBookingByReference } from '@/lib/services/booking-store';

interface DatabaseSupportTicketRow {
  id: string;
  ticket_reference: string;
  booking_reference: string | null;
  booking_id: string | null;
  user_id: string | null;
  requester_name: string;
  requester_email: string;
  category: SupportTicketCategory;
  subject: string;
  message: string;
  status: SupportTicketStatus;
  staff_response: string | null;
  responded_by: string | null;
  responded_at: string | null;
  created_at: string;
  updated_at: string;
}

function mapTicketRow(row: DatabaseSupportTicketRow): SupportTicket {
  return {
    id: row.id,
    ticketReference: row.ticket_reference,
    bookingReference: row.booking_reference,
    bookingId: row.booking_id,
    userId: row.user_id,
    requesterName: row.requester_name,
    requesterEmail: row.requester_email,
    category: row.category,
    subject: row.subject,
    message: row.message,
    status: row.status,
    staffResponse: row.staff_response,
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
    Boolean(error.message?.includes('support_tickets'))
  );
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
function toNullableUuid(value?: string | null): string | null {
  return value && UUID_REGEX.test(value) ? value : null;
}

async function reconstructTicketsFromAuditLogs(): Promise<SupportTicket[]> {
  const events = await bookingStore.getAuditEvents();
  const ordered = [...events].sort(
    (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
  );
  const map = new Map<string, SupportTicket>();
  for (const ev of ordered) {
    if (ev.entityType !== 'SupportTicket') continue;
    const ticket = ev.metadata?.supportTicket as SupportTicket | undefined;
    if (ticket?.id) {
      map.set(ticket.id, ticket);
    }
  }
  return Array.from(map.values()).sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

export async function listAllSupportTickets(): Promise<SupportTicket[]> {
  if (isSupabaseConfigured()) {
    const adminClient = createAdminClient();
    if (adminClient) {
      const { data, error } = await adminClient
        .from('support_tickets')
        .select('*')
        .order('created_at', { ascending: false });
      if (!error && data) {
        return (data as unknown as DatabaseSupportTicketRow[]).map(mapTicketRow);
      }
      if (error && !isMissingTableError(error)) {
        console.error('List support tickets error:', error);
      }
    }
  }
  return reconstructTicketsFromAuditLogs();
}

async function persistTicket(
  ticket: SupportTicket,
  auditAction: string,
  actorEmail: string,
  summary: string
): Promise<SupportTicket> {
  if (isSupabaseConfigured()) {
    const adminClient = createAdminClient();
    if (adminClient) {
      const { data, error } = await adminClient
        .from('support_tickets')
        .upsert(
          {
            id: ticket.id,
            ticket_reference: ticket.ticketReference,
            booking_reference: ticket.bookingReference || null,
            booking_id: ticket.bookingId || null,
            user_id: toNullableUuid(ticket.userId),
            requester_name: ticket.requesterName,
            requester_email: ticket.requesterEmail,
            category: ticket.category,
            subject: ticket.subject,
            message: ticket.message,
            status: ticket.status,
            staff_response: ticket.staffResponse || null,
            responded_by: ticket.respondedBy || null,
            responded_at: ticket.respondedAt || null,
            created_at: ticket.createdAt,
            updated_at: ticket.updatedAt,
          },
          { onConflict: 'id' }
        )
        .select('*')
        .single();

      if (!error && data) {
        const mapped = mapTicketRow(data as unknown as DatabaseSupportTicketRow);
        await bookingStore.recordAuditEvent({
          actorId: toNullableUuid(ticket.userId),
          actorEmail,
          action: auditAction,
          entityType: 'SupportTicket',
          entityId: mapped.id,
          summary,
          metadata: { supportTicket: mapped },
        });
        return mapped;
      }
    }
  }

  await bookingStore.recordAuditEvent({
    actorId: toNullableUuid(ticket.userId),
    actorEmail,
    action: auditAction,
    entityType: 'SupportTicket',
    entityId: ticket.id,
    summary,
    metadata: { supportTicket: ticket },
  });
  return ticket;
}

export async function createSupportTicket(params: {
  bookingReference?: string;
  userId?: string | null;
  requesterName: string;
  requesterEmail: string;
  category: SupportTicketCategory;
  subject: string;
  message: string;
}): Promise<SupportTicket> {
  let linkedBookingId: string | null = null;
  let normalizedBookingRef: string | null = null;

  if (params.bookingReference?.trim()) {
    const refTrimmed = params.bookingReference.trim().toUpperCase();
    const booking = await getBookingByReference(refTrimmed);
    if (!booking) {
      throw new Error(`No booking found matching reference "${refTrimmed}".`);
    }
    linkedBookingId = booking.id;
    normalizedBookingRef = booking.referenceNumber;
  }

  const nowIso = new Date().toISOString();
  const ticketReference = `SUP-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
  const ticket: SupportTicket = {
    id: `sup-${Date.now().toString(36)}-${Math.floor(1000 + Math.random() * 9000)}`,
    ticketReference,
    bookingReference: normalizedBookingRef,
    bookingId: linkedBookingId,
    userId: toNullableUuid(params.userId),
    requesterName: params.requesterName.trim(),
    requesterEmail: params.requesterEmail.trim().toLowerCase(),
    category: params.category,
    subject: params.subject.trim(),
    message: params.message.trim(),
    status: 'OPEN',
    staffResponse: null,
    respondedBy: null,
    respondedAt: null,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  return persistTicket(
    ticket,
    'SUPPORT_TICKET_CREATED',
    ticket.requesterEmail,
    `Created support ticket ${ticket.ticketReference}${normalizedBookingRef ? ` (Booking ${normalizedBookingRef})` : ''}: ${ticket.subject}`
  );
}

export async function getSupportTicketsForUser(
  userId: string,
  email?: string | null
): Promise<SupportTicket[]> {
  const all = await listAllSupportTickets();
  const emailLower = email?.trim().toLowerCase();
  return all.filter(
    (t) =>
      (t.userId && t.userId === userId) ||
      (emailLower && t.requesterEmail.toLowerCase() === emailLower)
  );
}

export async function getSupportTicketByReference(
  ticketReference: string
): Promise<SupportTicket | null> {
  const refUpper = ticketReference.trim().toUpperCase();
  const all = await listAllSupportTickets();
  return all.find((t) => t.ticketReference.toUpperCase() === refUpper) || null;
}

export async function respondToSupportTicket(params: {
  id: string;
  status: SupportTicketStatus;
  staffResponse: string;
  staffEmail: string;
}): Promise<SupportTicket> {
  const all = await listAllSupportTickets();
  const existing = all.find((t) => t.id === params.id);
  if (!existing) {
    throw new Error('Support ticket not found.');
  }

  const nowIso = new Date().toISOString();
  const updated: SupportTicket = {
    ...existing,
    status: params.status,
    staffResponse: params.staffResponse.trim(),
    respondedBy: params.staffEmail,
    respondedAt: nowIso,
    updatedAt: nowIso,
  };

  return persistTicket(
    updated,
    'SUPPORT_TICKET_UPDATED',
    params.staffEmail,
    `Updated support ticket ${updated.ticketReference} to ${updated.status}`
  );
}
