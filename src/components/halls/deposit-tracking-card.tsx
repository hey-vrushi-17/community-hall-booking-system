'use client';

import * as React from 'react';
import { ShieldCheck, Clock, Info, CheckCircle2, AlertTriangle } from 'lucide-react';
import { DepositRefundStatus, DepositTrackingSummary } from '@/types';
import { formatDateTimeInAppTz, getTimezoneLabel } from '@/lib/utils/timezone';
import { useLanguage } from '@/lib/i18n/language-context';
import { PAYMENT_INSTRUCTIONS } from '@/lib/i18n/notices';

interface DepositTrackingCardProps {
  bookingId: string;
  bookingReference?: string;
}

const REFUND_STATUS_META: Record<
  DepositRefundStatus,
  { label: string; classes: string }
> = {
  NOT_PAID: {
    label: 'Deposit Unpaid',
    classes: 'bg-[#FAEEE8] text-[#9A3412] border-[#F1CEBF]',
  },
  HELD: {
    label: 'Deposit Held',
    classes: 'bg-[#EBF3EE] text-[#1A3B2B] border-[#CDE3D5]',
  },
  PENDING_INSPECTION: {
    label: 'Awaiting Inspection',
    classes: 'bg-[#FAEEE8] text-[#9A3412] border-[#F1CEBF]',
  },
  INSPECTION_PASSED: {
    label: 'Inspection Passed (Refund Pending)',
    classes: 'bg-[#EBF3EE] text-[#1A3B2B] border-[#CDE3D5]',
  },
  PARTIALLY_RETURNED: {
    label: 'Partially Returned',
    classes: 'bg-[#FAEEE8] text-[#9A3412] border-[#F1CEBF]',
  },
  RETURNED: {
    label: 'Fully Returned',
    classes: 'bg-[#EBF3EE] text-[#1A3B2B] border-[#CDE3D5]',
  },
  FORFEITED: {
    label: 'Deposit Forfeited',
    classes: 'bg-[#FEF3F2] text-[#B42318] border-[#FECDCA]',
  },
};

export function DepositTrackingCard({
  bookingId,
  bookingReference,
}: DepositTrackingCardProps) {
  const [deposit, setDeposit] = React.useState<DepositTrackingSummary | null>(null);
  const [showConditions, setShowConditions] = React.useState(false);
  const tzLabel = getTimezoneLabel();
  const { lang } = useLanguage();
  const paymentCopy = PAYMENT_INSTRUCTIONS[lang];

  React.useEffect(() => {
    let active = true;
    const qs = bookingReference ? `?ref=${encodeURIComponent(bookingReference)}` : '';
    fetch(`/api/bookings/${encodeURIComponent(bookingId)}/deposit${qs}`, {
      cache: 'no-store',
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.deposit) {
          setDeposit(data.deposit);
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [bookingId, bookingReference]);

  if (!deposit || deposit.requiredDeposit <= 0) {
    return null;
  }

  const statusMeta = REFUND_STATUS_META[deposit.refundStatus];

  return (
    <div className="p-3.5 rounded-lg bg-white border border-[#E5DFD5] space-y-2.5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-bold text-[#1C1917] inline-flex items-center gap-1.5">
          <ShieldCheck className="w-4 h-4 text-[#1A3B2B]" />
          <span>{paymentCopy.depositTitle}</span>
        </span>
        <span
          className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${statusMeta.classes}`}
        >
          {statusMeta.label}
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-[11px] text-[#615B52]">
        <div>
          <span className="block text-[#8A8275] uppercase font-semibold text-[10px]">
            {paymentCopy.requiredDepositLabel}
          </span>
          <strong className="text-[#1C1917] text-xs">
            ₹{deposit.requiredDeposit.toLocaleString('en-IN')}
          </strong>
          {deposit.depositCovered > 0 && (
            <span className="block text-[10px] text-[#1A3B2B]">
              ₹{deposit.depositCovered.toLocaleString('en-IN')} covered
            </span>
          )}
        </div>

        <div>
          <span className="block text-[#8A8275] uppercase font-semibold text-[10px]">
            {paymentCopy.paymentDeadlineLabel} ({tzLabel})
          </span>
          <span
            className={`font-semibold inline-flex items-center gap-1 ${
              deposit.isPastDeadline ? 'text-[#B42318]' : 'text-[#1C1917]'
            }`}
          >
            <Clock className="w-3 h-3 shrink-0" />
            {formatDateTimeInAppTz(deposit.paymentDeadline)}
          </span>
          {deposit.isPastDeadline && (
            <span className="block text-[10px] text-[#B42318] font-semibold">
              {paymentCopy.deadlinePassedWarning}
            </span>
          )}
        </div>

        <div>
          <span className="block text-[#8A8275] uppercase font-semibold text-[10px]">
            Inspection Result
          </span>
          {deposit.inspectionStatus === 'NOT_INSPECTED' ? (
            <span className="text-[#615B52]">Not yet inspected</span>
          ) : deposit.inspectionStatus === 'NO_DAMAGE' ? (
            <span className="text-[#1A3B2B] font-semibold inline-flex items-center gap-1">
              <CheckCircle2 className="w-3 h-3" />
              No Damage ({deposit.inspectionDate})
            </span>
          ) : deposit.inspectionStatus === 'PENALTY_ASSESSED' ? (
            <span className="text-[#B42318] font-semibold inline-flex items-center gap-1">
              <AlertTriangle className="w-3 h-3" />
              Penalty Assessed (₹{deposit.repairCost.toLocaleString('en-IN')})
            </span>
          ) : (
            <span className="text-[#9A3412] font-semibold">Under Review</span>
          )}
        </div>
      </div>

      {(deposit.returnedAmount > 0 || deposit.deductionAmount > 0 || deposit.returnedAt) && (
        <div className="p-2.5 rounded bg-[#FBF9F5] border border-[#E5DFD5] text-[11px] space-y-1">
          <div className="flex flex-wrap items-center gap-3 text-[#1C1917]">
            <span>
              Returned: <strong className="text-[#1A3B2B]">₹{deposit.returnedAmount.toLocaleString('en-IN')}</strong>
            </span>
            {deposit.deductionAmount > 0 && (
              <span>
                Deducted: <strong className="text-[#B42318]">₹{deposit.deductionAmount.toLocaleString('en-IN')}</strong>
              </span>
            )}
            {deposit.returnMethod && (
              <span className="text-[#615B52]">
                Method: {deposit.returnMethod.replace(/_/g, ' ')}
              </span>
            )}
            {deposit.returnReference && (
              <span className="font-mono text-[#615B52]">Ref: {deposit.returnReference}</span>
            )}
          </div>
          {deposit.returnNotes && (
            <p className="text-[#615B52] italic">Note: {deposit.returnNotes}</p>
          )}
        </div>
      )}

      <p className="text-[11px] text-[#4D4841] bg-[#FBF9F5] p-2.5 rounded border border-[#E5DFD5]">
        {paymentCopy.paymentTermsSummary}
      </p>

      <div className="pt-1 border-t border-[#E5DFD5]">
        <button
          type="button"
          onClick={() => setShowConditions((v) => !v)}
          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1A3B2B] hover:underline"
        >
          <Info className="w-3.5 h-3.5" />
          <span>{paymentCopy.refundConditionsTitle}</span>
        </button>
        {showConditions && (
          <ul className="mt-2 space-y-1 text-[11px] text-[#615B52] list-disc pl-4">
            {(lang === 'kn' ? paymentCopy.refundConditions : deposit.refundConditions).map(
              (cond, idx) => (
                <li key={idx}>{cond}</li>
              )
            )}
          </ul>
        )}
      </div>
    </div>
  );
}
