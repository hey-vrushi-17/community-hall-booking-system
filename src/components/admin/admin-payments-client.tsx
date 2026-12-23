'use client';

import * as React from 'react';
import { CreditCard, CheckCircle2, AlertTriangle, Clock, RotateCcw } from 'lucide-react';
import { AuditEvent, BookingPaymentRecord } from '@/types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Alert } from '@/components/ui/alert';
import { formatDateTimeInAppTz } from '@/lib/utils/timezone';

interface AdminPaymentsClientProps {
  initialPayments: BookingPaymentRecord[];
  paymentEvents: AuditEvent[];
}

export function AdminPaymentsClient({
  initialPayments,
  paymentEvents,
}: AdminPaymentsClientProps) {
  const [payments, setPayments] = React.useState<BookingPaymentRecord[]>(initialPayments);
  const [statusFilter, setStatusFilter] = React.useState<string>('ALL');
  const [refundTarget, setRefundTarget] = React.useState<BookingPaymentRecord | null>(null);
  const [refundAmount, setRefundAmount] = React.useState('');
  const [refundReason, setRefundReason] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const [feedback, setFeedback] = React.useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  const filtered = React.useMemo(() => {
    if (statusFilter === 'ALL') return payments;
    return payments.filter((p) => p.paymentStatus === statusFilter);
  }, [payments, statusFilter]);

  const paidCount = payments.filter(
    (p) => p.paymentStatus === 'PAID' || p.paymentStatus === 'DEPOSIT_PAID'
  ).length;
  const pendingCount = payments.filter((p) => p.paymentStatus === 'UNPAID').length;
  const refundedCount = payments.filter(
    (p) => p.paymentStatus === 'REFUNDED' || p.paymentStatus === 'PARTIALLY_REFUNDED'
  ).length;
  const failedEvents = paymentEvents.filter((e) => e.action === 'PAYMENT_FAILED');
  const refundRequests = paymentEvents.filter((e) => e.action === 'PAYMENT_REFUND_REQUESTED');

  const handleIssueRefund = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!refundTarget || busy) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch(
        `/api/admin/bookings/${encodeURIComponent(refundTarget.bookingId)}/refund`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            amount: refundAmount ? Number(refundAmount) : undefined,
            reason: refundReason.trim() || 'Approved by facility administration',
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'error', text: data?.error || 'Failed to process refund.' });
        return;
      }
      if (data.payment) {
        setPayments((prev) =>
          prev.map((p) => (p.bookingId === data.payment.bookingId ? data.payment : p))
        );
      }
      setFeedback({ type: 'success', text: data.message || 'Refund processed.' });
      setRefundTarget(null);
      setRefundAmount('');
      setRefundReason('');
    } catch {
      setFeedback({ type: 'error', text: 'Network error while issuing refund.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="civic-card p-4 bg-white border border-[#E5DFD5] flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold uppercase text-[#8A8275]">Successful</span>
            <p className="text-2xl font-extrabold text-[#1A3B2B]">{paidCount}</p>
          </div>
          <CheckCircle2 className="w-6 h-6 text-[#1A3B2B]" />
        </div>
        <div className="civic-card p-4 bg-white border border-[#E5DFD5] flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold uppercase text-[#8A8275]">Pending / Unpaid</span>
            <p className="text-2xl font-extrabold text-[#C85A32]">{pendingCount}</p>
          </div>
          <Clock className="w-6 h-6 text-[#C85A32]" />
        </div>
        <div className="civic-card p-4 bg-white border border-[#E5DFD5] flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold uppercase text-[#8A8275]">Refunded</span>
            <p className="text-2xl font-extrabold text-[#18283E]">{refundedCount}</p>
          </div>
          <RotateCcw className="w-6 h-6 text-[#18283E]" />
        </div>
        <div className="civic-card p-4 bg-white border border-[#E5DFD5] flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold uppercase text-[#8A8275]">Failed Attempts</span>
            <p className="text-2xl font-extrabold text-[#B42318]">{failedEvents.length}</p>
          </div>
          <AlertTriangle className="w-6 h-6 text-[#B42318]" />
        </div>
      </div>

      {feedback && (
        <Alert variant={feedback.type === 'success' ? 'success' : 'error'}>
          {feedback.text}
        </Alert>
      )}

      {/* Transactions Table */}
      <div className="civic-card p-5 bg-white border border-[#E5DFD5] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5DFD5] pb-3">
          <h2 className="text-sm font-bold text-[#1C1917] flex items-center gap-1.5">
            <CreditCard className="w-4 h-4 text-[#1A3B2B]" />
            Payment Transactions ({filtered.length})
          </h2>
          <select
            aria-label="Filter by payment status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-9 px-2.5 rounded border border-[#D8CBB8] bg-[#FBF9F5] text-xs"
          >
            <option value="ALL">All Statuses</option>
            <option value="PAID">Paid</option>
            <option value="DEPOSIT_PAID">Deposit Paid</option>
            <option value="UNPAID">Unpaid / Pending</option>
            <option value="PARTIALLY_REFUNDED">Partially Refunded</option>
            <option value="REFUNDED">Refunded</option>
          </select>
        </div>

        {filtered.length === 0 ? (
          <p className="py-8 text-center text-xs text-[#615B52]">
            No payment transactions recorded yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#E5DFD5] text-[#615B52] text-[11px] uppercase">
                  <th className="py-2 pr-3 font-semibold">Booking</th>
                  <th className="py-2 pr-3 font-semibold">Provider &amp; Ref</th>
                  <th className="py-2 pr-3 font-semibold">Paid / Total</th>
                  <th className="py-2 pr-3 font-semibold">Refunded</th>
                  <th className="py-2 pr-3 font-semibold">Status</th>
                  <th className="py-2 text-right font-semibold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFECE6]">
                {filtered.map((p) => {
                  const refundable = p.amountPaid - p.refundedAmount;
                  return (
                    <tr key={p.id} className="hover:bg-[#FBF9F5]">
                      <td className="py-2.5 pr-3 font-mono font-bold text-[#18283E]">
                        {p.bookingReference}
                      </td>
                      <td className="py-2.5 pr-3 text-[#615B52]">
                        <span className="font-semibold text-[#1C1917] uppercase">
                          {p.provider || '—'}
                        </span>
                        {p.providerPaymentIntentId && (
                          <span className="block font-mono text-[10px]">
                            {p.providerPaymentIntentId}
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 pr-3 font-semibold text-[#1A3B2B]">
                        ₹{p.amountPaid.toLocaleString('en-IN')} / ₹{p.totalAmount.toLocaleString('en-IN')}
                      </td>
                      <td className="py-2.5 pr-3 text-[#615B52]">
                        ₹{p.refundedAmount.toLocaleString('en-IN')}
                      </td>
                      <td className="py-2.5 pr-3">
                        <Badge
                          variant={
                            p.paymentStatus === 'PAID'
                              ? 'success'
                              : p.paymentStatus === 'UNPAID'
                              ? 'warning'
                              : 'neutral'
                          }
                          className="text-[10px]"
                        >
                          {p.paymentStatus}
                        </Badge>
                      </td>
                      <td className="py-2.5 text-right">
                        {refundable > 0 && p.providerPaymentIntentId ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setRefundTarget(p);
                              setRefundAmount(String(refundable));
                              setRefundReason('');
                            }}
                            className="text-[11px] h-8"
                          >
                            Issue Refund
                          </Button>
                        ) : (
                          <span className="text-[11px] text-[#8A8275]">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Refund Requests & Failed Payment Events */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="civic-card p-5 bg-white border border-[#E5DFD5] space-y-3">
          <h3 className="text-sm font-bold text-[#1C1917] border-b border-[#E5DFD5] pb-2">
            Customer Refund Requests ({refundRequests.length})
          </h3>
          {refundRequests.length === 0 ? (
            <p className="py-4 text-xs text-[#615B52]">No customer refund requests submitted.</p>
          ) : (
            <div className="space-y-2">
              {refundRequests.slice(0, 10).map((ev) => (
                <div key={ev.id} className="p-3 rounded bg-[#FEF6EE] border border-[#F9DBAF] text-xs space-y-1">
                  <div className="flex justify-between text-[10px] text-[#8A8275]">
                    <span>{ev.actorEmail}</span>
                    <span>{formatDateTimeInAppTz(ev.timestamp)}</span>
                  </div>
                  <p className="font-medium text-[#1C1917]">{ev.summary}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="civic-card p-5 bg-white border border-[#E5DFD5] space-y-3">
          <h3 className="text-sm font-bold text-[#1C1917] border-b border-[#E5DFD5] pb-2">
            Failed Payment Attempts ({failedEvents.length})
          </h3>
          {failedEvents.length === 0 ? (
            <p className="py-4 text-xs text-[#615B52]">No failed payment events logged.</p>
          ) : (
            <div className="space-y-2">
              {failedEvents.slice(0, 10).map((ev) => (
                <div key={ev.id} className="p-3 rounded bg-[#FEF3F2] border border-[#FECDCA] text-xs space-y-1">
                  <span className="text-[10px] text-[#8A8275] block">
                    {formatDateTimeInAppTz(ev.timestamp)}
                  </span>
                  <p className="font-medium text-[#B42318]">{ev.summary}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Refund Modal */}
      {refundTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleIssueRefund}
            className="bg-white rounded-xl border border-[#E5DFD5] p-5 max-w-md w-full space-y-4 text-xs"
          >
            <h3 className="text-base font-bold text-[#1C1917]">
              Process Refund — {refundTarget.bookingReference}
            </h3>
            <div>
              <label className="block font-semibold mb-1">Refund Amount (INR)</label>
              <input
                type="number"
                min={1}
                max={refundTarget.amountPaid - refundTarget.refundedAmount}
                value={refundAmount}
                onChange={(e) => setRefundAmount(e.target.value)}
                required
                className="w-full h-9 px-2.5 rounded border border-[#D8CBB8] bg-[#FBF9F5]"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Reason / Decision Notes</label>
              <textarea
                rows={2}
                required
                value={refundReason}
                onChange={(e) => setRefundReason(e.target.value)}
                placeholder="Reason for refund..."
                className="w-full p-2.5 rounded border border-[#D8CBB8] bg-[#FBF9F5]"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setRefundTarget(null)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={busy}
                className="bg-[#1A3B2B] text-white"
              >
                {busy ? 'Processing...' : 'Confirm Refund'}
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
