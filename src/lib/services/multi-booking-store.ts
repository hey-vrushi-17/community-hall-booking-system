import { MultiBookingGroup, MultiBookingItem, UploadedBookingDocument } from '@/types';
import { createAdminClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import {
  bookingStore,
  createBookingRequest,
  getBookingByReference,
} from '@/lib/services/booking-store';
import { checkSlotAvailability } from '@/lib/services/availability-service';
import { getHallById } from '@/lib/services/hall-service';
import { calculateBookingFeeSummary } from '@/lib/config/compliance-config';
import { zonedLocalToUtcDate } from '@/lib/utils/timezone';

interface DatabaseMultiBookingRow {
  id: string;
  group_reference: string;
  user_id: string | null;
  requester_name: string;
  requester_email: string;
  requester_phone: string;
  requester_org: string | null;
  event_name: string;
  event_type: string;
  expected_attendees: number;
  items: MultiBookingItem[] | null;
  total_base_rental_fee: number;
  total_security_deposit: number;
  combined_estimated_total: number;
  created_at: string;
  updated_at: string;
}

function mapMultiBookingRow(row: DatabaseMultiBookingRow): MultiBookingGroup {
  return {
    id: row.id,
    groupReference: row.group_reference,
    userId: row.user_id,
    requesterName: row.requester_name,
    requesterEmail: row.requester_email,
    requesterPhone: row.requester_phone,
    requesterOrg: row.requester_org || undefined,
    eventName: row.event_name,
    eventType: row.event_type,
    expectedAttendees: Number(row.expected_attendees),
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
    Boolean(error.message?.includes('multi_booking_groups'))
  );
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
function toNullableUuid(value?: string | null): string | null {
  return value && UUID_REGEX.test(value) ? value : null;
}

async function reconstructMultiGroupsFromAuditLogs(): Promise<MultiBookingGroup[]> {
  const events = await bookingStore.getAuditEvents();
  const ordered = [...events].sort(
    (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
  );
  const map = new Map<string, MultiBookingGroup>();
  for (const ev of ordered) {
    if (ev.entityType !== 'MultiBooking') continue;
    const grp = ev.metadata?.multiBookingGroup as MultiBookingGroup | undefined;
    if (grp?.groupReference) {
      map.set(grp.groupReference, grp);
    }
  }
  return Array.from(map.values()).sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

export async function getMultiBookingGroupByReference(
  groupReference: string
): Promise<MultiBookingGroup | null> {
  const refUpper = groupReference.trim().toUpperCase();
  let group: MultiBookingGroup | null = null;

  if (isSupabaseConfigured()) {
    const adminClient = createAdminClient();
    if (adminClient) {
      const { data, error } = await adminClient
        .from('multi_booking_groups')
        .select('*')
        .eq('group_reference', refUpper)
        .maybeSingle();
      if (!error && data) {
        group = mapMultiBookingRow(data as unknown as DatabaseMultiBookingRow);
      } else if (error && !isMissingTableError(error)) {
        console.error('Multi-booking fetch error:', error);
      }
    }
  }

  if (!group) {
    const fromAudit = await reconstructMultiGroupsFromAuditLogs();
    group = fromAudit.find((g) => g.groupReference.toUpperCase() === refUpper) || null;
  }

  if (!group) return null;

  // Refresh live status of each child booking
  const refreshedItems = await Promise.all(
    group.items.map(async (item) => {
      const live = await getBookingByReference(item.referenceNumber);
      return live ? { ...item, status: live.status } : item;
    })
  );

  return {
    ...group,
    items: refreshedItems,
  };
}

export async function createMultiBookingApplication(params: {
  requesterName: string;
  requesterEmail: string;
  requesterPhone: string;
  requesterOrg?: string;
  eventName: string;
  eventType: string;
  expectedAttendees: number;
  specialRequests?: string;
  agreeToTerms: boolean;
  marketingOptIn?: boolean;
  documents?: UploadedBookingDocument[];
  slots: Array<{
    hallId: string;
    bookingDate: string;
    startTime: string;
    endTime: string;
  }>;
  userId?: string | null;
}): Promise<MultiBookingGroup> {
  if (!params.slots || params.slots.length < 2) {
    throw new Error('Please include at least 2 hall/date slots in a multi-hall application.');
  }

  const resolvedSlots: Array<{
    hallId: string;
    hallName: string;
    hourlyRate: number;
    bookingDate: string;
    startTime: string;
    endTime: string;
    startUtc: Date;
    endUtc: Date;
    durationHours: number;
    baseRentalFee: number;
    securityDeposit: number;
    estimatedTotal: number;
  }> = [];

  for (let i = 0; i < params.slots.length; i++) {
    const slot = params.slots[i];
    const hall = await getHallById(slot.hallId);
    if (!hall || !hall.isActive) {
      throw new Error(`Slot #${i + 1}: Selected community hall is not active or does not exist.`);
    }
    if (params.expectedAttendees > hall.capacity) {
      throw new Error(
        `Slot #${i + 1}: Expected attendees (${params.expectedAttendees}) exceeds ${hall.name} capacity (${hall.capacity}).`
      );
    }

    const startUtc = zonedLocalToUtcDate(slot.bookingDate, slot.startTime);
    const endUtc = zonedLocalToUtcDate(slot.bookingDate, slot.endTime);
    if (endUtc <= startUtc) {
      throw new Error(`Slot #${i + 1}: End time must be after start time.`);
    }

    // Intra-application overlap check
    const selfConflict = resolvedSlots.find(
      (prev) =>
        prev.hallId === slot.hallId &&
        startUtc < prev.endUtc &&
        endUtc > prev.startUtc
    );
    if (selfConflict) {
      throw new Error(
        `Slot #${i + 1} (${hall.name} on ${slot.bookingDate}) overlaps with another slot in this same application.`
      );
    }

    const availability = await checkSlotAvailability(slot.hallId, startUtc, endUtc);
    if (!availability.isAvailable) {
      throw new Error(
        `Slot #${i + 1} (${hall.name} on ${slot.bookingDate}, ${slot.startTime}–${slot.endTime}) is unavailable: ${availability.message}`
      );
    }

    const fee = calculateBookingFeeSummary(hall.hourlyRate, slot.startTime, slot.endTime);
    if (!fee) {
      throw new Error(`Slot #${i + 1}: Invalid time range (${slot.startTime}–${slot.endTime}).`);
    }
    resolvedSlots.push({
      hallId: hall.id,
      hallName: hall.name,
      hourlyRate: hall.hourlyRate,
      bookingDate: slot.bookingDate,
      startTime: slot.startTime,
      endTime: slot.endTime,
      startUtc,
      endUtc,
      durationHours: fee.durationHours,
      baseRentalFee: fee.baseRentalFee,
      securityDeposit: fee.securityDeposit,
      estimatedTotal: fee.estimatedTotalDueOnApproval,
    });
  }

  const groupReference = `MBK-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
  const items: MultiBookingItem[] = [];

  for (const s of resolvedSlots) {
    const child = await createBookingRequest(
      {
        hallId: s.hallId,
        requesterName: params.requesterName,
        requesterEmail: params.requesterEmail,
        requesterPhone: params.requesterPhone,
        requesterOrg: params.requesterOrg || '',
        eventName: `${params.eventName} [${groupReference}]`,
        eventType: params.eventType as Parameters<typeof createBookingRequest>[0]['eventType'],
        expectedAttendees: params.expectedAttendees,
        bookingDate: s.bookingDate,
        startTime: s.startTime,
        endTime: s.endTime,
        specialRequests: [
          `Part of Multi-Hall Application ${groupReference}`,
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
      hallId: s.hallId,
      hallName: s.hallName,
      bookingDate: s.bookingDate,
      startTime: s.startTime,
      endTime: s.endTime,
      durationHours: s.durationHours,
      baseRentalFee: s.baseRentalFee,
      securityDeposit: s.securityDeposit,
      estimatedTotal: s.estimatedTotal,
      status: child.status,
    });
  }

  const totalBaseRentalFee = items.reduce((sum, it) => sum + it.baseRentalFee, 0);
  const totalSecurityDeposit = items.reduce((sum, it) => sum + it.securityDeposit, 0);
  const combinedEstimatedTotal = items.reduce((sum, it) => sum + it.estimatedTotal, 0);
  const nowIso = new Date().toISOString();

  const group: MultiBookingGroup = {
    id: `mbk-${Date.now().toString(36)}-${Math.floor(1000 + Math.random() * 9000)}`,
    groupReference,
    userId: toNullableUuid(params.userId),
    requesterName: params.requesterName.trim(),
    requesterEmail: params.requesterEmail.trim(),
    requesterPhone: params.requesterPhone.trim(),
    requesterOrg: params.requesterOrg?.trim() || undefined,
    eventName: params.eventName.trim(),
    eventType: params.eventType,
    expectedAttendees: params.expectedAttendees,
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
      await adminClient.from('multi_booking_groups').insert({
        id: group.id,
        group_reference: group.groupReference,
        user_id: group.userId,
        requester_name: group.requesterName,
        requester_email: group.requesterEmail,
        requester_phone: group.requesterPhone,
        requester_org: group.requesterOrg || null,
        event_name: group.eventName,
        event_type: group.eventType,
        expected_attendees: group.expectedAttendees,
        items: group.items,
        total_base_rental_fee: group.totalBaseRentalFee,
        total_security_deposit: group.totalSecurityDeposit,
        combined_estimated_total: group.combinedEstimatedTotal,
        created_at: group.createdAt,
        updated_at: group.updatedAt,
      });
    }
  }

  await bookingStore.recordAuditEvent({
    actorId: group.userId,
    actorEmail: group.requesterEmail,
    action: 'MULTI_BOOKING_CREATED',
    entityType: 'MultiBooking',
    entityId: group.id,
    summary: `Submitted multi-hall application ${group.groupReference} (${items.length} slots, combined ₹${combinedEstimatedTotal.toLocaleString()})`,
    metadata: { multiBookingGroup: group },
  });

  return group;
}
