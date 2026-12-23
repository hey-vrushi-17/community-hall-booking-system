import { Booking, BookingPaymentRecord, BookingPaymentStatus, Hall } from '@/types';
import { createAdminClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { bookingStore } from '@/lib/services/booking-store';
import { calculateBookingFeeSummary } from '@/lib/config/compliance-config';
import { formatTimeInAppTz } from '@/lib/utils/timezone';

interface DatabasePaymentRow {
  id: string;
  booking_id: string;
  booking_reference: string;
  total_amount: number | string;
  deposit_amount: number | string;
  rental_amount: number | string;
  amount_paid: number | string;
  refunded_amount: number | string;
  balance_due: number | string;
  payment_status: BookingPaymentStatus;
  payment_method: string | null;
  provider: string | null;
  provider_session_id: string | null;
  provider_payment_intent_id: string | null;
  last_refund_id: string | null;
  paid_at: string | null;
  refunded_at: string | null;
  created_at: string;
  updated_at: string;
}

function mapPaymentRow(row: DatabasePaymentRow): BookingPaymentRecord {
  return {
    id: row.id,
    bookingId: row.booking_id,
    bookingReference: row.booking_reference,
    totalAmount: Number(row.total_amount) || 0,
    depositAmount: Number(row.deposit_amount) || 0,
    rentalAmount: Number(row.rental_amount) || 0,
    amountPaid: Number(row.amount_paid) || 0,
    refundedAmount: Number(row.refunded_amount) || 0,
    balanceDue: Number(row.balance_due) || 0,
    paymentStatus: row.payment_status,
    paymentMethod: row.payment_method,
    provider: row.provider,
    providerSessionId: row.provider_session_id,
    providerPaymentIntentId: row.provider_payment_intent_id,
    lastRefundId: row.last_refund_id,
    paidAt: row.paid_at,
    refundedAt: row.refunded_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function isMissingTableError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === '42P01' ||
    error.code === 'PGRST205' ||
    Boolean(error.message?.includes('booking_payments'))
  );
}

export function computeExpectedPaymentAmounts(booking: Booking, hall?: Hall | null) {
  const hourlyRate = hall?.hourlyRate ?? 0;
  const startHHMM = formatTimeInAppTz(booking.startTime);
  const endHHMM = formatTimeInAppTz(booking.endTime);
  const feeSummary = calculateBookingFeeSummary(hourlyRate, startHHMM, endHHMM);

  const durationHours = Math.max(
    0.5,
    Math.round(((new Date(booking.endTime).getTime() - new Date(booking.startTime).getTime()) / (1000 * 60 * 60)) * 100) / 100
  );
  const rentalAmount = feeSummary?.baseRentalFee ?? Math.round(hourlyRate * durationHours);
  const depositAmount =
    feeSummary?.securityDeposit ??
    (hourlyRate > 0 ? Math.max(500, Math.round(rentalAmount * 0.25)) : 0);
  const totalAmount = rentalAmount + depositAmount;
  return { rentalAmount, depositAmount, totalAmount };
}

async function reconstructPaymentsFromAuditLogs(): Promise<Map<string, BookingPaymentRecord>> {
  const events = await bookingStore.getAuditEvents();
  const ordered = [...events].sort(
    (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
  );
  const byBookingId = new Map<string, BookingPaymentRecord>();
  for (const ev of ordered) {
    if (ev.entityType !== 'Payment') continue;
    const rec = ev.metadata?.paymentRecord as BookingPaymentRecord | undefined;
    if (rec && rec.bookingId) {
      byBookingId.set(rec.bookingId, rec);
    }
  }
  return byBookingId;
}

export async function getPaymentForBooking(
  booking: Booking,
  hall?: Hall | null
): Promise<BookingPaymentRecord> {
  if (isSupabaseConfigured()) {
    const adminClient = createAdminClient();
    if (adminClient) {
      const { data, error } = await adminClient
        .from('booking_payments')
        .select('*')
        .eq('booking_id', booking.id)
        .maybeSingle();

      if (!error && data) {
        return mapPaymentRow(data as unknown as DatabasePaymentRow);
      }
      if (isMissingTableError(error)) {
        const fromLogs = await reconstructPaymentsFromAuditLogs();
        const existing = fromLogs.get(booking.id);
        if (existing) return existing;
      }
    }
  } else {
    const fromLogs = await reconstructPaymentsFromAuditLogs();
    const existing = fromLogs.get(booking.id);
    if (existing) return existing;
  }

  const { rentalAmount, depositAmount, totalAmount } = computeExpectedPaymentAmounts(booking, hall);
  const nowIso = new Date().toISOString();
  return {
    id: `pay-${booking.id}`,
    bookingId: booking.id,
    bookingReference: booking.referenceNumber,
    totalAmount,
    depositAmount,
    rentalAmount,
    amountPaid: 0,
    refundedAmount: 0,
    balanceDue: totalAmount,
    paymentStatus: 'UNPAID',
    paymentMethod: null,
    provider: null,
    providerSessionId: null,
    providerPaymentIntentId: null,
    lastRefundId: null,
    paidAt: null,
    refundedAt: null,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

export async function getPaymentsMapForBookings(
  bookings: Booking[],
  hallsById: Map<string, Hall>
): Promise<Record<string, BookingPaymentRecord>> {
  const result: Record<string, BookingPaymentRecord> = {};
  if (bookings.length === 0) return result;

  let dbMap = new Map<string, BookingPaymentRecord>();
  let useAuditFallback = !isSupabaseConfigured();

  if (isSupabaseConfigured()) {
    const adminClient = createAdminClient();
    if (adminClient) {
      const { data, error } = await adminClient
        .from('booking_payments')
        .select('*')
        .in('booking_id', bookings.map((b) => b.id));
      if (!error && data) {
        for (const row of data as unknown as DatabasePaymentRow[]) {
          const mapped = mapPaymentRow(row);
          dbMap.set(mapped.bookingId, mapped);
        }
      } else if (isMissingTableError(error)) {
        useAuditFallback = true;
      }
    }
  }

  if (useAuditFallback) {
    dbMap = await reconstructPaymentsFromAuditLogs();
  }

  const nowIso = new Date().toISOString();
  for (const b of bookings) {
    const existing = dbMap.get(b.id);
    if (existing) {
      result[b.id] = existing;
    } else {
      const hall = hallsById.get(b.hallId) || null;
      const { rentalAmount, depositAmount, totalAmount } = computeExpectedPaymentAmounts(b, hall);
      result[b.id] = {
        id: `pay-${b.id}`,
        bookingId: b.id,
        bookingReference: b.referenceNumber,
        totalAmount,
        depositAmount,
        rentalAmount,
        amountPaid: 0,
        refundedAmount: 0,
        balanceDue: totalAmount,
        paymentStatus: 'UNPAID',
        paymentMethod: null,
        provider: null,
        providerSessionId: null,
        providerPaymentIntentId: null,
        lastRefundId: null,
        paidAt: null,
        refundedAt: null,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
    }
  }
  return result;
}

async function savePaymentRecord(
  record: BookingPaymentRecord,
  auditAction: string,
  auditSummary: string,
  actorEmail: string
): Promise<BookingPaymentRecord> {
  if (isSupabaseConfigured()) {
    const adminClient = createAdminClient();
    if (adminClient) {
      const { data, error } = await adminClient
        .from('booking_payments')
        .upsert(
          {
            id: record.id,
            booking_id: record.bookingId,
            booking_reference: record.bookingReference,
            total_amount: record.totalAmount,
            deposit_amount: record.depositAmount,
            rental_amount: record.rentalAmount,
            amount_paid: record.amountPaid,
            refunded_amount: record.refundedAmount,
            balance_due: record.balanceDue,
            payment_status: record.paymentStatus,
            payment_method: record.paymentMethod || null,
            provider: record.provider || null,
            provider_session_id: record.providerSessionId || null,
            provider_payment_intent_id: record.providerPaymentIntentId || null,
            last_refund_id: record.lastRefundId || null,
            paid_at: record.paidAt || null,
            refunded_at: record.refundedAt || null,
            created_at: record.createdAt,
            updated_at: record.updatedAt,
          },
          { onConflict: 'booking_id' }
        )
        .select('*')
        .single();

      if (!error && data) {
        const saved = mapPaymentRow(data as unknown as DatabasePaymentRow);
        await bookingStore.recordAuditEvent({
          actorEmail,
          action: auditAction,
          entityType: 'Payment',
          entityId: saved.bookingId,
          summary: auditSummary,
          metadata: { paymentRecord: saved },
        });
        return saved;
      }
    }
  }

  await bookingStore.recordAuditEvent({
    actorEmail,
    action: auditAction,
    entityType: 'Payment',
    entityId: record.bookingId,
    summary: auditSummary,
    metadata: { paymentRecord: record },
  });
  return record;
}

export async function recordCheckoutInitiated(params: {
  booking: Booking;
  hall?: Hall | null;
  sessionId: string;
  provider?: 'razorpay' | 'stripe';
}): Promise<BookingPaymentRecord> {
  const current = await getPaymentForBooking(params.booking, params.hall);
  const provider = params.provider || 'stripe';
  const updated: BookingPaymentRecord = {
    ...current,
    provider,
    providerSessionId: params.sessionId,
    updatedAt: new Date().toISOString(),
  };
  return savePaymentRecord(
    updated,
    'PAYMENT_CHECKOUT_INITIATED',
    `${provider === 'razorpay' ? 'Razorpay' : 'Stripe'} checkout initiated for ${params.booking.referenceNumber} (unpaid until provider confirmation)`,
    params.booking.requesterEmail
  );
}

export async function confirmProviderPayment(params: {
  booking: Booking;
  hall?: Hall | null;
  paidDelta: number;
  paymentIntentId: string;
  sessionId: string;
  paymentMethod?: string;
  provider?: 'razorpay' | 'stripe';
}): Promise<{ record: BookingPaymentRecord; newlyConfirmed: boolean }> {
  const current = await getPaymentForBooking(params.booking, params.hall);

  // Idempotency: if this exact payment intent was already recorded, do not double-count
  if (
    current.providerPaymentIntentId === params.paymentIntentId &&
    current.amountPaid > 0
  ) {
    return { record: current, newlyConfirmed: false };
  }

  const provider = params.provider || 'stripe';
  const nextPaid = Math.min(current.totalAmount, current.amountPaid + Math.max(0, params.paidDelta));
  const nextBalance = Math.max(0, current.totalAmount - nextPaid);
  const nextStatus: BookingPaymentStatus =
    nextBalance === 0 ? 'PAID' : nextPaid > 0 ? 'DEPOSIT_PAID' : 'UNPAID';
  const nowIso = new Date().toISOString();

  const updated: BookingPaymentRecord = {
    ...current,
    amountPaid: nextPaid,
    balanceDue: nextBalance,
    paymentStatus: nextStatus,
    paymentMethod:
      params.paymentMethod ||
      (provider === 'razorpay' ? 'Razorpay Online Payment' : 'Stripe Online Payment'),
    provider,
    providerSessionId: params.sessionId,
    providerPaymentIntentId: params.paymentIntentId,
    paidAt: nowIso,
    updatedAt: nowIso,
  };

  const saved = await savePaymentRecord(
    updated,
    'PAYMENT_CONFIRMED',
    `${provider === 'razorpay' ? 'Razorpay' : 'Stripe'} confirmed payment of Rs. ${params.paidDelta} for ${params.booking.referenceNumber} (${nextStatus})`,
    params.booking.requesterEmail
  );
  return { record: saved, newlyConfirmed: true };
}

export async function recordProviderRefund(params: {
  booking: Booking;
  hall?: Hall | null;
  refundAmount: number;
  refundId: string;
  reason: string;
  actorEmail: string;
  provider?: 'razorpay' | 'stripe';
}): Promise<BookingPaymentRecord> {
  const current = await getPaymentForBooking(params.booking, params.hall);
  const nextRefunded = Math.min(current.amountPaid, current.refundedAmount + params.refundAmount);
  const nextStatus: BookingPaymentStatus =
    nextRefunded >= current.amountPaid ? 'REFUNDED' : 'PARTIALLY_REFUNDED';
  const nowIso = new Date().toISOString();
  const providerLabel = params.provider === 'razorpay' ? 'Razorpay' : 'Stripe';

  const updated: BookingPaymentRecord = {
    ...current,
    refundedAmount: nextRefunded,
    paymentStatus: nextStatus,
    lastRefundId: params.refundId,
    refundedAt: nowIso,
    updatedAt: nowIso,
  };

  return savePaymentRecord(
    updated,
    'PAYMENT_REFUNDED',
    `Refund of Rs. ${params.refundAmount} confirmed by ${providerLabel} for ${params.booking.referenceNumber} (${nextStatus}) — ${params.reason}`,
    params.actorEmail
  );
}

export async function listAllPayments(): Promise<BookingPaymentRecord[]> {
  if (isSupabaseConfigured()) {
    const adminClient = createAdminClient();
    if (adminClient) {
      const { data, error } = await adminClient
        .from('booking_payments')
        .select('*')
        .order('updated_at', { ascending: false });
      if (!error && Array.isArray(data)) {
        return (data as unknown as DatabasePaymentRow[]).map(mapPaymentRow);
      }
      if (error && !isMissingTableError(error)) {
        console.error('Failed to list booking payments:', error);
      }
    }
  }
  const map = await reconstructPaymentsFromAuditLogs();
  return Array.from(map.values()).sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );
}

export async function recordFailedPayment(params: {
  bookingId: string;
  bookingReference: string;
  provider: 'razorpay' | 'stripe';
  paymentId: string;
  reason: string;
}) {
  await bookingStore.recordAuditEvent({
    actorEmail: 'payment-webhook@civic.local',
    action: 'PAYMENT_FAILED',
    entityType: 'Payment',
    entityId: params.bookingId,
    summary: `${params.provider === 'razorpay' ? 'Razorpay' : 'Stripe'} payment failed for ${params.bookingReference} (${params.paymentId}): ${params.reason}`,
    metadata: {
      provider: params.provider,
      paymentId: params.paymentId,
      reason: params.reason,
    },
  });
}
