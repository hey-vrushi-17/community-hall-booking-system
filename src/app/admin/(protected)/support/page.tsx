import { Metadata } from 'next';
import { LifeBuoy } from 'lucide-react';
import { listAllSupportTickets } from '@/lib/services/support-store';
import { SupportQueueClient } from '@/components/admin/support-queue-client';

export const metadata: Metadata = {
  title: 'Support Queue | CivicSpaces Admin',
  description: 'Review and respond to user support tickets linked to bookings.',
};

export const dynamic = 'force-dynamic';

export default async function AdminSupportPage() {
  const initialTickets = await listAllSupportTickets();

  return (
    <div className="space-y-6">
      <div className="border-b border-[#E5DFD5] pb-5">
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#EBF3EE] text-[#1A3B2B] text-xs font-semibold mb-2">
          <LifeBuoy className="w-3.5 h-3.5" />
          <span>Customer Support</span>
        </div>
        <h1 className="text-2xl font-bold text-[#1C1917] tracking-tight">
          Support Requests &amp; Inquiries
        </h1>
        <p className="text-sm text-[#615B52] mt-1">
          Respond to user inquiries linked to booking references and update ticket resolution status.
        </p>
      </div>

      <SupportQueueClient initialTickets={initialTickets} />
    </div>
  );
}
