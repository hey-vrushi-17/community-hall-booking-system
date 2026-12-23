import {
  ApprovalWorkflowStage,
  Booking,
  BookingApprovalProgress,
  BookingApprovalStep,
} from '@/types';
import { AdminUser, canAccessHall } from '@/lib/auth/admin-auth';
import { createAdminClient } from '@/lib/supabase/server';
import { isSupabaseConfigured, rethrowNextControlFlowError } from '@/lib/supabase/config';
import {
  approveBookingWithConcurrencyCheck,
  bookingStore,
  getAllBookings,
  getBookingById,
  rejectBooking,
} from '@/lib/services/booking-store';
import { getHallById } from '@/lib/services/hall-service';
import {
  sendBookingNotificationEmail,
  sendBookingReceiptEmail,
} from '@/lib/services/email-service';
import {
  notifyCustomerBookingApproved,
  notifyCustomerBookingRejected,
} from '@/lib/services/in-app-notification-service';

export const DEFAULT_APPROVAL_STAGES: ApprovalWorkflowStage[] = [
  {
    id: 'stage-final-admin',
    stageOrder: 1,
    name: 'Administrative Final Review',
    description: 'Final availability verification and municipal approval.',
    allowedRoles: ['ADMIN'],
    reviewerEmails: [],
    updatedBy: 'system',
    updatedAt: new Date(0).toISOString(),
  },
];

let runtimeWorkflowStages: ApprovalWorkflowStage[] | null = null;
const runtimeBookingSteps = new Map<string, BookingApprovalStep[]>();

function isMissingWorkflowTable(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === '42P01' ||
    error.code === 'PGRST205' ||
    Boolean(error.message?.includes('approval_workflow_stages')) ||
    Boolean(error.message?.includes('booking_approval_steps'))
  );
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
function toNullableUuid(value?: string | null): string | null {
  return value && UUID_REGEX.test(value) ? value : null;
}

export async function listApprovalWorkflowStages(): Promise<ApprovalWorkflowStage[]> {
  let stages: ApprovalWorkflowStage[] | null = null;

  if (isSupabaseConfigured()) {
    try {
      const adminClient = createAdminClient();
      if (adminClient) {
        const { data, error } = await adminClient
          .from('approval_workflow_stages')
          .select('*')
          .order('stage_order', { ascending: true });
        if (!error && data && data.length > 0) {
          stages = data.map((row) => ({
            id: String(row.id),
            stageOrder: Number(row.stage_order),
            name: String(row.name),
            description: row.description ? String(row.description) : undefined,
            allowedRoles: Array.isArray(row.allowed_roles)
              ? (row.allowed_roles as Array<'ADMIN' | 'STAFF'>)
              : ['ADMIN'],
            reviewerEmails: Array.isArray(row.reviewer_emails)
              ? row.reviewer_emails.map((e: unknown) => String(e).trim().toLowerCase()).filter(Boolean)
              : [],
            updatedBy: row.updated_by ? String(row.updated_by) : undefined,
            updatedAt: String(row.updated_at),
          }));
        } else if (error && !isMissingWorkflowTable(error)) {
          console.error('Approval workflow stages load error:', error.message);
        }
      }
    } catch (err) {
      rethrowNextControlFlowError(err);
    }
  }

  return stages || runtimeWorkflowStages || DEFAULT_APPROVAL_STAGES;
}

export async function saveApprovalWorkflowStages(
  stages: Array<{
    id?: string;
    name: string;
    description?: string;
    allowedRoles: Array<'ADMIN' | 'STAFF'>;
    reviewerEmails?: string[];
  }>,
  actorEmail: string
): Promise<ApprovalWorkflowStage[]> {
  if (!stages || stages.length === 0) {
    throw new Error('At least one approval stage is required.');
  }

  const nowIso = new Date().toISOString();
  const normalized: ApprovalWorkflowStage[] = stages.map((st, idx) => ({
    id: st.id?.trim() || `stage-${idx + 1}-${Date.now().toString(36)}`,
    stageOrder: idx + 1,
    name: st.name.trim(),
    description: st.description?.trim() || undefined,
    allowedRoles: st.allowedRoles.length > 0 ? st.allowedRoles : ['ADMIN'],
    reviewerEmails: (st.reviewerEmails || [])
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean),
    updatedBy: actorEmail,
    updatedAt: nowIso,
  }));

  runtimeWorkflowStages = normalized;

  if (isSupabaseConfigured()) {
    try {
      const adminClient = createAdminClient();
      if (adminClient) {
        const { error: delErr } = await adminClient
          .from('approval_workflow_stages')
          .delete()
          .neq('id', '');
        if (!delErr) {
          await adminClient.from('approval_workflow_stages').insert(
            normalized.map((st) => ({
              id: st.id,
              stage_order: st.stageOrder,
              name: st.name,
              description: st.description || null,
              allowed_roles: st.allowedRoles,
              reviewer_emails: st.reviewerEmails,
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
    action: 'UPDATE_APPROVAL_WORKFLOW',
    entityType: 'Booking',
    entityId: 'approval-workflow',
    summary: `Updated booking approval workflow (${normalized.length} stage(s))`,
    metadata: { stages: normalized },
  });

  return normalized;
}

export function canReviewerActOnStage(
  user: AdminUser | null | undefined,
  stage: ApprovalWorkflowStage,
  hallId: string
): boolean {
  if (!user) return false;
  if (user.role !== 'ADMIN' && user.role !== 'STAFF') return false;
  if (!stage.allowedRoles.includes(user.role)) return false;
  if (user.role === 'STAFF' && !canAccessHall(user, hallId)) return false;
  if (stage.reviewerEmails.length > 0) {
    return stage.reviewerEmails.some(
      (email) => email.toLowerCase() === user.email.toLowerCase()
    );
  }
  return true;
}

async function loadRecordedSteps(bookingId: string): Promise<BookingApprovalStep[]> {
  if (isSupabaseConfigured()) {
    try {
      const adminClient = createAdminClient();
      if (adminClient) {
        const { data, error } = await adminClient
          .from('booking_approval_steps')
          .select('*')
          .eq('booking_id', bookingId)
          .order('stage_order', { ascending: true });
        if (!error && data && data.length > 0) {
          return data.map((row) => ({
            id: String(row.id),
            bookingId: String(row.booking_id),
            stageId: String(row.stage_id),
            stageOrder: Number(row.stage_order),
            stageName: String(row.stage_name),
            status: row.status as BookingApprovalStep['status'],
            reviewerId: row.reviewer_id ? String(row.reviewer_id) : null,
            reviewerEmail: row.reviewer_email ? String(row.reviewer_email) : null,
            decisionNotes: row.decision_notes ? String(row.decision_notes) : null,
            decidedAt: row.decided_at ? String(row.decided_at) : null,
          }));
        }
      }
    } catch (err) {
      rethrowNextControlFlowError(err);
    }
  }

  return runtimeBookingSteps.get(bookingId) || [];
}

async function persistStep(step: BookingApprovalStep): Promise<void> {
  const existing = runtimeBookingSteps.get(step.bookingId) || [];
  const filtered = existing.filter((s) => s.stageOrder !== step.stageOrder);
  runtimeBookingSteps.set(
    step.bookingId,
    [...filtered, step].sort((a, b) => a.stageOrder - b.stageOrder)
  );

  if (isSupabaseConfigured()) {
    try {
      const adminClient = createAdminClient();
      if (adminClient) {
        await adminClient.from('booking_approval_steps').upsert(
          {
            id: step.id,
            booking_id: step.bookingId,
            stage_id: step.stageId,
            stage_order: step.stageOrder,
            stage_name: step.stageName,
            status: step.status,
            reviewer_id: toNullableUuid(step.reviewerId),
            reviewer_email: step.reviewerEmail || null,
            decision_notes: step.decisionNotes || null,
            decided_at: step.decidedAt || null,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'booking_id,stage_order' }
        );
      }
    } catch (err) {
      rethrowNextControlFlowError(err);
    }
  }
}

export async function getBookingApprovalProgress(
  booking: Booking
): Promise<BookingApprovalProgress> {
  const [stages, recorded] = await Promise.all([
    listApprovalWorkflowStages(),
    loadRecordedSteps(booking.id),
  ]);

  const byOrder = new Map<number, BookingApprovalStep>();
  for (const r of recorded) {
    byOrder.set(r.stageOrder, r);
  }

  const steps: BookingApprovalStep[] = stages.map((st) => {
    const rec = byOrder.get(st.stageOrder);
    if (rec) return rec;
    if (booking.status === 'APPROVED') {
      return {
        id: `step-${booking.id}-${st.stageOrder}`,
        bookingId: booking.id,
        stageId: st.id,
        stageOrder: st.stageOrder,
        stageName: st.name,
        status: 'APPROVED',
        reviewerEmail: booking.reviewedBy || null,
        decisionNotes: booking.decisionNotes || null,
        decidedAt: booking.reviewedAt || booking.updatedAt,
      };
    }
    return {
      id: `step-${booking.id}-${st.stageOrder}`,
      bookingId: booking.id,
      stageId: st.id,
      stageOrder: st.stageOrder,
      stageName: st.name,
      status: 'PENDING',
      reviewerEmail: null,
      decisionNotes: null,
      decidedAt: null,
    };
  });

  let currentStageOrder: number | null = null;
  if (booking.status === 'PENDING') {
    const nextPending = steps.find((s) => s.status === 'PENDING');
    currentStageOrder = nextPending ? nextPending.stageOrder : null;
  }

  return {
    bookingId: booking.id,
    bookingStatus: booking.status,
    totalStages: stages.length,
    currentStageOrder,
    steps,
  };
}

export async function reviewBookingStage(params: {
  bookingId: string;
  decision: 'APPROVED' | 'REJECTED';
  decisionNotes?: string;
  user: AdminUser;
}): Promise<{
  success: boolean;
  statusCode?: number;
  booking?: Booking;
  progress?: BookingApprovalProgress;
  finalized?: boolean;
  error?: string;
}> {
  const booking = await getBookingById(params.bookingId);
  if (!booking) {
    return { success: false, statusCode: 404, error: 'Booking request not found.' };
  }

  if (booking.status !== 'PENDING') {
    return {
      success: false,
      statusCode: 409,
      error: `Booking ${booking.referenceNumber} is already ${booking.status}.`,
    };
  }

  const [stages, progress] = await Promise.all([
    listApprovalWorkflowStages(),
    getBookingApprovalProgress(booking),
  ]);

  const currentOrder = progress.currentStageOrder ?? stages[0]?.stageOrder ?? 1;
  const currentStage =
    stages.find((s) => s.stageOrder === currentOrder) || stages[0];

  if (!currentStage) {
    return { success: false, statusCode: 500, error: 'No approval workflow stage configured.' };
  }

  if (!canReviewerActOnStage(params.user, currentStage, booking.hallId)) {
    return {
      success: false,
      statusCode: 403,
      error: `You are not an authorized reviewer for stage "${currentStage.name}".`,
    };
  }

  const nowIso = new Date().toISOString();
  const notes =
    params.decisionNotes?.trim() ||
    (params.decision === 'APPROVED'
      ? `Approved stage "${currentStage.name}".`
      : `Declined at stage "${currentStage.name}".`);

  if (params.decision === 'REJECTED') {
    await persistStep({
      id: `step-${booking.id}-${currentStage.stageOrder}`,
      bookingId: booking.id,
      stageId: currentStage.id,
      stageOrder: currentStage.stageOrder,
      stageName: currentStage.name,
      status: 'REJECTED',
      reviewerId: params.user.id,
      reviewerEmail: params.user.email,
      decisionNotes: notes,
      decidedAt: nowIso,
    });

    const rejectRes = await rejectBooking(
      booking.id,
      params.user.email,
      notes,
      params.user.id
    );
    if (rejectRes.booking) {
      await notifyCustomerBookingRejected(rejectRes.booking, notes).catch(() => undefined);
      await sendBookingNotificationEmail('DECLINED', rejectRes.booking, undefined, undefined).catch(
        () => undefined
      );
    }

    const updatedProgress = await getBookingApprovalProgress(rejectRes.booking || booking);
    return {
      success: true,
      booking: rejectRes.booking || booking,
      progress: updatedProgress,
      finalized: true,
    };
  }

  const isFinalStage = currentStage.stageOrder >= stages[stages.length - 1].stageOrder;

  if (!isFinalStage) {
    await persistStep({
      id: `step-${booking.id}-${currentStage.stageOrder}`,
      bookingId: booking.id,
      stageId: currentStage.id,
      stageOrder: currentStage.stageOrder,
      stageName: currentStage.name,
      status: 'APPROVED',
      reviewerId: params.user.id,
      reviewerEmail: params.user.email,
      decisionNotes: notes,
      decidedAt: nowIso,
    });

    await bookingStore.recordAuditEvent({
      actorId: toNullableUuid(params.user.id),
      actorEmail: params.user.email,
      action: 'APPROVE_BOOKING_STAGE',
      entityType: 'Booking',
      entityId: booking.id,
      summary: `Approved stage ${currentStage.stageOrder} (${currentStage.name}) for ${booking.referenceNumber}`,
      metadata: {
        stageOrder: currentStage.stageOrder,
        stageName: currentStage.name,
        notes,
      },
    });

    const updatedProgress = await getBookingApprovalProgress(booking);
    return {
      success: true,
      booking,
      progress: updatedProgress,
      finalized: false,
    };
  }

  // Final stage: perform transaction-safe final availability check & approve booking
  const approveRes = await approveBookingWithConcurrencyCheck(
    booking.id,
    params.user.email,
    notes,
    params.user.id
  );

  if (!approveRes.success || !approveRes.booking) {
    return {
      success: false,
      statusCode: 409,
      error:
        approveRes.error ||
        'Final availability check failed: slot is no longer available.',
    };
  }

  await persistStep({
    id: `step-${booking.id}-${currentStage.stageOrder}`,
    bookingId: booking.id,
    stageId: currentStage.id,
    stageOrder: currentStage.stageOrder,
    stageName: currentStage.name,
    status: 'APPROVED',
    reviewerId: params.user.id,
    reviewerEmail: params.user.email,
    decisionNotes: notes,
    decidedAt: nowIso,
  });

  const hall = await getHallById(approveRes.booking.hallId);
  await notifyCustomerBookingApproved(approveRes.booking).catch(() => undefined);
  await sendBookingReceiptEmail(approveRes.booking, hall, notes).catch(() => undefined);

  const updatedProgress = await getBookingApprovalProgress(approveRes.booking);
  return {
    success: true,
    booking: approveRes.booking,
    progress: updatedProgress,
    finalized: true,
  };
}

export async function listPendingReviewsForReviewer(
  user: AdminUser
): Promise<Array<{ booking: Booking; progress: BookingApprovalProgress; currentStage: ApprovalWorkflowStage }>> {
  const [stages, pendingBookings] = await Promise.all([
    listApprovalWorkflowStages(),
    getAllBookings('PENDING'),
  ]);

  const results: Array<{
    booking: Booking;
    progress: BookingApprovalProgress;
    currentStage: ApprovalWorkflowStage;
  }> = [];

  for (const booking of pendingBookings) {
    const progress = await getBookingApprovalProgress(booking);
    if (!progress.currentStageOrder) continue;
    const stage = stages.find((s) => s.stageOrder === progress.currentStageOrder);
    if (!stage) continue;
    if (canReviewerActOnStage(user, stage, booking.hallId)) {
      results.push({ booking, progress, currentStage: stage });
    }
  }

  return results;
}
