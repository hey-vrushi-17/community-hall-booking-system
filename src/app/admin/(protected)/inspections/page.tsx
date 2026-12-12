import { Metadata } from 'next';
import { getAllBookings } from '@/lib/services/booking-store';
import {
  getAllDamageReports,
  getDamageReportAuditHistory,
} from '@/lib/services/damage-report-store';
import { DamageReportsClient } from '@/components/admin/damage-reports-client';

export const metadata: Metadata = {
  title: 'Hall Inspections & Damage Reports | CivicSpaces Administration',
  description: 'Post-booking facility inspection and damage assessment registry.',
};

export const instant = false;

export default async function AdminInspectionsPage() {
  const [reports, approvedBookings, auditHistory] = await Promise.all([
    getAllDamageReports(),
    getAllBookings('APPROVED'),
    getDamageReportAuditHistory(),
  ]);

  const nowMs = Date.now();
  const endedBookings = approvedBookings.filter((b) => new Date(b.endTime).getTime() <= nowMs);

  return (
    <div className="space-y-6">
      <div className="border-b border-[#E5DFD5] pb-4">
        <h1 className="text-2xl sm:text-3xl font-bold text-[#1C1917] tracking-tight">
          Post-Booking Hall Inspections &amp; Damage Reports
        </h1>
        <p className="text-xs sm:text-sm text-[#615B52] mt-1">
          Inspect halls after approved bookings end, document any damage or repair costs, and upload
          supporting photos or documents.
        </p>
      </div>

      <DamageReportsClient
        initialReports={reports}
        approvedBookings={approvedBookings}
        endedBookings={endedBookings}
        initialAuditHistory={auditHistory}
      />
    </div>
  );
}
