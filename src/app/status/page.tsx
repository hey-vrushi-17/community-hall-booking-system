import { Metadata } from 'next';
import Link from 'next/link';
import { Activity } from 'lucide-react';
import { getSystemServiceStatus } from '@/lib/services/service-status';
import { ServiceStatusClient } from '@/components/status/service-status-client';

export const metadata: Metadata = {
  title: 'Service Status | CivicSpaces',
  description:
    'Live operational status for CivicSpaces booking, availability, payment, and email notification services.',
};

export const dynamic = 'force-dynamic';

export default async function ServiceStatusPage() {
  const initialReport = await getSystemServiceStatus();

  return (
    <div className="py-10 md:py-14">
      <div className="civic-container max-w-4xl space-y-8">
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-[#615B52]">
          <Link href="/" className="hover:text-[#1A3B2B] transition-colors">
            Home
          </Link>
          <span>/</span>
          <span className="font-semibold text-[#1C1917]">Service Status</span>
        </nav>

        <div className="border-b border-[#E5DFD5] pb-6">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#EBF3EE] text-[#1A3B2B] text-xs font-semibold mb-3">
            <Activity className="w-3.5 h-3.5" />
            <span>Platform Health</span>
          </div>
          <h1 className="text-3xl font-bold text-[#1C1917] tracking-tight">
            System &amp; Service Status
          </h1>
          <p className="text-sm text-[#615B52] mt-1.5 leading-relaxed">
            Real-time operational health for booking intake, slot availability, online payments, and email notifications.
          </p>
        </div>

        <ServiceStatusClient initialReport={initialReport} />
      </div>
    </div>
  );
}
