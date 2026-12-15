import { z } from 'zod';
import {
  AuditEvent,
  Booking,
  DataRetentionPolicy,
  RetentionRecordStatus,
  RetentionReviewCandidate,
} from '@/types';
import { isSupabaseConfigured, rethrowNextControlFlowError } from '@/lib/supabase/config';
import { createAdminClient } from '@/lib/supabase/server';
import {
  bookingStore,
  getAllBookings,
  getBookingById,
  getBookingDocuments,
} from '@/lib/services/booking-store';

export const RetentionPolicyInputSchema = z.object({
  approvedBookingRetentionDays: z.coerce
    .number()
    .int('Must be a whole number of days.')
    .min(30, 'Approved booking retention must be at least 30 days.')
    .max(3650, 'Maximum retention is 3650 days (10 years).'),
  closedBookingRetentionDays: z.coerce
    .number()
    .int('Must be a whole number of days.')
    .min(7, 'Closed booking retention must be at least 7 days.')
    .max(3650, 'Maximum retention is 3650 days.'),
  documentRetentionDays: z.coerce
    .number()
    .int('Must be a whole number of days.')
    .min(7, 'Document retention must be at least 7 days.')
    .max(3650, 'Maximum retention is 3650 days.'),
  autoArchiveEnabled: z.boolean().default(false),
  policyVersion: z.string().trim().min(1).max(32).default('2026.1'),
});

export const RetentionActionSchema = z.object({
  bookingId: z.string().min(1, 'Booking ID is required.'),
  action: z.enum(['REVIEW', 'ARCHIVE', 'REMOVE_DOCUMENTS', 'REMOVE_RECORD']),
  notes: z.string().trim().max(500).optional(),
});

interface DatabasePolicyRow {
  id: string;
  approved_booking_retention_days: number;
  closed_booking_retention_days: number;
  document_retention_days: number;
  auto_archive_enabled: boolean;
  policy_version: string;
  updated_by: string | null;
  updated_at: string;
}

const DEFAULT_POLICY: DataRetentionPolicy = {
  approvedBookingRetentionDays: 730,
  closedBookingRetentionDays: 365,
  documentRetentionDays: 180,
  autoArchiveEnabled: false,
  policyVersion: '2026.1',
  updatedBy: 'system@civicspaces.local',
  updatedAt: new Date().toISOString(),
};

let runtimePolicy: DataRetentionPolicy = { ...DEFAULT_POLICY };
const runtimeRetentionMeta = new Map<
  string,
  {
    retentionStatus: RetentionRecordStatus;
    retentionReviewedAt?: string | null;
    retentionReviewedBy?: string | null;
    retentionNotes?: string | null;
    documentsPurged?: boolean;
  }
>();

function mapPolicyRow(row: DatabasePolicyRow): DataRetentionPolicy {
  return {
    approvedBookingRetentionDays: Number(row.approved_booking_retention_days),
    closedBookingRetentionDays: Number(row.closed_booking_retention_days),
    documentRetentionDays: Number(row.document_retention_days),
    autoArchiveEnabled: Boolean(row.auto_archive_enabled),
    policyVersion: row.policy_version,
    updatedBy: row.updated_by,
    updatedAt: row.updated_at,
  };
}

export async function getDataRetentionPolicy(): Promise<DataRetentionPolicy> {
  if (isSupabaseConfigured()) {
    try {
      const adminClient = createAdminClient();
      if (adminClient) {
        const { data, error } = await adminClient
          .from('data_retention_policy')
          .select('*')
          .eq('id', 'default')
          .maybeSingle();

        if (!error && data) {
          return mapPolicyRow(data as unknown as DatabasePolicyRow);
        }
      }
    } catch (err) {
      rethrowNextControlFlowError(err);
    }
  }

  return runtimePolicy;
}

export async function updateDataRetentionPolicy(
  input: z.infer<typeof RetentionPolicyInputSchema>,
  actor: { id?: string | null; email: string }
): Promise<DataRetentionPolicy> {
  const nowIso = new Date().toISOString();
  const nextPolicy: DataRetentionPolicy = {
    approvedBookingRetentionDays: input.approvedBookingRetentionDays,
    closedBookingRetentionDays: input.closedBookingRetentionDays,
    documentRetentionDays: input.documentRetentionDays,
    autoArchiveEnabled: input.autoArchiveEnabled,
    policyVersion: input.policyVersion,
    updatedBy: actor.email,
    updatedAt: nowIso,
  };

  if (isSupabaseConfigured()) {
    try {
      const adminClient = createAdminClient();
      if (adminClient) {
        const { data, error } = await adminClient
          .from('data_retention_policy')
          .upsert(
            {
              id: 'default',
              approved_booking_retention_days: nextPolicy.approvedBookingRetentionDays,
              closed_booking_retention_days: nextPolicy.closedBookingRetentionDays,
              document_retention_days: nextPolicy.documentRetentionDays,
              auto_archive_enabled: nextPolicy.autoArchiveEnabled,
              policy_version: nextPolicy.policyVersion,
              updated_by: actor.email,
              updated_at: nowIso,
            },
            { onConflict: 'id' }
          )
          .select('*')
          .single();

        if (!error && data) {
          const saved = mapPolicyRow(data as unknown as DatabasePolicyRow);
          await recordRetentionAudit('DATA_RETENTION_POLICY_UPDATED', 'Settings', 'default', actor, `Updated retention policy (Approved: ${saved.approvedBookingRetentionDays}d, Closed: ${saved.closedBookingRetentionDays}d, Docs: ${saved.documentRetentionDays}d)`);
          return saved;
        }
      }
    } catch (err) {
      rethrowNextControlFlowError(err);
    }
  }

  runtimePolicy = nextPolicy;
  await recordRetentionAudit(
    'DATA_RETENTION_POLICY_UPDATED',
    'Settings',
    'default',
    actor,
    `Updated retention policy (Approved: ${nextPolicy.approvedBookingRetentionDays}d, Closed: ${nextPolicy.closedBookingRetentionDays}d, Docs: ${nextPolicy.documentRetentionDays}d)`
  );
  return runtimePolicy;
}

export function evaluateBookingRetention(
  booking: Booking,
  policy: DataRetentionPolicy,
  documentCount: number,
  nowDate: Date = new Date()
): RetentionReviewCandidate {
  const override = runtimeRetentionMeta.get(booking.id);
  const retentionStatus: RetentionRecordStatus =
    override?.retentionStatus || booking.retentionStatus || 'ACTIVE';
  const effectiveDocCount = override?.documentsPurged ? 0 : documentCount;

  const anchorMs = Math.max(
    new Date(booking.endTime).getTime(),
    new Date(booking.createdAt).getTime()
  );
  const ageDays = Math.max(
    0,
    Math.floor((nowDate.getTime() - anchorMs) / (1000 * 60 * 60 * 24))
  );

  const applicableRetentionDays =
    booking.status === 'APPROVED'
      ? policy.approvedBookingRetentionDays
      : policy.closedBookingRetentionDays;

  const bookingDueForRetention =
    retentionStatus === 'ACTIVE' && ageDays >= applicableRetentionDays;
  const documentsDueForRetention =
    effectiveDocCount > 0 && ageDays >= policy.documentRetentionDays;

  return {
    bookingId: booking.id,
    referenceNumber: booking.referenceNumber,
    hallName: booking.hallName || 'Community Hall',
    eventName: booking.eventName,
    bookingStatus: booking.status,
    requesterName: booking.requesterName,
    requesterEmail: booking.requesterEmail,
    eventEndTime: booking.endTime,
    createdAt: booking.createdAt,
    ageDays,
    applicableRetentionDays,
    documentRetentionDays: policy.documentRetentionDays,
    documentCount: effectiveDocCount,
    bookingDueForRetention,
    documentsDueForRetention,
    retentionStatus,
    retentionReviewedAt: override?.retentionReviewedAt ?? booking.retentionReviewedAt ?? null,
    retentionReviewedBy: override?.retentionReviewedBy ?? booking.retentionReviewedBy ?? null,
    retentionNotes: override?.retentionNotes ?? booking.retentionNotes ?? null,
  };
}

export async function listRetentionCandidates(nowDate: Date = new Date()): Promise<{
  policy: DataRetentionPolicy;
  candidates: RetentionReviewCandidate[];
  summary: {
    totalRecords: number;
    dueForReviewCount: number;
    documentsDueCount: number;
    archivedCount: number;
    removedCount: number;
  };
}> {
  const [policy, bookings] = await Promise.all([
    getDataRetentionPolicy(),
    getAllBookings(),
  ]);

  const candidates = await Promise.all(
    bookings.map(async (b) => {
      let docCount = b.documents?.length || 0;
      if (docCount === 0) {
        const docs = await getBookingDocuments(b.id).catch(() => []);
        docCount = docs.length;
      }
      return evaluateBookingRetention(b, policy, docCount, nowDate);
    })
  );

  candidates.sort((a, b) => {
    const aDue = a.bookingDueForRetention || a.documentsDueForRetention ? 1 : 0;
    const bDue = b.bookingDueForRetention || b.documentsDueForRetention ? 1 : 0;
    if (aDue !== bDue) return bDue - aDue;
    return b.ageDays - a.ageDays;
  });

  const summary = {
    totalRecords: candidates.length,
    dueForReviewCount: candidates.filter(
      (c) => c.bookingDueForRetention || c.documentsDueForRetention
    ).length,
    documentsDueCount: candidates.filter((c) => c.documentsDueForRetention).length,
    archivedCount: candidates.filter((c) => c.retentionStatus === 'ARCHIVED').length,
    removedCount: candidates.filter((c) => c.retentionStatus === 'REMOVED').length,
  };

  return { policy, candidates, summary };
}

export async function executeRetentionAction(
  params: {
    bookingId: string;
    action: 'REVIEW' | 'ARCHIVE' | 'REMOVE_DOCUMENTS' | 'REMOVE_RECORD';
    notes?: string;
  },
  actor: { id?: string | null; email: string }
): Promise<{ success: true; candidate: RetentionReviewCandidate } | { success: false; error: string }> {
  const booking = await getBookingById(params.bookingId);
  if (!booking) {
    return { success: false, error: 'Booking record not found.' };
  }

  const policy = await getDataRetentionPolicy();
  const nowIso = new Date().toISOString();
  const existingDocs = booking.documents?.length
    ? booking.documents
    : await getBookingDocuments(booking.id).catch(() => []);

  // Delete uploaded documents from Supabase storage when removing documents or full record
  if (
    (params.action === 'REMOVE_DOCUMENTS' || params.action === 'REMOVE_RECORD') &&
    existingDocs.length > 0 &&
    isSupabaseConfigured()
  ) {
    try {
      const adminClient = createAdminClient();
      if (adminClient) {
        const paths = existingDocs.map((d) => d.path).filter(Boolean);
        if (paths.length > 0) {
          await adminClient.storage.from('booking-documents').remove(paths);
        }
      }
    } catch (err) {
      rethrowNextControlFlowError(err);
    }
  }

  if (params.action === 'REMOVE_DOCUMENTS') {
    booking.documents = [];
    const prev = runtimeRetentionMeta.get(booking.id);
    runtimeRetentionMeta.set(booking.id, {
      retentionStatus: prev?.retentionStatus || booking.retentionStatus || 'ACTIVE',
      retentionReviewedAt: nowIso,
      retentionReviewedBy: actor.email,
      retentionNotes: params.notes || 'Uploaded documents purged per retention policy.',
      documentsPurged: true,
    });

    if (isSupabaseConfigured()) {
      try {
        const adminClient = createAdminClient();
        if (adminClient) {
          await adminClient
            .from('bookings')
            .update({
              retention_reviewed_at: nowIso,
              retention_reviewed_by: actor.email,
              retention_notes: params.notes || 'Uploaded documents purged per retention policy.',
            })
            .eq('id', booking.id);
        }
      } catch (err) {
        rethrowNextControlFlowError(err);
      }
    }

    await recordRetentionAudit(
      'DOCUMENT_RETENTION_REMOVED',
      'Booking',
      booking.id,
      actor,
      `Purged ${existingDocs.length} uploaded document(s) for ${booking.referenceNumber} per retention policy`
    );

    return {
      success: true,
      candidate: evaluateBookingRetention(booking, policy, 0),
    };
  }

  const nextStatus: RetentionRecordStatus =
    params.action === 'ARCHIVE'
      ? 'ARCHIVED'
      : params.action === 'REMOVE_RECORD'
      ? 'REMOVED'
      : booking.retentionStatus || 'ACTIVE';

  const noteText =
    params.notes?.trim() ||
    (params.action === 'ARCHIVE'
      ? 'Archived per approved retention policy.'
      : params.action === 'REMOVE_RECORD'
      ? 'Personal details & documents removed per approved retention policy.'
      : 'Reviewed under data retention schedule.');

  booking.retentionStatus = nextStatus;
  booking.retentionReviewedAt = nowIso;
  booking.retentionReviewedBy = actor.email;
  booking.retentionNotes = noteText;

  if (params.action === 'REMOVE_RECORD') {
    booking.documents = [];
    booking.requesterName = 'Redacted (Retention Policy)';
    booking.requesterEmail = 'redacted@retention.local';
    booking.requesterPhone = '0000000000';
    booking.requesterOrg = null;
    booking.specialRequests = null;
  }

  runtimeRetentionMeta.set(booking.id, {
    retentionStatus: nextStatus,
    retentionReviewedAt: nowIso,
    retentionReviewedBy: actor.email,
    retentionNotes: noteText,
    documentsPurged: params.action === 'REMOVE_RECORD' ? true : undefined,
  });

  if (isSupabaseConfigured()) {
    try {
      const adminClient = createAdminClient();
      if (adminClient) {
        const dbPatch: Record<string, unknown> = {
          retention_status: nextStatus,
          retention_reviewed_at: nowIso,
          retention_reviewed_by: actor.email,
          retention_notes: noteText,
          updated_at: nowIso,
        };
        if (params.action === 'REMOVE_RECORD') {
          dbPatch.requester_name = booking.requesterName;
          dbPatch.requester_email = booking.requesterEmail;
          dbPatch.requester_phone = booking.requesterPhone;
          dbPatch.requester_org = null;
          dbPatch.special_requests = null;
        }
        await adminClient.from('bookings').update(dbPatch).eq('id', booking.id);
      }
    } catch (err) {
      rethrowNextControlFlowError(err);
    }
  }

  const auditAction =
    params.action === 'ARCHIVE'
      ? 'BOOKING_RETENTION_ARCHIVED'
      : params.action === 'REMOVE_RECORD'
      ? 'BOOKING_RETENTION_REMOVED'
      : 'BOOKING_RETENTION_REVIEWED';

  await recordRetentionAudit(
    auditAction,
    'Booking',
    booking.id,
    actor,
    `${auditAction}: ${booking.referenceNumber} — ${noteText}`
  );

  return {
    success: true,
    candidate: evaluateBookingRetention(
      booking,
      policy,
      params.action === 'REMOVE_RECORD' ? 0 : existingDocs.length
    ),
  };
}

async function recordRetentionAudit(
  action: string,
  entityType: AuditEvent['entityType'],
  entityId: string,
  actor: { id?: string | null; email: string },
  summary: string
) {
  try {
    await bookingStore.recordAuditEvent({
      actorId: actor.id || null,
      actorEmail: actor.email,
      action,
      entityType,
      entityId,
      summary,
    });
  } catch {
    // Non-blocking audit log
  }
}
