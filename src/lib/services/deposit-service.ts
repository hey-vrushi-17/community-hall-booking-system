import {
  Booking,
  DamageReport,
  DepositRefundStatus,
  DepositReturnRecord,
  DepositTrackingSummary,
  Hall,
} from '@/types';
import { createAdminClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { bookingStore, getBookingById } from '@/lib/services/booking-store';
import { getAllDamageReports } from '@/lib/services/damage-report-store';
import { getHallById } from '@/lib/services/hall-service';
import { getPaymentForBooking, recordProviderRefund } from '@/lib/services/payment-store';

export const DEPOSIT_REFUND_CONDITIONS: string[] = [
  '100% of the security deposit is refundable within 5–7 business days after a clean post-event inspection (No Damage).',
  'Documented repair, extra cleaning, or late-overstay penalties assessed during post-event inspection are deducted from the deposit.',
  'If assessed repair costs equal or exceed the deposit amount, the deposit is forfeited and the balance is invoiced separately.',
  'Cancellations made outside the free cancellation window may be subject to partial or full deposit retention per facility terms.',
];

export function computeDepositPaymentDeadline(booking: Booking): string {
  const approvalBaseMs = new Date(booking.reviewedAt || booking.createdAt).getTime();
  const plus48hMs = approvalBaseMs + 48 * 60 * 60 * 1000;
  const startMs = new Date(booking.startTime).getTime();
  const minus24hMs = startMs - 24 * 60 * 60 * 1000;

  // Earlier of 48h after approval or 24h before event start, clamped to event start
  const deadlineMs = Math.min(plus48hMs, Math.max(approvalBaseMs, minus24hMs), startMs);
  return new Date(deadlineMs).toISOString();
}

function isMissingTableError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === '42P01' ||
    error.code === 'PGRST205' ||
    Boolean(error.message?.includes('deposit_returns'))
  );
}

interface DatabaseDepositReturnRow {
  id: string;
  booking_id: string;
  booking_reference: string;
  required_deposit: number | string;
  returned_amount: number | string;
  deduction_amount: number | string;
  refund_status: DepositRefundStatus;
  return_method: 'STRIPE_REFUND' | 'BANK_TRANSFER' | 'CASH_DESK';
  reference_code: string | null;
  notes: string | null;
  inspection_status: DamageReport['status'] | 'NOT_INSPECTED' | null;
  recorded_by: string;
  recorded_at: string;
}

function mapDepositReturnRow(row: DatabaseDepositReturnRow): DepositReturnRecord {
  return {
    id: row.id,
    bookingId: row.booking_id,
    bookingReference: row.booking_reference,
    requiredDeposit: Number(row.required_deposit) || 0,
    returnedAmount: Number(row.returned_amount) || 0,
    deductionAmount: Number(row.deduction_amount) || 0,
    refundStatus: row.refund_status,
    returnMethod: row.return_method,
    referenceCode: row.reference_code,
    notes: row.notes,
    inspectionStatus: row.inspection_status || 'NOT_INSPECTED',
    recordedBy: row.recorded_by,
    recordedAt: row.recorded_at,
  };
}

async function reconstructDepositReturnsFromAuditLogs(): Promise<Map<string, DepositReturnRecord>> {
  const events = await bookingStore.getAuditEvents();
  const ordered = [...events].sort(
    (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
  );
  const map = new Map<string, DepositReturnRecord>();
  for (const ev of ordered) {
    if (ev.entityType !== 'Payment') continue;
    const rec = ev.metadata?.depositReturn as DepositReturnRecord | undefined;
    if (rec?.bookingId) {
      map.set(rec.bookingId, rec);
    }
  }
  return map;
}

export async function getDepositReturnForBooking(
  bookingId: string
): Promise<DepositReturnRecord | null> {
  if (isSupabaseConfigured()) {
    const adminClient = createAdminClient();
    if (adminClient) {
      const { data, error } = await adminClient
        .from('deposit_returns')
        .select('*')
        .eq('booking_id', bookingId)
        .order('recorded_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (!error && data) {
        return mapDepositReturnRow(data as unknown as DatabaseDepositReturnRow);
      }
      if (error && !isMissingTableError(error)) {
        console.error('Deposit return fetch error:', error);
      }
    }
  }

  const fromAudit = await reconstructDepositReturnsFromAuditLogs();
  return fromAudit.get(bookingId) || null;
}

export async function getAllDepositReturns(): Promise<DepositReturnRecord[]> {
  if (isSupabaseConfigured()) {
    const adminClient = createAdminClient();
    if (adminClient) {
      const { data, error } = await adminClient
        .from('deposit_returns')
        .select('*')
        .order('recorded_at', { ascending: false });

      if (!error && data) {
        return (data as unknown as DatabaseDepositReturnRow[]).map(mapDepositReturnRow);
      }
      if (error && !isMissingTableError(error)) {
        console.error('Deposit returns list error:', error);
      }
    }
  }

  const fromAudit = await reconstructDepositReturnsFromAuditLogs();
  return Array.from(fromAudit.values()).sort(
    (a, b) => new Date(b.recordedAt).getTime() - new Date(a.recordedAt).getTime()
  );
}

export async function getDepositTrackingSummary(
  booking: Booking,
  hall?: Hall | null
): Promise<DepositTrackingSummary> {
  const resolvedHall = hall ?? (await getHallById(booking.hallId));
  const [payment, reports, depositReturn] = await Promise.all([
    getPaymentForBooking(booking, resolvedHall),
    getAllDamageReports(),
    getDepositReturnForBooking(booking.id),
  ]);

  const bookingReports = reports
    .filter((r) => r.bookingId === booking.id && r.inspectionStage !== 'PRE_EVENT')
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  const latestReport = bookingReports[0] || null;

  const paymentDeadline = computeDepositPaymentDeadline(booking);
  const depositCovered = Math.min(payment.depositAmount, payment.amountPaid);
  const isPastDeadline =
    payment.amountPaid < payment.depositAmount && Date.now() > new Date(paymentDeadline).getTime();

  let refundStatus: DepositRefundStatus;
  let returnedAmount = 0;
  let deductionAmount = 0;

  if (depositReturn) {
    refundStatus = depositReturn.refundStatus;
    returnedAmount = depositReturn.returnedAmount;
    deductionAmount = depositReturn.deductionAmount;
  } else if (payment.refundedAmount > 0 && payment.depositAmount > 0) {
    returnedAmount = Math.min(payment.depositAmount, payment.refundedAmount);
    deductionAmount = Math.max(0, payment.depositAmount - returnedAmount);
    refundStatus = returnedAmount >= payment.depositAmount ? 'RETURNED' : 'PARTIALLY_RETURNED';
  } else if (payment.amountPaid === 0 && payment.depositAmount > 0) {
    refundStatus = 'NOT_PAID';
  } else if (latestReport?.status === 'NO_DAMAGE') {
    refundStatus = 'INSPECTION_PASSED';
  } else if (new Date(booking.endTime).getTime() <= Date.now()) {
    refundStatus = 'PENDING_INSPECTION';
  } else {
    refundStatus = 'HELD';
  }

  return {
    bookingId: booking.id,
    bookingReference: booking.referenceNumber,
    requiredDeposit: payment.depositAmount,
    amountPaid: payment.amountPaid,
    depositCovered,
    paymentStatus: payment.paymentStatus,
    paymentDeadline,
    isPastDeadline,
    refundConditions: DEPOSIT_REFUND_CONDITIONS,
    inspectionStatus: latestReport ? latestReport.status : 'NOT_INSPECTED',
    inspectionDate: latestReport?.inspectionDate || null,
    inspectionNotes: latestReport?.damageDescription || null,
    repairCost: latestReport?.repairCost || 0,
    refundStatus,
    returnedAmount,
    deductionAmount,
    returnedAt: depositReturn?.recordedAt || payment.refundedAt || null,
    returnMethod: depositReturn?.returnMethod || null,
    returnReference: depositReturn?.referenceCode || payment.lastRefundId || null,
    returnNotes: depositReturn?.notes || null,
  };
}

export async function recordDepositReturn(params: {
  bookingId: string;
  returnedAmount: number;
  returnMethod: 'STRIPE_REFUND' | 'BANK_TRANSFER' | 'CASH_DESK';
  referenceCode?: string;
  notes?: string;
  actorEmail: string;
}): Promise<{
  success: boolean;
  record?: DepositReturnRecord;
  summary?: DepositTrackingSummary;
  error?: string;
  statusCode?: number;
}> {
  const booking = await getBookingById(params.bookingId);
  if (!booking) {
    return { success: false, error: 'Booking not found.', statusCode: 404 };
  }

  const hall = await getHallById(booking.hallId);
  const [payment, reports] = await Promise.all([
    getPaymentForBooking(booking, hall),
    getAllDamageReports(),
  ]);

  const requiredDeposit = payment.depositAmount;
  if (requiredDeposit <= 0) {
    return {
      success: false,
      error: 'This booking has no required security deposit.',
      statusCode: 422,
    };
  }

  const returnedAmount = Math.round(Number(params.returnedAmount) * 100) / 100;
  if (!Number.isFinite(returnedAmount) || returnedAmount < 0 || returnedAmount > requiredDeposit) {
    return {
      success: false,
      error: `Returned amount must be between ₹0 and ₹${requiredDeposit.toLocaleString('en-IN')}.`,
      statusCode: 422,
    };
  }

  const deductionAmount = Math.max(0, Math.round((requiredDeposit - returnedAmount) * 100) / 100);
  const refundStatus: DepositRefundStatus =
    returnedAmount === 0
      ? 'FORFEITED'
      : returnedAmount < requiredDeposit
      ? 'PARTIALLY_RETURNED'
      : 'RETURNED';

  const latestReport =
    reports
      .filter((r) => r.bookingId === booking.id && r.inspectionStage !== 'PRE_EVENT')
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())[0] || null;

  const nowIso = new Date().toISOString();
  const record: DepositReturnRecord = {
    id: `dep-${Date.now().toString(36)}-${Math.floor(1000 + Math.random() * 9000)}`,
    bookingId: booking.id,
    bookingReference: booking.referenceNumber,
    requiredDeposit,
    returnedAmount,
    deductionAmount,
    refundStatus,
    returnMethod: params.returnMethod,
    referenceCode: params.referenceCode?.trim() || null,
    notes: params.notes?.trim() || null,
    inspectionStatus: latestReport ? latestReport.status : 'NOT_INSPECTED',
    recordedBy: params.actorEmail,
    recordedAt: nowIso,
  };

  if (isSupabaseConfigured()) {
    const adminClient = createAdminClient();
    if (adminClient) {
      const { error } = await adminClient.from('deposit_returns').insert({
        id: record.id,
        booking_id: record.bookingId,
        booking_reference: record.bookingReference,
        required_deposit: record.requiredDeposit,
        returned_amount: record.returnedAmount,
        deduction_amount: record.deductionAmount,
        refund_status: record.refundStatus,
        return_method: record.returnMethod,
        reference_code: record.referenceCode,
        notes: record.notes,
        inspection_status: record.inspectionStatus,
        recorded_by: record.recordedBy,
        recorded_at: record.recordedAt,
      });
      if (error && !isMissingTableError(error)) {
        console.error('Deposit return insert error:', error);
      }
    }
  }

  if (payment.amountPaid > 0 && returnedAmount > 0 && payment.refundedAmount < returnedAmount) {
    const delta = Math.min(payment.amountPaid - payment.refundedAmount, returnedAmount);
    if (delta > 0) {
      await recordProviderRefund({
        booking,
        hall,
        refundAmount: delta,
        refundId: record.referenceCode || record.id,
        reason: record.notes || 'Security deposit return',
        actorEmail: params.actorEmail,
      });
    }
  }

  await bookingStore.recordAuditEvent({
    actorEmail: params.actorEmail,
    action: 'DEPOSIT_RETURN_RECORDED',
    entityType: 'Payment',
    entityId: booking.id,
    summary: `Recorded deposit return for ${booking.referenceNumber}: ₹${returnedAmount.toLocaleString('en-IN')} returned, ₹${deductionAmount.toLocaleString('en-IN')} deducted (${refundStatus})`,
    metadata: { depositReturn: record },
  });

  const summary = await getDepositTrackingSummary(booking, hall);
  return { success: true, record, summary };
}
