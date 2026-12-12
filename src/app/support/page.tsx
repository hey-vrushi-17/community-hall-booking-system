import { Metadata } from 'next';
import { LifeBuoy } from 'lucide-react';
import { SupportCenterClient } from '@/components/support/support-center-client';

export const metadata: Metadata = {
  title: 'Help & Support Center | CivicSpaces',
  description: 'Common questions, booking-linked help requests, and private support ticket tracking.',
};

export const dynamic = 'force-dynamic';

export default async function SupportPage({
  searchParams,
}: {
  searchParams: Promise<{ ref?: string; ticket?: string }>;
}) {
  const { ref, ticket } = await searchParams;

  return (
    <div className="py-10 md:py-14">
      <div className="civic-container max-w-5xl space-y-6">
        <div className="border-b border-[#E5DFD5] pb-5">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#EBF3EE] text-[#1A3B2B] text-xs font-semibold mb-2">
            <LifeBuoy className="w-3.5 h-3.5" />
            <span>Help &amp; Support</span>
          </div>
          <h1 className="text-2xl font-bold text-[#1C1917] tracking-tight">
            Help &amp; Support Center
          </h1>
          <p className="text-sm text-[#615B52] mt-1">
            Browse common questions, submit a help request linked to your booking reference, or track an existing support ticket securely.
          </p>
        </div>

        <SupportCenterClient
          initialBookingRef={ref || ''}
          initialTicketRef={ticket || ''}
        />
      </div>
    </div>
  );
}
