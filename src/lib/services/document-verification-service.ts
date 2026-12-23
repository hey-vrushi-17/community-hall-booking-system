import nodemailer from 'nodemailer';
import {
  DocumentVerificationStatus,
  EventDocumentRequirement,
  UploadedBookingDocument,
} from '@/types';
import { createAdminClient } from '@/lib/supabase/server';
import { isSupabaseConfigured, rethrowNextControlFlowError } from '@/lib/supabase/config';
import {
  bookingStore,
  getBookingById,
  getBookingDocuments,
} from '@/lib/services/booking-store';
import { notifyCustomerDocumentReplacementRequired } from '@/lib/services/in-app-notification-service';

export const DEFAULT_EVENT_DOCUMENT_REQUIREMENTS: EventDocumentRequirement[] = [
  {
    id: 'req-cultural-permission',
    eventType: 'Cultural & Heritage Celebration',
    documentName: 'Event Permission Letter',
    description: 'Signed event permission or municipal NOC for cultural gatherings.',
    isRequired: true,
    updatedBy: 'system',
    updatedAt: new Date(0).toISOString(),
  },
  {
    id: 'req-performance-permission',
    eventType: 'Performance / Rehearsal',
    documentName: 'Event Permission Letter',
    description: 'Organizer authorization or performance permit letter.',
    isRequired: true,
    updatedBy: 'system',
    updatedAt: new Date(0).toISOString(),
  },
  {
    id: 'req-other-permission',
    eventType: 'Other Civic Event',
    documentName: 'Event Permission Letter',
    description: 'Official event permission or supporting authorization document.',
    isRequired: true,
    updatedBy: 'system',
    updatedAt: new Date(0).toISOString(),
  },
  {
    id: 'req-banquet-id',
    eventType: 'Private Gathering / Banquet',
    documentName: 'Organizer Photo ID Proof',
    description: 'Optional government-issued ID for primary event contact.',
    isRequired: false,
    updatedBy: 'system',
    updatedAt: new Date(0).toISOString(),
  },
];

let runtimeRequirements: EventDocumentRequirement[] | null = null;
const runtimeDocVerifications = new Map<
  string,
  {
    document: UploadedBookingDocument;
    verificationStatus: DocumentVerificationStatus;
    rejectionReason: string | null;
    reviewedBy: string | null;
    reviewedAt: string | null;
  }
>();
const runtimeBookingReplacementDocs = new Map<string, UploadedBookingDocument[]>();

function isMissingTableError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === '42P01' ||
    error.code === 'PGRST205' ||
    Boolean(error.message?.includes('event_document_requirements')) ||
    Boolean(error.message?.includes('booking_document_verifications'))
  );
}

export async function listEventDocumentRequirements(
  eventType?: string
): Promise<EventDocumentRequirement[]> {
  let list: EventDocumentRequirement[] | null = null;

  if (isSupabaseConfigured()) {
    try {
      const adminClient = createAdminClient();
      if (adminClient) {
        const { data, error } = await adminClient
          .from('event_document_requirements')
          .select('*')
          .order('event_type', { ascending: true });
        if (!error && data && data.length > 0) {
          list = data.map((r) => ({
            id: String(r.id),
            eventType: String(r.event_type),
            documentName: String(r.document_name),
            description: r.description ? String(r.description) : undefined,
            isRequired: Boolean(r.is_required),
            updatedBy: r.updated_by ? String(r.updated_by) : undefined,
            updatedAt: String(r.updated_at),
          }));
        } else if (error && !isMissingTableError(error)) {
          console.error('Event document requirements load error:', error.message);
        }
      }
    } catch (err) {
      rethrowNextControlFlowError(err);
    }
  }

  const effective = list || runtimeRequirements || DEFAULT_EVENT_DOCUMENT_REQUIREMENTS;
  if (eventType) {
    return effective.filter((item) => item.eventType === eventType);
  }
  return effective;
}

export async function saveEventDocumentRequirements(
  items: Array<{
    id?: string;
    eventType: string;
    documentName: string;
    description?: string;
    isRequired: boolean;
  }>,
  actorEmail: string
): Promise<EventDocumentRequirement[]> {
  const nowIso = new Date().toISOString();
  const normalized: EventDocumentRequirement[] = items.map((item, idx) => ({
    id: item.id?.trim() || `req-${Date.now().toString(36)}-${idx}`,
    eventType: item.eventType.trim(),
    documentName: item.documentName.trim(),
    description: item.description?.trim() || undefined,
    isRequired: Boolean(item.isRequired),
    updatedBy: actorEmail,
    updatedAt: nowIso,
  }));

  runtimeRequirements = normalized;

  if (isSupabaseConfigured()) {
    try {
      const adminClient = createAdminClient();
      if (adminClient) {
        const { error: delErr } = await adminClient
          .from('event_document_requirements')
          .delete()
          .neq('id', '');
        if (!delErr && normalized.length > 0) {
          await adminClient.from('event_document_requirements').insert(
            normalized.map((r) => ({
              id: r.id,
              event_type: r.eventType,
              document_name: r.documentName,
              description: r.description || null,
              is_required: r.isRequired,
              updated_by: actorEmail,
              updated_at: nowIso,
            }))
          );
        }
      }
    } catch (err) {
      rethrowNextControlFlowError(err);
    }
  }

  await bookingStore.recordAuditEvent({
    actorEmail,
    action: 'UPDATE_EVENT_DOCUMENT_REQUIREMENTS',
    entityType: 'Booking',
    entityId: 'document-requirements',
    summary: `Updated required document rules (${normalized.length} rule(s))`,
    metadata: { requirements: normalized },
  });

  return normalized;
}

export async function getBookingDocumentsWithStatus(
  bookingId: string
): Promise<UploadedBookingDocument[]> {
  const baseDocs = await getBookingDocuments(bookingId);
  const replacements = runtimeBookingReplacementDocs.get(bookingId) || [];
  const mergedMap = new Map<string, UploadedBookingDocument>();

  for (const doc of [...baseDocs, ...replacements]) {
    mergedMap.set(doc.id, {
      ...doc,
      verificationStatus: doc.verificationStatus || 'PENDING_REVIEW',
      rejectionReason: doc.rejectionReason ?? null,
    });
  }

  if (isSupabaseConfigured()) {
    try {
      const adminClient = createAdminClient();
      if (adminClient) {
        const { data, error } = await adminClient
          .from('booking_document_verifications')
          .select('*')
          .eq('booking_id', bookingId);
        if (!error && data) {
          for (const row of data) {
            const docId = String(row.document_id);
            const existing = mergedMap.get(docId);
            mergedMap.set(docId, {
              id: docId,
              name: existing?.name || String(row.document_name),
              path: existing?.path || String(row.storage_path),
              size: existing?.size ?? Number(row.size_bytes),
              mimeType: existing?.mimeType || String(row.mime_type),
              requirementLabel: row.requirement_label
                ? String(row.requirement_label)
                : existing?.requirementLabel,
              verificationStatus: row.verification_status as DocumentVerificationStatus,
              rejectionReason: row.rejection_reason ? String(row.rejection_reason) : null,
              reviewedBy: row.reviewed_by ? String(row.reviewed_by) : null,
              reviewedAt: row.reviewed_at ? String(row.reviewed_at) : null,
            });
          }
        }
      }
    } catch (err) {
      rethrowNextControlFlowError(err);
    }
  }

  for (const [docId, doc] of mergedMap.entries()) {
    const rt = runtimeDocVerifications.get(`${bookingId}:${docId}`);
    if (rt) {
      mergedMap.set(docId, {
        ...doc,
        verificationStatus: rt.verificationStatus,
        rejectionReason: rt.rejectionReason,
        reviewedBy: rt.reviewedBy,
        reviewedAt: rt.reviewedAt,
      });
    }
  }

  return Array.from(mergedMap.values());
}

export async function verifyBookingDocument(params: {
  bookingId: string;
  documentId: string;
  decision: 'VERIFIED' | 'REJECTED_REPLACEMENT_REQUIRED';
  reason?: string;
  actorEmail: string;
}): Promise<{ success: boolean; document?: UploadedBookingDocument; error?: string }> {
  const booking = await getBookingById(params.bookingId);
  if (!booking) {
    return { success: false, error: 'Booking not found.' };
  }

  const docs = await getBookingDocumentsWithStatus(params.bookingId);
  const target = docs.find((d) => d.id === params.documentId);
  if (!target) {
    return { success: false, error: 'Document not found for this booking.' };
  }

  const trimmedReason = params.reason?.trim() || '';
  if (params.decision === 'REJECTED_REPLACEMENT_REQUIRED' && trimmedReason.length < 3) {
    return {
      success: false,
      error: 'Please provide a clear reason when requesting a replacement document.',
    };
  }

  const nowIso = new Date().toISOString();
  const updated: UploadedBookingDocument = {
    ...target,
    verificationStatus: params.decision,
    rejectionReason:
      params.decision === 'REJECTED_REPLACEMENT_REQUIRED' ? trimmedReason : null,
    reviewedBy: params.actorEmail,
    reviewedAt: nowIso,
  };

  runtimeDocVerifications.set(`${params.bookingId}:${params.documentId}`, {
    document: updated,
    verificationStatus: params.decision,
    rejectionReason: updated.rejectionReason ?? null,
    reviewedBy: params.actorEmail,
    reviewedAt: nowIso,
  });

  if (isSupabaseConfigured()) {
    try {
      const adminClient = createAdminClient();
      if (adminClient) {
        await adminClient.from('booking_document_verifications').upsert(
          {
            id: `docv-${params.bookingId}-${params.documentId}`,
            booking_id: params.bookingId,
            document_id: params.documentId,
            document_name: target.name,
            storage_path: target.path,
            mime_type: target.mimeType,
            size_bytes: target.size,
            requirement_label: target.requirementLabel || null,
            verification_status: params.decision,
            rejection_reason: updated.rejectionReason ?? null,
            reviewed_by: params.actorEmail,
            reviewed_at: nowIso,
            updated_at: nowIso,
          },
          { onConflict: 'booking_id,document_id' }
        );
      }
    } catch (err) {
      rethrowNextControlFlowError(err);
    }
  }

  await bookingStore.recordAuditEvent({
    actorEmail: params.actorEmail,
    action:
      params.decision === 'VERIFIED'
        ? 'VERIFY_BOOKING_DOCUMENT'
        : 'REJECT_BOOKING_DOCUMENT',
    entityType: 'Booking',
    entityId: params.bookingId,
    summary:
      params.decision === 'VERIFIED'
        ? `Verified document "${target.name}" for ${booking.referenceNumber}`
        : `Requested replacement for document "${target.name}" (${booking.referenceNumber}): ${trimmedReason}`,
    metadata: {
      documentId: params.documentId,
      documentName: target.name,
      verificationStatus: params.decision,
      rejectionReason: updated.rejectionReason,
    },
  });

  if (params.decision === 'REJECTED_REPLACEMENT_REQUIRED') {
    await notifyCustomerDocumentReplacementRequired(
      booking,
      target.name,
      trimmedReason
    ).catch(() => undefined);

    // Best-effort email notification when email provider is configured
    const fromAddress =
      process.env.EMAIL_FROM?.trim() ||
      process.env.SMTP_USER?.trim() ||
      'CivicSpaces <noreply@civicspaces.local>';
    const subject = `Action Required: Replacement Document Needed (${booking.referenceNumber})`;
    const text = `Hello ${booking.requesterName},\n\nYour uploaded document "${target.name}" for booking ${booking.referenceNumber} requires replacement.\n\nReason: ${trimmedReason}\n\nPlease sign in to My Bookings (/my-requests) to upload a replacement document.\n\nRegards,\nCivicSpaces Facility Administration`;
    const resendApiKey = process.env.RESEND_API_KEY?.trim();
    if (resendApiKey) {
      fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromAddress,
          to: [booking.requesterEmail],
          subject,
          text,
        }),
      }).catch(() => undefined);
    } else if (process.env.SMTP_HOST?.trim() && process.env.SMTP_USER?.trim() && process.env.SMTP_PASS) {
      const smtpPort = Number(process.env.SMTP_PORT || '587');
      const transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST.trim(),
        port: smtpPort,
        secure: process.env.SMTP_SECURE === 'true' || smtpPort === 465,
        auth: { user: process.env.SMTP_USER.trim(), pass: process.env.SMTP_PASS },
      });
      transporter
        .sendMail({ from: fromAddress, to: booking.requesterEmail, subject, text })
        .catch(() => undefined);
    }
  }

  return { success: true, document: updated };
}

export async function attachReplacementDocument(params: {
  bookingId: string;
  document: UploadedBookingDocument;
  actorEmail: string;
}): Promise<UploadedBookingDocument> {
  const nowIso = new Date().toISOString();
  const docWithStatus: UploadedBookingDocument = {
    ...params.document,
    verificationStatus: 'PENDING_REVIEW',
    rejectionReason: null,
    reviewedBy: null,
    reviewedAt: null,
    uploadedAt: nowIso,
  };

  const existing = runtimeBookingReplacementDocs.get(params.bookingId) || [];
  runtimeBookingReplacementDocs.set(params.bookingId, [...existing, docWithStatus]);

  if (isSupabaseConfigured()) {
    try {
      const adminClient = createAdminClient();
      if (adminClient) {
        await adminClient.from('booking_document_verifications').upsert(
          {
            id: `docv-${params.bookingId}-${docWithStatus.id}`,
            booking_id: params.bookingId,
            document_id: docWithStatus.id,
            document_name: docWithStatus.name,
            storage_path: docWithStatus.path,
            mime_type: docWithStatus.mimeType,
            size_bytes: docWithStatus.size,
            requirement_label: docWithStatus.requirementLabel || null,
            verification_status: 'PENDING_REVIEW',
            rejection_reason: null,
            reviewed_by: null,
            reviewed_at: null,
            updated_at: nowIso,
          },
          { onConflict: 'booking_id,document_id' }
        );
      }
    } catch (err) {
      rethrowNextControlFlowError(err);
    }
  }

  await bookingStore.recordAuditEvent({
    actorEmail: params.actorEmail,
    action: 'UPLOAD_REPLACEMENT_DOCUMENT',
    entityType: 'Booking',
    entityId: params.bookingId,
    summary: `Uploaded replacement document "${docWithStatus.name}"`,
    metadata: { document: docWithStatus },
  });

  return docWithStatus;
}
