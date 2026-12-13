import {
  AmendmentStatus,
  Booking,
  BookingAmendment,
  Hall,
} from '@/types';
import { createAdminClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import {
  applyApprovedAmendmentToBooking,
  bookingStore,
  getBookingById,
} from '@/lib/services/booking-store';
import { checkSlotAvailability } from '@/lib/services/availability-service';
import { getHallById } from '@/lib/services/hall-service';
import { calculateBookingFeeSummary } from '@/lib/config/compliance-config';
import {
  calculateSetupAndEquipmentCharges,
  EquipmentId,
  RoomLayoutId,
} from '@/lib/config/equipment-catalog';
import { MAX_ADVANCE_BOOKING_DAYS } from '@/lib/config/site-config';
import {
  formatTimeInAppTz,
  getAppTodayDateString,
  getDatePartInAppTz,
  zonedLocalToUtcDate,
  zonedLocalToUtcIso,
} from '@/lib/utils/timezone';

interface DatabaseAmendmentRow {
  id: string;
  amendment_reference: string;
  booking_id: string;
  booking_reference: string;
  hall_id: string;
  hall_name: string;
  user_id: string | null;
  requester_name: string;
  requester_email: string;
  status: AmendmentStatus;
  reason: string;
  original_date: string;
  original_start_time: string;
  original_end_time: string;
  original_attendees: number;
  original_special_requests: string | null;
  original_estimated_total: number;
  requested_date: string;
  requested_start_time: string;
  requested_end_time: string;
  requested_attendees: number;
  requested_room_layout: string | null;
  requested_equipment: Array<{ id: string; quantity: number }> | null;
  requested_notes: string | null;
  revised_base_rental_fee: number;
  revised_setup_equipment_fee: number;
  revised_security_deposit: number;
  revised_estimated_total: number;
  price_difference: number;
  fee_line_items: Array<{ label: string; amount: number }> | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  decision_notes: string | null;
  created_at: string;
  updated_at: string;
}

function mapAmendmentRow(row: DatabaseAmendmentRow): BookingAmendment {
  return {
    id: row.id,
    amendmentReference: row.amendment_reference,
    bookingId: row.booking_id,
    bookingReference: row.booking_reference,
    hallId: row.hall_id,
    hallName: row.hall_name,
    userId: row.user_id,
    requesterName: row.requester_name,
    requesterEmail: row.requester_email,
    status: row.status,
    reason: row.reason,
    originalDate: row.original_date,
    originalStartTime: row.original_start_time,
    originalEndTime: row.original_end_time,
    originalAttendees: Number(row.original_attendees),
    originalSpecialRequests: row.original_special_requests,
    originalEstimatedTotal: Number(row.original_estimated_total),
    requestedDate: row.requested_date,
    requestedStartTime: row.requested_start_time,
    requestedEndTime: row.requested_end_time,
    requestedAttendees: Number(row.requested_attendees),
    requestedRoomLayout: row.requested_room_layout || undefined,
    requestedEquipment: Array.isArray(row.requested_equipment) ? row.requested_equipment : [],
    requestedNotes: row.requested_notes || undefined,
    revisedBaseRentalFee: Number(row.revised_base_rental_fee),
    revisedSetupAndEquipmentFee: Number(row.revised_setup_equipment_fee),
    revisedSecurityDeposit: Number(row.revised_security_deposit),
    revisedEstimatedTotal: Number(row.revised_estimated_total),
    priceDifference: Number(row.price_difference),
    feeLineItems: Array.isArray(row.fee_line_items) ? row.fee_line_items : [],
    reviewedBy: row.reviewed_by,
    reviewedAt: row.reviewed_at,
    decisionNotes: row.decision_notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function isMissingTableError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === '42P01' ||
    error.code === 'PGRST205' ||
    Boolean(error.message?.includes('booking_amendments'))
  );
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
function toNullableUuid(value?: string | null): string | null {
  return value && UUID_REGEX.test(value) ? value : null;
}

async function reconstructAmendmentsFromAuditLogs(): Promise<BookingAmendment[]> {
  const events = await bookingStore.getAuditEvents();
  const ordered = [...events].sort(
    (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
  );
  const map = new Map<string, BookingAmendment>();
  for (const ev of ordered) {
    if (ev.entityType !== 'BookingAmendment') continue;
    const amd = ev.metadata?.bookingAmendment as BookingAmendment | undefined;
    if (amd?.id) {
      map.set(amd.id, amd);
    }
  }
  return Array.from(map.values()).sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

export function estimateExistingSetupCharges(specialRequests?: string | null): number {
  if (!specialRequests) return 0;
  let total = 0;
  const regex = /\(₹(\d+(?:,\d+)*(?:\.\d+)?)\)/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(specialRequests)) !== null) {
    const val = Number(match[1].replace(/,/g, ''));
    if (Number.isFinite(val)) total += val;
  }
  return total;
}

export function calculateAmendmentPricing(params: {
  booking: Booking;
  hall: Hall;
  requestedStartTime: string;
  requestedEndTime: string;
  requestedRoomLayout?: RoomLayoutId;
  requestedEquipment?: Array<{ id: EquipmentId; quantity: number }>;
}) {
  const origStart = formatTimeInAppTz(params.booking.startTime);
  const origEnd = formatTimeInAppTz(params.booking.endTime);
  const origExtra = estimateExistingSetupCharges(params.booking.specialRequests);
  const origFee = calculateBookingFeeSummary(params.hall.hourlyRate, origStart, origEnd, origExtra);
  const originalEstimatedTotal = origFee?.estimatedTotalDueOnApproval ?? 0;

  const setupCharges = calculateSetupAndEquipmentCharges({
    hall: params.hall,
    roomLayout: params.requestedRoomLayout,
    equipmentRequests: params.requestedEquipment,
  });

  const revisedFee = calculateBookingFeeSummary(
    params.hall.hourlyRate,
    params.requestedStartTime,
    params.requestedEndTime,
    setupCharges.totalExtraCharges
  );

  if (!revisedFee) {
    return {
      valid: false as const,
      error: 'Unable to calculate revised fee for the requested time slot.',
      invalidItems: setupCharges.invalidItems,
    };
  }

  return {
    valid: setupCharges.invalidItems.length === 0,
    error: setupCharges.invalidItems[0],
    invalidItems: setupCharges.invalidItems,
    originalEstimatedTotal,
    revisedBaseRentalFee: revisedFee.baseRentalFee,
    revisedSetupAndEquipmentFee: setupCharges.totalExtraCharges,
    revisedSecurityDeposit: revisedFee.securityDeposit,
    revisedEstimatedTotal: revisedFee.estimatedTotalDueOnApproval,
    priceDifference: revisedFee.estimatedTotalDueOnApproval - originalEstimatedTotal,
    feeLineItems: setupCharges.lineItems,
  };
}

export async function createBookingAmendmentRequest(
  params: {
    bookingId: string;
    requesterEmail: string;
    reason: string;
    requestedDate: string;
    requestedStartTime: string;
    requestedEndTime: string;
    requestedAttendees: number;
    requestedRoomLayout?: RoomLayoutId;
    requestedEquipment?: Array<{ id: EquipmentId; quantity: number }>;
    requestedNotes?: string;
    userId?: string | null;
  },
  options?: { allowPastDatesForTests?: boolean }
): Promise<{ success: boolean; amendment?: BookingAmendment; error?: string; statusCode?: number }> {
  const booking = await getBookingById(params.bookingId);
  if (!booking) {
    return { success: false, error: 'Booking not found.', statusCode: 404 };
  }

  if (booking.status !== 'APPROVED') {
    return {
      success: false,
      error: 'Only approved bookings can be amended through this workflow.',
      statusCode: 400,
    };
  }

  const emailMatches =
    booking.requesterEmail.trim().toLowerCase() === params.requesterEmail.trim().toLowerCase();
  const userMatches = Boolean(params.userId && booking.userId && params.userId === booking.userId);
  if (!emailMatches && !userMatches) {
    return {
      success: false,
      error: 'Provided email does not match the booking requester.',
      statusCode: 403,
    };
  }

  const hall = await getHallById(booking.hallId);
  if (!hall || !hall.isActive) {
    return { success: false, error: 'Facility is not active or not found.', statusCode: 400 };
  }

  if (params.requestedAttendees > hall.capacity) {
    return {
      success: false,
      error: `Requested attendance (${params.requestedAttendees}) exceeds ${hall.name} capacity (${hall.capacity}).`,
      statusCode: 422,
    };
  }

  if (params.requestedEndTime <= params.requestedStartTime) {
    return { success: false, error: 'End time must be after start time.', statusCode: 422 };
  }

  const openTime = hall.operatingHours?.open || '08:00';
  const closeTime = hall.operatingHours?.close || '22:00';
  if (params.requestedStartTime < openTime || params.requestedEndTime > closeTime) {
    return {
      success: false,
      error: `Requested hours (${params.requestedStartTime}–${params.requestedEndTime}) must fall within facility operating hours (${openTime}–${closeTime}).`,
      statusCode: 422,
    };
  }

  if (!options?.allowPastDatesForTests) {
    const todayStr = getAppTodayDateString();
    if (params.requestedDate < todayStr) {
      return { success: false, error: 'Requested date cannot be in the past.', statusCode: 422 };
    }
    const diffDays =
      (Date.parse(`${params.requestedDate}T00:00:00Z`) - Date.parse(`${todayStr}T00:00:00Z`)) /
      (1000 * 60 * 60 * 24);
    if (diffDays > MAX_ADVANCE_BOOKING_DAYS) {
      return {
        success: false,
        error: `Requested date exceeds maximum advance booking window of ${MAX_ADVANCE_BOOKING_DAYS} days.`,
        statusCode: 422,
      };
    }
  }

  // Check availability for requested slot (excluding the booking's own current reservation)
  const newStartUtc = zonedLocalToUtcDate(params.requestedDate, params.requestedStartTime);
  const newEndUtc = zonedLocalToUtcDate(params.requestedDate, params.requestedEndTime);
  const availability = await checkSlotAvailability(hall.id, newStartUtc, newEndUtc);
  const otherBookings = availability.conflictingBookings.filter((b) => b.id !== booking.id);
  if (otherBookings.length > 0 || availability.conflictingMaintenance.length > 0) {
    return {
      success: false,
      error:
        otherBookings.length > 0
          ? `Requested time conflicts with approved booking ${otherBookings[0].referenceNumber} (${otherBookings[0].eventName}).`
          : `Requested time conflicts with maintenance window: ${availability.conflictingMaintenance[0].title}.`,
      statusCode: 409,
    };
  }

  const pricing = calculateAmendmentPricing({
    booking,
    hall,
    requestedStartTime: params.requestedStartTime,
    requestedEndTime: params.requestedEndTime,
    requestedRoomLayout: params.requestedRoomLayout,
    requestedEquipment: params.requestedEquipment,
  });

  if (!pricing.valid) {
    return {
      success: false,
      error: pricing.error || 'Invalid equipment or setup selection.',
      statusCode: 422,
    };
  }

  const nowIso = new Date().toISOString();
  const amendment: BookingAmendment = {
    id: `amd-${Date.now().toString(36)}-${Math.floor(1000 + Math.random() * 9000)}`,
    amendmentReference: `AMD-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
    bookingId: booking.id,
    bookingReference: booking.referenceNumber,
    hallId: hall.id,
    hallName: hall.name,
    userId: toNullableUuid(params.userId ?? booking.userId),
    requesterName: booking.requesterName,
    requesterEmail: booking.requesterEmail,
    status: 'PENDING',
    reason: params.reason.trim(),
    originalDate: getDatePartInAppTz(booking.startTime),
    originalStartTime: formatTimeInAppTz(booking.startTime),
    originalEndTime: formatTimeInAppTz(booking.endTime),
    originalAttendees: booking.expectedAttendees,
    originalSpecialRequests: booking.specialRequests || null,
    originalEstimatedTotal: pricing.originalEstimatedTotal,
    requestedDate: params.requestedDate,
    requestedStartTime: params.requestedStartTime,
    requestedEndTime: params.requestedEndTime,
    requestedAttendees: params.requestedAttendees,
    requestedRoomLayout: params.requestedRoomLayout,
    requestedEquipment: (params.requestedEquipment || []).filter((e) => e.quantity > 0),
    requestedNotes: params.requestedNotes?.trim() || undefined,
    revisedBaseRentalFee: pricing.revisedBaseRentalFee,
    revisedSetupAndEquipmentFee: pricing.revisedSetupAndEquipmentFee,
    revisedSecurityDeposit: pricing.revisedSecurityDeposit,
    revisedEstimatedTotal: pricing.revisedEstimatedTotal,
    priceDifference: pricing.priceDifference,
    feeLineItems: pricing.feeLineItems,
    reviewedBy: null,
    reviewedAt: null,
    decisionNotes: null,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  if (isSupabaseConfigured()) {
    const adminClient = createAdminClient();
    if (adminClient) {
      const { error } = await adminClient.from('booking_amendments').insert({
        id: amendment.id,
        amendment_reference: amendment.amendmentReference,
        booking_id: amendment.bookingId,
        booking_reference: amendment.bookingReference,
        hall_id: amendment.hallId,
        hall_name: amendment.hallName,
        user_id: amendment.userId,
        requester_name: amendment.requesterName,
        requester_email: amendment.requesterEmail,
        status: amendment.status,
        reason: amendment.reason,
        original_date: amendment.originalDate,
        original_start_time: amendment.originalStartTime,
        original_end_time: amendment.originalEndTime,
        original_attendees: amendment.originalAttendees,
        original_special_requests: amendment.originalSpecialRequests,
        original_estimated_total: amendment.originalEstimatedTotal,
        requested_date: amendment.requestedDate,
        requested_start_time: amendment.requestedStartTime,
        requested_end_time: amendment.requestedEndTime,
        requested_attendees: amendment.requestedAttendees,
        requested_room_layout: amendment.requestedRoomLayout || null,
        requested_equipment: amendment.requestedEquipment || [],
        requested_notes: amendment.requestedNotes || null,
        revised_base_rental_fee: amendment.revisedBaseRentalFee,
        revised_setup_equipment_fee: amendment.revisedSetupAndEquipmentFee,
        revised_security_deposit: amendment.revisedSecurityDeposit,
        revised_estimated_total: amendment.revisedEstimatedTotal,
        price_difference: amendment.priceDifference,
        fee_line_items: amendment.feeLineItems,
        created_at: amendment.createdAt,
        updated_at: amendment.updatedAt,
      });
      if (error && !isMissingTableError(error)) {
        console.error('Booking amendment insert error:', error);
      }
    }
  }

  await bookingStore.recordAuditEvent({
    actorId: amendment.userId,
    actorEmail: amendment.requesterEmail,
    action: 'BOOKING_AMENDMENT_REQUESTED',
    entityType: 'BookingAmendment',
    entityId: amendment.id,
    summary: `Submitted amendment ${amendment.amendmentReference} for ${booking.referenceNumber} (revised est. ₹${amendment.revisedEstimatedTotal.toLocaleString('en-IN')})`,
    metadata: { bookingAmendment: amendment },
  });

  return { success: true, amendment };
}

export async function getAllBookingAmendments(status?: AmendmentStatus): Promise<BookingAmendment[]> {
  let list: BookingAmendment[] = [];

  if (isSupabaseConfigured()) {
    const adminClient = createAdminClient();
    if (adminClient) {
      let query = adminClient
        .from('booking_amendments')
        .select('*')
        .order('created_at', { ascending: false });
      if (status) {
        query = query.eq('status', status);
      }
      const { data, error } = await query;
      if (!error && data) {
        list = (data as unknown as DatabaseAmendmentRow[]).map(mapAmendmentRow);
      } else if (error && !isMissingTableError(error)) {
        console.error('Booking amendments fetch error:', error);
      }
    }
  }

  if (list.length === 0) {
    const all = await reconstructAmendmentsFromAuditLogs();
    list = status ? all.filter((a) => a.status === status) : all;
  }

  return list;
}

export async function getAmendmentsForBooking(bookingId: string): Promise<BookingAmendment[]> {
  const all = await getAllBookingAmendments();
  return all.filter((a) => a.bookingId === bookingId);
}

export async function getAmendmentById(id: string): Promise<BookingAmendment | null> {
  if (isSupabaseConfigured()) {
    const adminClient = createAdminClient();
    if (adminClient) {
      const { data, error } = await adminClient
        .from('booking_amendments')
        .select('*')
        .eq('id', id)
        .maybeSingle();
      if (!error && data) {
        return mapAmendmentRow(data as unknown as DatabaseAmendmentRow);
      }
      if (error && !isMissingTableError(error)) {
        console.error('Amendment fetch by id error:', error);
      }
    }
  }

  const all = await reconstructAmendmentsFromAuditLogs();
  return all.find((a) => a.id === id) || null;
}

export async function approveBookingAmendment(params: {
  amendmentId: string;
  actorEmail: string;
  actorId?: string | null;
  decisionNotes?: string;
}): Promise<{
  success: boolean;
  amendment?: BookingAmendment;
  booking?: Booking;
  error?: string;
  statusCode?: number;
}> {
  const amendment = await getAmendmentById(params.amendmentId);
  if (!amendment) {
    return { success: false, error: 'Amendment request not found.', statusCode: 404 };
  }
  if (amendment.status !== 'PENDING') {
    return {
      success: false,
      error: `Amendment has already been ${amendment.status.toLowerCase()}.`,
      statusCode: 400,
    };
  }

  const booking = await getBookingById(amendment.bookingId);
  if (!booking || booking.status !== 'APPROVED') {
    return {
      success: false,
      error: 'Underlying booking is no longer in APPROVED status.',
      statusCode: 400,
    };
  }

  // Re-check slot availability for the amended date/time before applying
  const newStartUtc = zonedLocalToUtcDate(amendment.requestedDate, amendment.requestedStartTime);
  const newEndUtc = zonedLocalToUtcDate(amendment.requestedDate, amendment.requestedEndTime);
  const availability = await checkSlotAvailability(booking.hallId, newStartUtc, newEndUtc);
  const otherBookings = availability.conflictingBookings.filter((b) => b.id !== booking.id);
  if (otherBookings.length > 0 || availability.conflictingMaintenance.length > 0) {
    return {
      success: false,
      error:
        otherBookings.length > 0
          ? `Cannot approve amendment: requested slot overlaps with approved booking ${otherBookings[0].referenceNumber} (${otherBookings[0].eventName}).`
          : `Cannot approve amendment: requested slot overlaps with maintenance window (${availability.conflictingMaintenance[0].title}).`,
      statusCode: 409,
    };
  }

  const setupNoteParts = [
    amendment.requestedRoomLayout ? `Layout: ${amendment.requestedRoomLayout}` : '',
    ...amendment.feeLineItems.map((item) => `${item.label} (₹${item.amount})`),
    amendment.requestedNotes || '',
  ].filter(Boolean);

  const updatedSpecialRequests =
    setupNoteParts.length > 0 ? setupNoteParts.join('; ') : booking.specialRequests || null;

  const applyResult = await applyApprovedAmendmentToBooking({
    bookingId: booking.id,
    startTime: zonedLocalToUtcIso(amendment.requestedDate, amendment.requestedStartTime),
    endTime: zonedLocalToUtcIso(amendment.requestedDate, amendment.requestedEndTime),
    expectedAttendees: amendment.requestedAttendees,
    specialRequests: updatedSpecialRequests,
  });

  if (!applyResult.success || !applyResult.booking) {
    return {
      success: false,
      error: applyResult.error || 'Failed to apply amendment to booking.',
      statusCode: 500,
    };
  }

  const nowIso = new Date().toISOString();
  const notes =
    params.decisionNotes?.trim() ||
    `Amendment ${amendment.amendmentReference} approved and applied by staff.`;

  const updatedAmendment: BookingAmendment = {
    ...amendment,
    status: 'APPROVED',
    reviewedBy: params.actorEmail,
    reviewedAt: nowIso,
    decisionNotes: notes,
    updatedAt: nowIso,
  };

  if (isSupabaseConfigured()) {
    const adminClient = createAdminClient();
    if (adminClient) {
      const { error } = await adminClient
        .from('booking_amendments')
        .update({
          status: 'APPROVED',
          reviewed_by: params.actorEmail,
          reviewed_at: nowIso,
          decision_notes: notes,
          updated_at: nowIso,
        })
        .eq('id', amendment.id);
      if (error && !isMissingTableError(error)) {
        console.error('Amendment approve update error:', error);
      }
    }
  }

  await bookingStore.recordAuditEvent({
    actorId: toNullableUuid(params.actorId),
    actorEmail: params.actorEmail,
    action: 'BOOKING_AMENDMENT_APPROVED',
    entityType: 'BookingAmendment',
    entityId: updatedAmendment.id,
    summary: `Approved and applied amendment ${updatedAmendment.amendmentReference} to ${booking.referenceNumber} (revised total ₹${updatedAmendment.revisedEstimatedTotal.toLocaleString('en-IN')})`,
    metadata: { bookingAmendment: updatedAmendment },
  });

  return {
    success: true,
    amendment: updatedAmendment,
    booking: applyResult.booking,
  };
}

export async function rejectBookingAmendment(params: {
  amendmentId: string;
  actorEmail: string;
  actorId?: string | null;
  decisionNotes: string;
}): Promise<{
  success: boolean;
  amendment?: BookingAmendment;
  error?: string;
  statusCode?: number;
}> {
  const amendment = await getAmendmentById(params.amendmentId);
  if (!amendment) {
    return { success: false, error: 'Amendment request not found.', statusCode: 404 };
  }
  if (amendment.status !== 'PENDING') {
    return {
      success: false,
      error: `Amendment has already been ${amendment.status.toLowerCase()}.`,
      statusCode: 400,
    };
  }

  const nowIso = new Date().toISOString();
  const notes =
    params.decisionNotes.trim() || 'Amendment request declined by facility administration.';

  const updatedAmendment: BookingAmendment = {
    ...amendment,
    status: 'REJECTED',
    reviewedBy: params.actorEmail,
    reviewedAt: nowIso,
    decisionNotes: notes,
    updatedAt: nowIso,
  };

  if (isSupabaseConfigured()) {
    const adminClient = createAdminClient();
    if (adminClient) {
      const { error } = await adminClient
        .from('booking_amendments')
        .update({
          status: 'REJECTED',
          reviewed_by: params.actorEmail,
          reviewed_at: nowIso,
          decision_notes: notes,
          updated_at: nowIso,
        })
        .eq('id', amendment.id);
      if (error && !isMissingTableError(error)) {
        console.error('Amendment reject update error:', error);
      }
    }
  }

  await bookingStore.recordAuditEvent({
    actorId: toNullableUuid(params.actorId),
    actorEmail: params.actorEmail,
    action: 'BOOKING_AMENDMENT_REJECTED',
    entityType: 'BookingAmendment',
    entityId: updatedAmendment.id,
    summary: `Declined amendment ${updatedAmendment.amendmentReference} for ${amendment.bookingReference}`,
    metadata: { bookingAmendment: updatedAmendment },
  });

  return {
    success: true,
    amendment: updatedAmendment,
  };
}
