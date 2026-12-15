import {
  AuditEvent,
  DamageReport,
  DamageReportStatus,
  InspectionStage,
  UploadedBookingDocument,
} from '@/types';
import { INSPECTION_POLICY } from '@/lib/config/site-config';
import { createAdminClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { bookingStore, getBookingById } from '@/lib/services/booking-store';

interface DatabaseDamageReportRow {
  id: string;
  booking_id: string;
  booking_reference: string;
  hall_id: string;
  hall_name: string;
  inspection_date: string;
  status: DamageReportStatus;
  cleanliness_rating?: 'GOOD' | 'FAIR' | 'NEEDS_CLEANING' | null;
  equipment_condition?: 'INTACT' | 'MINOR_WEAR' | 'DAMAGED' | null;
  inspection_checklist?: Array<{ id: string; label: string; checked: boolean }> | null;
  damage_description: string;
  repair_cost: number | string;
  evidence: UploadedBookingDocument[] | null;
  inspector_id: string | null;
  inspector_email: string;
  created_at: string;
  updated_at: string;
}

function mapDamageReportRow(row: DatabaseDamageReportRow): DamageReport {
  return {
    id: row.id,
    bookingId: row.booking_id,
    bookingReference: row.booking_reference,
    hallId: row.hall_id,
    hallName: row.hall_name,
    inspectionDate: row.inspection_date,
    status: row.status,
    cleanlinessRating: row.cleanliness_rating || 'GOOD',
    equipmentCondition: row.equipment_condition || 'INTACT',
    inspectionChecklist: Array.isArray(row.inspection_checklist)
      ? row.inspection_checklist
      : [],
    damageDescription: row.damage_description,
    repairCost: Number(row.repair_cost) || 0,
    evidence: Array.isArray(row.evidence) ? row.evidence : [],
    inspectorId: row.inspector_id,
    inspectorEmail: row.inspector_email,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function isMissingTableError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === '42P01' ||
    error.code === 'PGRST205' ||
    Boolean(error.message?.includes('damage_reports'))
  );
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
function toNullableUuid(value?: string | null): string | null {
  return value && UUID_REGEX.test(value) ? value : null;
}

async function reconstructReportsFromAuditLogs(): Promise<DamageReport[]> {
  const events = await bookingStore.getAuditEvents();
  const ordered = [...events].sort(
    (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
  );
  const map = new Map<string, DamageReport>();

  for (const ev of ordered) {
    if (ev.entityType !== 'DamageReport') continue;
    const meta = ev.metadata || {};
    if (ev.action === 'CREATE_DAMAGE_REPORT' && meta.report) {
      const r = meta.report as DamageReport;
      map.set(r.id, r);
    } else if (ev.action === 'UPDATE_DAMAGE_REPORT' && meta.updatedReport) {
      const r = meta.updatedReport as DamageReport;
      map.set(r.id, r);
    }
  }

  return Array.from(map.values()).sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );
}

export async function getAllDamageReports(): Promise<DamageReport[]> {
  if (isSupabaseConfigured()) {
    const adminClient = createAdminClient();
    if (adminClient) {
      const { data, error } = await adminClient
        .from('damage_reports')
        .select('*')
        .order('updated_at', { ascending: false });

      if (!error && data) {
        return (data as unknown as DatabaseDamageReportRow[]).map(mapDamageReportRow);
      }
      if (error && !isMissingTableError(error)) {
        console.error('Fetch damage reports error:', error);
      }
    }
  }
  return reconstructReportsFromAuditLogs();
}

export async function getDamageReportById(id: string): Promise<DamageReport | null> {
  const all = await getAllDamageReports();
  return all.find((r) => r.id === id) || null;
}

export async function getDamageReportsForUser(userId: string, userEmail?: string | null): Promise<DamageReport[]> {
  const [allReports, userBookings] = await Promise.all([
    getAllDamageReports(),
    bookingStore.getUserBookings(userId),
  ]);
  const ownedBookingIds = new Set(userBookings.map((b) => b.id));

  if (userEmail) {
    const allBookings = await bookingStore.getAllBookings();
    for (const b of allBookings) {
      if (b.requesterEmail.toLowerCase() === userEmail.toLowerCase()) {
        ownedBookingIds.add(b.id);
      }
    }
  }

  return allReports.filter((r) => ownedBookingIds.has(r.bookingId));
}

export async function getDamageReportAuditHistory(reportId?: string): Promise<AuditEvent[]> {
  const events = await bookingStore.getAuditEvents();
  return events.filter(
    (ev) => ev.entityType === 'DamageReport' && (!reportId || ev.entityId === reportId)
  );
}

export async function createDamageReport(params: {
  bookingId: string;
  inspectionStage?: InspectionStage;
  inspectionDate: string;
  status: DamageReportStatus;
  cleanlinessRating?: 'GOOD' | 'FAIR' | 'NEEDS_CLEANING';
  equipmentCondition?: 'INTACT' | 'MINOR_WEAR' | 'DAMAGED';
  inspectionChecklist?: Array<{ id: string; label: string; checked: boolean }>;
  beforeConditionNotes?: string;
  beforeEvidence?: UploadedBookingDocument[];
  damageDescription: string;
  repairCost: number;
  penaltyAmount?: number;
  evidence: UploadedBookingDocument[];
  inspectorId?: string | null;
  inspectorEmail: string;
}): Promise<{ success: boolean; report?: DamageReport; error?: string; statusCode?: number }> {
  const booking = await getBookingById(params.bookingId);
  if (!booking) {
    return { success: false, error: 'Booking not found.', statusCode: 404 };
  }

  if (booking.status !== 'APPROVED') {
    return {
      success: false,
      error: 'Damage inspections can only be recorded for approved bookings.',
      statusCode: 422,
    };
  }

  const stage: InspectionStage = params.inspectionStage || 'POST_EVENT';
  if (stage === 'POST_EVENT' && new Date(booking.endTime).getTime() > Date.now()) {
    return {
      success: false,
      error: 'A post-event damage report can only be created after the booking has ended. Use Pre-Event stage before the event ends.',
      statusCode: 422,
    };
  }

  const nowIso = new Date().toISOString();
  const id = `dmg-${Date.now().toString(36)}-${Math.floor(1000 + Math.random() * 9000)}`;
  const hasDamage = params.status !== 'NO_DAMAGE' || Number(params.repairCost) > 0;
  const disputeDeadline = hasDamage
    ? new Date(Date.now() + INSPECTION_POLICY.disputeDeadlineDays * 24 * 60 * 60 * 1000).toISOString()
    : null;

  const report: DamageReport = {
    id,
    bookingId: booking.id,
    bookingReference: booking.referenceNumber,
    hallId: booking.hallId,
    hallName: booking.hallName || 'Community Hall',
    inspectionStage: stage,
    inspectionDate: params.inspectionDate,
    status: params.status,
    cleanlinessRating: params.cleanlinessRating || 'GOOD',
    equipmentCondition: params.equipmentCondition || 'INTACT',
    inspectionChecklist: params.inspectionChecklist || [],
    beforeConditionNotes: params.beforeConditionNotes?.trim() || null,
    beforeEvidence: params.beforeEvidence || [],
    damageDescription: params.damageDescription.trim(),
    repairCost: Math.max(0, Number(params.repairCost) || 0),
    penaltyAmount: Math.max(0, Number(params.penaltyAmount ?? params.repairCost) || 0),
    disputeDeadline,
    disputeStatus: 'NONE',
    disputeReason: null,
    disputedAt: null,
    evidence: params.evidence || [],
    inspectorId: toNullableUuid(params.inspectorId),
    inspectorEmail: params.inspectorEmail,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  if (isSupabaseConfigured()) {
    const adminClient = createAdminClient();
    if (adminClient) {
      const { data, error } = await adminClient
        .from('damage_reports')
        .insert({
          id: report.id,
          booking_id: report.bookingId,
          booking_reference: report.bookingReference,
          hall_id: report.hallId,
          hall_name: report.hallName,
          inspection_date: report.inspectionDate,
          status: report.status,
          cleanliness_rating: report.cleanlinessRating,
          equipment_condition: report.equipmentCondition,
          inspection_checklist: report.inspectionChecklist,
          damage_description: report.damageDescription,
          repair_cost: report.repairCost,
          evidence: report.evidence,
          inspector_id: report.inspectorId,
          inspector_email: report.inspectorEmail,
          created_at: report.createdAt,
          updated_at: report.updatedAt,
        })
        .select('*')
        .single();

      if (error && !isMissingTableError(error)) {
        return {
          success: false,
          error: `Failed to save damage report: ${error.message}`,
          statusCode: 500,
        };
      }
      if (!error && data) {
        const mapped = mapDamageReportRow(data as unknown as DatabaseDamageReportRow);
        await bookingStore.recordAuditEvent({
          actorId: report.inspectorId,
          actorEmail: report.inspectorEmail,
          action: 'CREATE_DAMAGE_REPORT',
          entityType: 'DamageReport',
          entityId: mapped.id,
          summary: `Inspection report created for ${mapped.bookingReference} (${mapped.status}, Rs. ${mapped.repairCost})`,
          metadata: {
            bookingId: mapped.bookingId,
            bookingReference: mapped.bookingReference,
            status: mapped.status,
            repairCost: mapped.repairCost,
            report: mapped,
          },
        });
        return { success: true, report: mapped };
      }
    }
  }

  await bookingStore.recordAuditEvent({
    actorId: report.inspectorId,
    actorEmail: report.inspectorEmail,
    action: 'CREATE_DAMAGE_REPORT',
    entityType: 'DamageReport',
    entityId: report.id,
    summary: `Inspection report created for ${report.bookingReference} (${report.status}, Rs. ${report.repairCost})`,
    metadata: {
      bookingId: report.bookingId,
      bookingReference: report.bookingReference,
      status: report.status,
      repairCost: report.repairCost,
      report,
    },
  });

  return { success: true, report };
}

export async function updateDamageReport(params: {
  id: string;
  inspectionStage?: InspectionStage;
  status: DamageReportStatus;
  beforeConditionNotes?: string;
  beforeEvidence?: UploadedBookingDocument[];
  damageDescription: string;
  repairCost: number;
  penaltyAmount?: number;
  inspectionDate?: string;
  evidence?: UploadedBookingDocument[];
  actorId?: string | null;
  actorEmail: string;
}): Promise<{ success: boolean; report?: DamageReport; error?: string; statusCode?: number }> {
  const existing = await getDamageReportById(params.id);
  if (!existing) {
    return { success: false, error: 'Damage report not found.', statusCode: 404 };
  }

  const nowIso = new Date().toISOString();
  const hasDamage = params.status !== 'NO_DAMAGE' || Number(params.repairCost) > 0;
  const disputeDeadline =
    existing.disputeDeadline ||
    (hasDamage
      ? new Date(Date.now() + INSPECTION_POLICY.disputeDeadlineDays * 24 * 60 * 60 * 1000).toISOString()
      : null);

  const updated: DamageReport = {
    ...existing,
    inspectionStage: params.inspectionStage || existing.inspectionStage || 'POST_EVENT',
    status: params.status,
    beforeConditionNotes:
      params.beforeConditionNotes !== undefined
        ? params.beforeConditionNotes.trim() || null
        : existing.beforeConditionNotes,
    beforeEvidence: params.beforeEvidence ?? existing.beforeEvidence ?? [],
    damageDescription: params.damageDescription.trim(),
    repairCost: Math.max(0, Number(params.repairCost) || 0),
    penaltyAmount:
      params.penaltyAmount !== undefined
        ? Math.max(0, Number(params.penaltyAmount) || 0)
        : existing.penaltyAmount ?? Math.max(0, Number(params.repairCost) || 0),
    disputeDeadline,
    inspectionDate: params.inspectionDate || existing.inspectionDate,
    evidence: params.evidence ?? existing.evidence,
    updatedAt: nowIso,
  };

  if (isSupabaseConfigured()) {
    const adminClient = createAdminClient();
    if (adminClient) {
      const { data, error } = await adminClient
        .from('damage_reports')
        .update({
          status: updated.status,
          damage_description: updated.damageDescription,
          repair_cost: updated.repairCost,
          inspection_date: updated.inspectionDate,
          evidence: updated.evidence,
          updated_at: updated.updatedAt,
        })
        .eq('id', updated.id)
        .select('*')
        .single();

      if (error && !isMissingTableError(error)) {
        return {
          success: false,
          error: `Failed to update damage report: ${error.message}`,
          statusCode: 500,
        };
      }
      if (!error && data) {
        const mapped = mapDamageReportRow(data as unknown as DatabaseDamageReportRow);
        await bookingStore.recordAuditEvent({
          actorId: toNullableUuid(params.actorId),
          actorEmail: params.actorEmail,
          action: 'UPDATE_DAMAGE_REPORT',
          entityType: 'DamageReport',
          entityId: mapped.id,
          summary: `Inspection report updated for ${mapped.bookingReference}: ${existing.status} -> ${mapped.status} (Rs. ${mapped.repairCost})`,
          metadata: {
            previousStatus: existing.status,
            newStatus: mapped.status,
            previousRepairCost: existing.repairCost,
            newRepairCost: mapped.repairCost,
            updatedReport: mapped,
          },
        });
        return { success: true, report: mapped };
      }
    }
  }

  await bookingStore.recordAuditEvent({
    actorId: toNullableUuid(params.actorId),
    actorEmail: params.actorEmail,
    action: 'UPDATE_DAMAGE_REPORT',
    entityType: 'DamageReport',
    entityId: updated.id,
    summary: `Inspection report updated for ${updated.bookingReference}: ${existing.status} -> ${updated.status} (Rs. ${updated.repairCost})`,
    metadata: {
      previousStatus: existing.status,
      newStatus: updated.status,
      previousRepairCost: existing.repairCost,
      newRepairCost: updated.repairCost,
      updatedReport: updated,
    },
  });

  return { success: true, report: updated };
}

export async function disputeDamageReport(params: {
  reportId: string;
  disputeReason: string;
  userId: string;
  userEmail: string;
}): Promise<{ success: boolean; report?: DamageReport; error?: string; statusCode?: number }> {
  const existing = await getDamageReportById(params.reportId);
  if (!existing) {
    return { success: false, error: 'Inspection report not found.', statusCode: 404 };
  }

  const booking = await getBookingById(existing.bookingId);
  if (!booking) {
    return { success: false, error: 'Associated booking not found.', statusCode: 404 };
  }

  const isOwner =
    (booking.userId && booking.userId === params.userId) ||
    booking.requesterEmail.toLowerCase() === params.userEmail.toLowerCase();
  if (!isOwner) {
    return {
      success: false,
      error: 'Forbidden: Only the booking owner can dispute this assessment.',
      statusCode: 403,
    };
  }

  if (existing.disputeDeadline && Date.now() > new Date(existing.disputeDeadline).getTime()) {
    return {
      success: false,
      error: 'The dispute deadline for this inspection report has passed.',
      statusCode: 422,
    };
  }

  const nowIso = new Date().toISOString();
  const updated: DamageReport = {
    ...existing,
    status: 'UNDER_REVIEW',
    disputeStatus: 'OPEN',
    disputeReason: params.disputeReason.trim(),
    disputedAt: nowIso,
    updatedAt: nowIso,
  };

  await bookingStore.recordAuditEvent({
    actorId: toNullableUuid(params.userId),
    actorEmail: params.userEmail,
    action: 'UPDATE_DAMAGE_REPORT',
    entityType: 'DamageReport',
    entityId: updated.id,
    summary: `Booking user disputed inspection report for ${updated.bookingReference}: "${updated.disputeReason}"`,
    metadata: {
      previousStatus: existing.status,
      newStatus: updated.status,
      disputeReason: updated.disputeReason,
      updatedReport: updated,
    },
  });

  return { success: true, report: updated };
}
