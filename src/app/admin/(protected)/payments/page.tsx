import { Metadata } from 'next';
import { connection } from 'next/server';
import { redirect } from 'next/navigation';
import { CreditCard } from 'lucide-react';
import { requireAdminOnly } from '@/lib/auth/admin-auth';
import { getAuditEvents } from '@/lib/services/booking-store';
import { listAllPayments } from '@/lib/services/payment-store';
import { AdminPaymentsClient } from '@/components/admin/admin-payments-client';

export const metadata: Metadata = {
  title: 'Payments & Refunds | CivicSpaces Admin',
  description: 'Review payment transactions, failed attempts, and customer refund requests.',
};

export const instant = false;

export default async function AdminPaymentsPage() {
  await connection();
  const session = await requireAdminOnly();
  if (!session.isAuthenticated || !session.user) {
    redirect('/admin/calendar');
  }

  const [payments, allAudit] = await Promise.all([
    listAllPayments(),
    getAuditEvents(),
  ]);

  const paymentEvents = allAudit.filter(
    (ev) => ev.action === 'PAYMENT_FAILED' || ev.action === 'PAYMENT_REFUND_REQUESTED'
  );

  return (
    <div className="space-y-6">
      <div className="border-b border-[#E5DFD5] pb-5">
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#EBF3EE] text-[#1A3B2B] text-xs font-semibold mb-2">
          <CreditCard className="w-3.5 h-3.5" />
          <span>Billing &amp; Transactions</span>
        </div>
        <h1 className="text-2xl font-bold text-[#1C1917] tracking-tight">
          Payments &amp; Refund Management
        </h1>
        <p className="text-sm text-[#615B52] mt-1">
          Track successful, pending, and failed online payments, inspect provider references, and process eligible customer refunds.
        </p>
      </div>

      <AdminPaymentsClient initialPayments={payments} paymentEvents={paymentEvents} />
    </div>
  );
}
