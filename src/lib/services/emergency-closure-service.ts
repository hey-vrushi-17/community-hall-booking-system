import { Booking, Hall, MaintenanceWindow } from '@/types';
import {
  bookingStore,
  createBookingRequest,
  getAllBookings,
  getAllMaintenance,
  getBookingById,
  createMaintenanceWindow,
} from '@/lib/services/booking-store';
import { checkSlotAvailability } from '@/lib/services/availability-service';
import { sendMaintenanceImpactEmail } from '@/lib/services/email-service';
import { ActorInfo, getAllHalls, getHallById } from '@/lib/services/hall-service';
import { MAX_ADVANCE_BOOKING_DAYS } from '@/lib/config/site-config';
import { getAppTodayDateString, zonedLocalToUtcDate } from '@/lib/utils/timezone';

export interface AffectedBookingsSummary {
  approved: Booking[];
  pending: Booking[];
  all: Booking[];
}

export async function findAffectedBookingsForClosure(params: {
  hallId: string;
  startTime: string;
  endTime: string;
}): Promise<AffectedBookingsSummary> {
  const startMs = new Date(params.startTime).getTime();
  const endMs = new Date(params.endTime).getTime();
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) {
    return { approved: [], pending: [], all: [] };
  }

  const allBookings = await getAllBookings();
  const overlapping = allBookings.filter((b) => {
    if (b.hallId !== params.hallId) return false;
    if (b.status !== 'APPROVED' && b.status !== 'PENDING') return false;
    const bs = new Date(b.startTime).getTime();
    const be = new Date(b.endTime).getTime();
    return startMs < be && endMs > bs;
  });

  const approved = overlapping.filter((b) => b.status === 'APPROVED');
  const pending = overlapping.filter((b) => b.status === 'PENDING');
  return { approved, pending, all: overlapping };
}

export async function triggerEmergencyClosure(
  params: {
    hallId: string;
    title: string;
    reason: string;
    startTime: string;
    endTime: string;
  },
  actor?: ActorInfo
): Promise<{
  success: boolean;
  error?: string;
  maintenance?: MaintenanceWindow;
  affectedBookings: Booking[];
  notifiedCount: number;
  failedEmailCount: number;
}> {
  const emergencyTitle = params.title.trim().startsWith('[EMERGENCY]')
    ? params.title.trim()
    : `[EMERGENCY] ${params.title.trim()}`;

  const maintResult = await createMaintenanceWindow(
    {
      hallId: params.hallId,
      title: emergencyTitle,
      reason: params.reason.trim(),
      startTime: params.startTime,
      endTime: params.endTime,
      allowOverlapWithApproved: true,
    },
    actor
  );

  if (!maintResult.success || !maintResult.maintenance) {
    return {
      success: false,
      error: maintResult.error || 'Failed to create emergency closure window.',
      affectedBookings: [],
      notifiedCount: 0,
      failedEmailCount: 0,
    };
  }

  const affected = await findAffectedBookingsForClosure({
    hallId: params.hallId,
    startTime: params.startTime,
    endTime: params.endTime,
  });

  let notifiedCount = 0;
  let failedEmailCount = 0;

  for (const booking of affected.all) {
    const emailRes = await sendMaintenanceImpactEmail({
      booking,
      maintenance: maintResult.maintenance,
    });
    if (emailRes.sent) {
      notifiedCount += 1;
    } else {
      failedEmailCount += 1;
    }
  }

  await bookingStore.recordAuditEvent({
    actorId: actor?.id || null,
    actorEmail: actor?.email || 'admin@civic.example',
    action: 'EMERGENCY_CLOSURE_DECLARED',
    entityType: 'MaintenanceWindow',
    entityId: maintResult.maintenance.id,
    summary: `Emergency closure "${maintResult.maintenance.title}" activated for ${maintResult.maintenance.hallName || params.hallId}: ${affected.all.length} booking(s) affected, ${notifiedCount} notified`,
    metadata: {
      emergencyClosure: true,
      hallId: params.hallId,
      startTime: params.startTime,
      endTime: params.endTime,
      affectedReferences: affected.all.map((b) => b.referenceNumber),
      notifiedCount,
      failedEmailCount,
    },
  });

  return {
    success: true,
    maintenance: maintResult.maintenance,
    affectedBookings: affected.all,
    notifiedCount,
    failedEmailCount,
  };
}

export interface BookingClosureImpact {
  isClosed: boolean;
  closure?: MaintenanceWindow;
  alternativeHalls: Hall[];
}

export async function getEmergencyClosureImpactForBooking(
  bookingId: string
): Promise<BookingClosureImpact> {
  const booking = await getBookingById(bookingId);
  if (!booking || (booking.status !== 'APPROVED' && booking.status !== 'PENDING')) {
    return { isClosed: false, alternativeHalls: [] };
  }

  const allMaint = await getAllMaintenance();
  const bs = new Date(booking.startTime).getTime();
  const be = new Date(booking.endTime).getTime();

  const overlappingClosure = allMaint.find((m) => {
    if (m.hallId !== booking.hallId) return false;
    if (m.status !== 'SCHEDULED' && m.status !== 'IN_PROGRESS') return false;
    const ms = new Date(m.startTime).getTime();
    const me = new Date(m.endTime).getTime();
    return bs < me && be > ms;
  });

  if (!overlappingClosure) {
    return { isClosed: false, alternativeHalls: [] };
  }

  const allHalls = await getAllHalls();
  const alternativeHalls = allHalls.filter(
    (h) => h.isActive && h.id !== booking.hallId && h.capacity >= booking.expectedAttendees
  );

  return {
    isClosed: true,
    closure: overlappingClosure,
    alternativeHalls,
  };
}

export async function submitClosureRebookingRequest(
  params: {
    bookingId: string;
    requesterEmail: string;
    targetHallId: string;
    requestedDate: string;
    requestedStartTime: string;
    requestedEndTime: string;
    notes?: string;
    userId?: string | null;
  },
  options?: { allowPastDatesForTests?: boolean }
): Promise<{
  success: boolean;
  newBooking?: Booking;
  error?: string;
  statusCode?: number;
}> {
  const original = await getBookingById(params.bookingId);
  if (!original) {
    return { success: false, error: 'Original booking not found.', statusCode: 404 };
  }

  const emailMatches =
    original.requesterEmail.trim().toLowerCase() === params.requesterEmail.trim().toLowerCase();
  const userMatches = Boolean(params.userId && original.userId && params.userId === original.userId);
  if (!emailMatches && !userMatches) {
    return {
      success: false,
      error: 'Provided email does not match the booking requester.',
      statusCode: 403,
    };
  }

  const targetHall = await getHallById(params.targetHallId);
  if (!targetHall || !targetHall.isActive) {
    return {
      success: false,
      error: 'Selected replacement venue is not active or not found.',
      statusCode: 400,
    };
  }

  if (original.expectedAttendees > targetHall.capacity) {
    return {
      success: false,
      error: `Expected attendees (${original.expectedAttendees}) exceeds ${targetHall.name} capacity (${targetHall.capacity}).`,
      statusCode: 422,
    };
  }

  if (params.requestedEndTime <= params.requestedStartTime) {
    return { success: false, error: 'End time must be after start time.', statusCode: 422 };
  }

  const openTime = targetHall.operatingHours?.open || '08:00';
  const closeTime = targetHall.operatingHours?.close || '22:00';
  if (params.requestedStartTime < openTime || params.requestedEndTime > closeTime) {
    return {
      success: false,
      error: `Requested hours (${params.requestedStartTime}–${params.requestedEndTime}) must fall within ${targetHall.name} operating hours (${openTime}–${closeTime}).`,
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

  const startUtc = zonedLocalToUtcDate(params.requestedDate, params.requestedStartTime);
  const endUtc = zonedLocalToUtcDate(params.requestedDate, params.requestedEndTime);
  const availability = await checkSlotAvailability(targetHall.id, startUtc, endUtc);
  if (!availability.isAvailable) {
    return {
      success: false,
      error: `Requested slot at ${targetHall.name} is unavailable: ${availability.message}`,
      statusCode: 409,
    };
  }

  const newBooking = await createBookingRequest(
    {
      hallId: targetHall.id,
      requesterName: original.requesterName,
      requesterEmail: original.requesterEmail,
      requesterPhone: original.requesterPhone,
      requesterOrg: original.requesterOrg || '',
      eventName: original.eventName,
      eventType: original.eventType as Parameters<typeof createBookingRequest>[0]['eventType'],
      expectedAttendees: original.expectedAttendees,
      bookingDate: params.requestedDate,
      startTime: params.requestedStartTime,
      endTime: params.requestedEndTime,
      specialRequests: [
        `Rebooking requested due to emergency closure of ${original.hallName || original.hallId} (Original Ref: ${original.referenceNumber})`,
        params.notes?.trim() || '',
      ]
        .filter(Boolean)
        .join(' — '),
      agreeToTerms: true as const,
      marketingOptIn: false,
      allowDuplicateBooking: true,
      equipmentRequests: [],
      documents: (original.documents || []) as Parameters<
        typeof createBookingRequest
      >[0]['documents'],
    },
    params.userId ?? original.userId ?? null
  );

  await bookingStore.recordAuditEvent({
    actorId: params.userId ?? original.userId ?? null,
    actorEmail: original.requesterEmail,
    action: 'CLOSURE_REBOOKING_REQUESTED',
    entityType: 'Booking',
    entityId: original.id,
    summary: `Affected booking ${original.referenceNumber} submitted closure rebooking request ${newBooking.referenceNumber} (${targetHall.name} on ${params.requestedDate})`,
    metadata: {
      originalReference: original.referenceNumber,
      newBookingId: newBooking.id,
      newReference: newBooking.referenceNumber,
      targetHallId: targetHall.id,
    },
  });

  return { success: true, newBooking };
}
