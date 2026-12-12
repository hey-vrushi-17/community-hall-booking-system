import { Metadata } from 'next';
import { ShieldCheck } from 'lucide-react';
import { getAllHallsAdmin } from '@/lib/services/hall-service';
import { listVenueVerifications } from '@/lib/services/venue-verification-store';
import { VenueVerificationClient } from '@/components/admin/venue-verification-client';

export const metadata: Metadata = {
  title: 'Venue Data Verification | CivicSpaces Admin',
  description: 'Review hall addresses, rates, amenities, accessibility details, and photos.',
};

export const dynamic = 'force-dynamic';

export default async function AdminVerificationPage() {
  const [halls, initialVerifications] = await Promise.all([
    getAllHallsAdmin(true),
    listVenueVerifications(),
  ]);

  return (
    <div className="space-y-6">
      <div className="border-b border-[#E5DFD5] pb-5">
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#EBF3EE] text-[#1A3B2B] text-xs font-semibold mb-2">
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>Data Quality Assurance</span>
        </div>
        <h1 className="text-2xl font-bold text-[#1C1917] tracking-tight">
          Venue Data Quality &amp; Verification
        </h1>
        <p className="text-sm text-[#615B52] mt-1">
          Audit each hall&apos;s address, hourly rate, amenities, accessibility information, and photos. Public hall pages display when venue data was last verified.
        </p>
      </div>

      <VenueVerificationClient halls={halls} initialVerifications={initialVerifications} />
    </div>
  );
}
