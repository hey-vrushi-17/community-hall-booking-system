import { MultiBookingGroup, MultiBookingItem, UploadedBookingDocument } from '@/types';
import { createAdminClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import {
  bookingStore,
  createBookingRequest,
  getBookingById,
  getBookingByReference,
  rejectBooking,
} from '@/lib/services/booking-store';
import { checkSlotAvailability } from '@/lib/services/availability-service';
import { getHallById } from '@/lib/services/hall-service';
import { calculateBookingFeeSummary } from '@/lib/config/compliance-config';
import { zonedLocalToUtcDate } from '@/lib/utils/timezone';
import { sendBookingNotificationEmail } from '@/lib/services/email-service';
import {
  notifyCustomerBookingApproved,
  notifyCustomerBookingRejected,
} from '@/lib/services/in-app-notification-service';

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
  combined_capacity?: number | null;
  status?: 'PENDING' | 'APPROVED' | 'REJECTED' | null;
  items: MultiBookingItem[] | null;
  total_base_rental_fee: number;
  total_security_deposit: number;
  combined_estimated_total: number;
  reviewed_by?: string | null;
  reviewed_at?: string | null;
  decision_notes?: string | null;
  created_at: string;
  updated_at: string;
}

function deriveGroupStatus(
  items: MultiBookingItem[],
  explicitStatus?: 'PENDING' | 'APPROVED' | 'REJECTED' | null
): 'PENDING' | 'APPROVED' | 'REJECTED' {
  if (items.length > 0) {
    if (items.every((it) => it.status === 'APPROVED')) return 'APPROVED';
    if (items.every((it) => it.status === 'REJECTED')) return 'REJECTED';
  }
  return explicitStatus || 'PENDING';
}

function mapMultiBookingRow(row: DatabaseMultiBookingRow): MultiBookingGroup {
  const items = Array.isArray(row.items) ? row.items : [];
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
    combinedCapacity:
      typeof row.combined_capacity === 'number' && row.combined_capacity > 0
        ? row.combined_capacity
        : undefined,
    status: deriveGroupStatus(items, row.status),
    items,
    totalBaseRentalFee: Number(row.total_base_rental_fee),
    totalSecurityDeposit: Number(row.total_security_deposit),
    combinedEstimatedTotal: Number(row.combined_estimated_total),
    reviewedBy: row.reviewed_by || null,
    reviewedAt: row.reviewed_at || null,
    decisionNotes: row.decision_notes || null,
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

async function refreshGroupItems(group: MultiBookingGroup): Promise<MultiBookingGroup> {
  const refreshedItems = await Promise.all(
    group.items.map(async (item) => {
      const live = await getBookingByReference(item.referenceNumber);
      return live ? { ...item, status: live.status } : item;
    })
  );

  return {
    ...group,
    items: refreshedItems,
    status: deriveGroupStatus(refreshedItems, group.status),
  };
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
  return refreshGroupItems(group);
}

export async function getMultiBookingGroupById(
  id: string
): Promise<MultiBookingGroup | null> {
  let group: MultiBookingGroup | null = null;
  if (isSupabaseConfigured()) {
    const adminClient = createAdminClient();
    if (adminClient) {
      const { data, error } = await adminClient
        .from('multi_booking_groups')
        .select('*')
        .eq('id', id)
        .maybeSingle();
      if (!error && data) {
        group = mapMultiBookingRow(data as unknown as DatabaseMultiBookingRow);
      } else if (error && !isMissingTableError(error)) {
        console.error('Multi-booking fetch by id error:', error);
      }
    }
  }

  if (!group) {
    const fromAudit = await reconstructMultiGroupsFromAuditLogs();
    group = fromAudit.find((g) => g.id === id) || null;
  }

  if (!group) return null;
  return refreshGroupItems(group);
}

export async function listAllMultiBookingGroups(): Promise<MultiBookingGroup[]> {
  let groups: MultiBookingGroup[] = [];

  if (isSupabaseConfigured()) {
    const adminClient = createAdminClient();
    if (adminClient) {
      const { data, error } = await adminClient
        .from('multi_booking_groups')
        .select('*')
        .order('created_at', { ascending: false });
      if (!error && data) {
        groups = (data as unknown as DatabaseMultiBookingRow[]).map(mapMultiBookingRow);
      } else if (error && !isMissingTableError(error)) {
        console.error('List multi-bookings error:', error);
      }
    }
  }

  if (groups.length === 0) {
    groups = await reconstructMultiGroupsFromAuditLogs();
  }

  return Promise.all(groups.map(refreshGroupItems));
}

export async function listMultiBookingGroupsForUser(
  userId?: string | null,
  userEmail?: string | null
): Promise<MultiBookingGroup[]> {
  const all = await listAllMultiBookingGroups();
  const emailLower = userEmail?.trim().toLowerCase() || '';
  return all.filter(
    (g) =>
      (userId && g.userId === userId) ||
      (emailLower && g.requesterEmail.toLowerCase() === emailLower)
  );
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
    hallCapacity: number;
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

  const distinctHallCapacities = new Map<string, number>();
  for (let i = 0; i < params.slots.length; i++) {
    const slot = params.slots[i];
    const hall = await getHallById(slot.hallId);
    if (!hall || !hall.isActive) {
      throw new Error(`Slot #${i + 1}: Selected community hall is not active or does not exist.`);
    }
    distinctHallCapacities.set(hall.id, hall.capacity);
  }
  const combinedCapacity = Array.from(distinctHallCapacities.values()).reduce(
    (sum, cap) => sum + cap,
    0
  );

  for (let i = 0; i < params.slots.length; i++) {
    const slot = params.slots[i];
    const hall = await getHallById(slot.hallId);
    if (!hall || !hall.isActive) {
      throw new Error(`Slot #${i + 1}: Selected community hall is not active or does not exist.`);
    }
    const maxCapacityForRequest =
      distinctHallCapacities.size > 1 ? combinedCapacity : hall.capacity;
    if (params.expectedAttendees > maxCapacityForRequest) {
      throw new Error(
        `Slot #${i + 1}: Expected attendees (${params.expectedAttendees}) exceeds capacity (${maxCapacityForRequest}).`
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
      hallCapacity: hall.capacity,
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
        expectedAttendees: Math.min(params.expectedAttendees, s.hallCapacity),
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
    combinedCapacity,
    status: 'PENDING',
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
        combined_capacity: combinedCapacity,
        status: 'PENDING',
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

export async function approveMultiBookingGroupAtomically(
  groupId: string,
  reviewedBy: string,
  decisionNotes?: string,
  reviewerId?: string | null
): Promise<{ success: boolean; group?: MultiBookingGroup; error?: string }> {
  const existing = await getMultiBookingGroupById(groupId);
  if (!existing) {
    return { success: false, error: 'Multi-hall booking group not found.' };
  }

  const notes =
    decisionNotes?.trim() || 'Approved atomically as multi-hall group application.';

  if (isSupabaseConfigured()) {
    const adminClient = createAdminClient();
    if (!adminClient) {
      return { success: false, error: 'Supabase admin client is unavailable.' };
    }

    const { data: rpcRow, error: rpcError } = await adminClient.rpc(
      'approve_multi_booking_group_tx',
      {
        p_group_id: groupId,
        p_admin_id: toNullableUuid(reviewerId),
        p_notes: notes,
        p_actor_email: reviewedBy,
      }
    );

    if (rpcError) {
      return {
        success: false,
        error: rpcError.message || 'Atomic multi-hall approval failed due to a conflict.',
      };
    }

    const updated =
      (Array.isArray(rpcRow) ? rpcRow[0] : rpcRow)
        ? mapMultiBookingRow((Array.isArray(rpcRow) ? rpcRow[0] : rpcRow) as DatabaseMultiBookingRow)
        : await getMultiBookingGroupById(groupId);

    if (updated) {
      for (const item of updated.items) {
        const b = await getBookingById(item.bookingId);
        if (b && b.status === 'APPROVED') {
          await sendBookingNotificationEmail('APPROVED', b).catch(() => undefined);
          await notifyCustomerBookingApproved(b).catch(() => undefined);
        }
      }
    }

    return updated
      ? { success: true, group: updated }
      : { success: false, error: 'Approved multi-hall group could not be reloaded.' };
  }

  // In-memory atomic verification: check all slots first before approving any
  const childBookings = await Promise.all(
    existing.items.map((item) => getBookingById(item.bookingId))
  );

  for (let i = 0; i < childBookings.length; i++) {
    const child = childBookings[i];
    if (!child) {
      return {
        success: false,
        error: `Child booking ${existing.items[i]?.referenceNumber || ''} was not found.`,
      };
    }
    if (child.status === 'CANCELLED' || child.status === 'REJECTED') {
      return {
        success: false,
        error: `Cannot approve group atomically: ${child.referenceNumber} is ${child.status}.`,
      };
    }
    if (child.status !== 'APPROVED') {
      const avail = await checkSlotAvailability(
        child.hallId,
        new Date(child.startTime),
        new Date(child.endTime)
      );
      if (!avail.isAvailable) {
        return {
          success: false,
          error: `Cannot approve group atomically: ${child.hallName} (${existing.items[i].bookingDate} ${existing.items[i].startTime}–${existing.items[i].endTime}) is unavailable — ${avail.message}`,
        };
      }
    }
  }

  // All verified clear: approve every child booking
  const nowIso = new Date().toISOString();
  for (const child of childBookings) {
    if (!child || child.status === 'APPROVED') continue;
    const res = await bookingStore.approveBookingWithConcurrencyCheck(
      child.id,
      reviewedBy,
      notes,
      reviewerId
    );
    if (!res.success) {
      return {
        success: false,
        error: res.error || `Failed to approve ${child.referenceNumber}.`,
      };
    }
    if (res.booking) {
      await sendBookingNotificationEmail('APPROVED', res.booking).catch(() => undefined);
      await notifyCustomerBookingApproved(res.booking).catch(() => undefined);
    }
  }

  const approvedGroup: MultiBookingGroup = {
    ...existing,
    status: 'APPROVED',
    items: existing.items.map((it) => ({ ...it, status: 'APPROVED' })),
    reviewedBy: reviewedBy,
    reviewedAt: nowIso,
    decisionNotes: notes,
    updatedAt: nowIso,
  };

  await bookingStore.recordAuditEvent({
    actorId: toNullableUuid(reviewerId),
    actorEmail: reviewedBy,
    action: 'APPROVE_MULTI_BOOKING_GROUP',
    entityType: 'MultiBooking',
    entityId: approvedGroup.id,
    summary: `Atomically approved multi-hall group ${approvedGroup.groupReference}`,
    metadata: { multiBookingGroup: approvedGroup },
  });

  return { success: true, group: approvedGroup };
}

export async function rejectMultiBookingGroup(
  groupId: string,
  reviewedBy: string,
  decisionNotes: string,
  reviewerId?: string | null
): Promise<{ success: boolean; group?: MultiBookingGroup; error?: string }> {
  const existing = await getMultiBookingGroupById(groupId);
  if (!existing) {
    return { success: false, error: 'Multi-hall booking group not found.' };
  }

  const notes = decisionNotes?.trim() || 'Declined by municipal facility administrator.';
  for (const item of existing.items) {
    const child = await getBookingById(item.bookingId);
    if (child && child.status === 'PENDING') {
      const res = await rejectBooking(child.id, reviewedBy, notes, reviewerId);
      if (res.booking) {
        await sendBookingNotificationEmail('DECLINED', res.booking).catch(() => undefined);
        await notifyCustomerBookingRejected(res.booking, notes).catch(() => undefined);
      }
    }
  }

  const nowIso = new Date().toISOString();
  const rejectedGroup: MultiBookingGroup = {
    ...existing,
    status: 'REJECTED',
    items: existing.items.map((it) =>
      it.status === 'PENDING' ? { ...it, status: 'REJECTED' } : it
    ),
    reviewedBy,
    reviewedAt: nowIso,
    decisionNotes: notes,
    updatedAt: nowIso,
  };

  if (isSupabaseConfigured()) {
    const adminClient = createAdminClient();
    if (adminClient) {
      await adminClient
        .from('multi_booking_groups')
        .update({
          status: 'REJECTED',
          items: rejectedGroup.items,
          reviewed_by: toNullableUuid(reviewerId),
          reviewed_at: nowIso,
          decision_notes: notes,
          updated_at: nowIso,
        })
        .eq('id', groupId);
    }
  }

  await bookingStore.recordAuditEvent({
    actorId: toNullableUuid(reviewerId),
    actorEmail: reviewedBy,
    action: 'REJECT_MULTI_BOOKING_GROUP',
    entityType: 'MultiBooking',
    entityId: rejectedGroup.id,
    summary: `Declined multi-hall group ${rejectedGroup.groupReference}`,
    metadata: { multiBookingGroup: rejectedGroup },
  });

  return { success: true, group: rejectedGroup };
}
