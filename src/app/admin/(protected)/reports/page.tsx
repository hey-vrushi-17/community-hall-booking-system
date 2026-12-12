import { Metadata } from 'next';
import { getAllBookings } from '@/lib/services/booking-store';
import { getAllHallsAdmin } from '@/lib/services/hall-service';
import { getPaymentsMapForBookings } from '@/lib/services/payment-store';
import { AdminReportsClient, HallUsageRow, ReportsSummary } from '@/components/admin/admin-reports-client';

export const metadata: Metadata = {
  title: 'Staff Reports & Analytics | CivicSpaces Administration',
  description: 'Bookings, revenue, cancellations, and hall usage reports with CSV export.',
};

export const instant = false;

export default async function AdminReportsPage() {
  const [bookings, halls] = await Promise.all([getAllBookings(), getAllHallsAdmin(true)]);
  const hallsById = new Map(halls.map((h) => [h.id, h]));
  const paymentsMap = await getPaymentsMapForBookings(bookings, hallsById);

  const summary: ReportsSummary = {
    totalBookings: bookings.length,
    approvedCount: bookings.filter((b) => b.status === 'APPROVED').length,
    pendingCount: bookings.filter((b) => b.status === 'PENDING').length,
    rejectedCount: bookings.filter((b) => b.status === 'REJECTED').length,
    cancelledCount: bookings.filter((b) => b.status === 'CANCELLED').length,
    cancellationRatePct:
      bookings.length > 0
        ? Math.round((bookings.filter((b) => b.status === 'CANCELLED').length / bookings.length) * 1000) / 10
        : 0,
    expectedRevenueApproved: 0,
    collectedRevenue: 0,
    refundedTotal: 0,
    outstandingBalance: 0,
  };

  const hallUsageMap = new Map<string, HallUsageRow>();
  for (const h of halls) {
    hallUsageMap.set(h.id, {
      hallId: h.id,
      hallName: h.name,
      district: h.neighborhood,
      hourlyRate: h.hourlyRate,
      totalBookings: 0,
      approvedBookings: 0,
      cancelledBookings: 0,
      declinedBookings: 0,
      approvedHours: 0,
      expectedRevenue: 0,
      collectedRevenue: 0,
      refundedAmount: 0,
    });
  }

  for (const b of bookings) {
    const p = paymentsMap[b.id];
    const hours = Math.max(
      0,
      Math.round(((new Date(b.endTime).getTime() - new Date(b.startTime).getTime()) / (1000 * 60 * 60)) * 100) / 100
    );

    if (b.status === 'APPROVED' && p) {
      summary.expectedRevenueApproved += p.totalAmount;
      summary.collectedRevenue += p.amountPaid;
      summary.refundedTotal += p.refundedAmount;
      summary.outstandingBalance += p.balanceDue;
    }

    const row = hallUsageMap.get(b.hallId);
    if (row) {
      row.totalBookings += 1;
      if (b.status === 'APPROVED') {
        row.approvedBookings += 1;
        row.approvedHours = Math.round((row.approvedHours + hours) * 100) / 100;
        if (p) {
          row.expectedRevenue += p.totalAmount;
          row.collectedRevenue += p.amountPaid;
          row.refundedAmount += p.refundedAmount;
        }
      } else if (b.status === 'CANCELLED') {
        row.cancelledBookings += 1;
      } else if (b.status === 'REJECTED') {
        row.declinedBookings += 1;
      }
    }
  }

  const hallUsage = Array.from(hallUsageMap.values()).sort(
    (a, b) => b.totalBookings - a.totalBookings || b.expectedRevenue - a.expectedRevenue
  );

  return (
    <div className="space-y-6">
      <div className="border-b border-[#E5DFD5] pb-4">
        <h1 className="text-2xl sm:text-3xl font-bold text-[#1C1917] tracking-tight">
          Staff Reports &amp; CSV Export
        </h1>
        <p className="text-xs sm:text-sm text-[#4D4841] mt-1">
          Analyze bookings, revenue, cancellations, and hall utilization across all facilities.
        </p>
      </div>

      <AdminReportsClient summary={summary} hallUsage={hallUsage} />
    </div>
  );
}
