import { NextRequest, NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/auth/admin-auth';
import { getAllBookings } from '@/lib/services/booking-store';
import { getAllHallsAdmin } from '@/lib/services/hall-service';
import { getPaymentsMapForBookings } from '@/lib/services/payment-store';

function csvEscape(value: string | number | null | undefined): string {
  let str = String(value ?? '');
  if (/^[=+\-@]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

export async function GET(request: NextRequest) {
  const session = await getAdminSession();
  if (!session.isAuthenticated || !session.user) {
    return NextResponse.json(
      { error: 'Unauthorized: Administrator permissions required.' },
      { status: 403 }
    );
  }

  const format = new URL(request.url).searchParams.get('format');
  const [bookings, halls] = await Promise.all([getAllBookings(), getAllHallsAdmin(true)]);
  const hallsById = new Map(halls.map((h) => [h.id, h]));
  const paymentsMap = await getPaymentsMapForBookings(bookings, hallsById);

  const summary = {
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

  const hallUsageMap = new Map<
    string,
    {
      hallId: string;
      hallName: string;
      district: string;
      hourlyRate: number;
      totalBookings: number;
      approvedBookings: number;
      cancelledBookings: number;
      declinedBookings: number;
      approvedHours: number;
      expectedRevenue: number;
      collectedRevenue: number;
      refundedAmount: number;
    }
  >();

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

  if (format === 'csv') {
    const headers = [
      'Hall ID',
      'Hall Name',
      'District',
      'Hourly Rate (INR)',
      'Total Bookings',
      'Approved Bookings',
      'Cancelled Bookings',
      'Declined Bookings',
      'Approved Hours',
      'Expected Revenue (INR)',
      'Collected Revenue (INR)',
      'Refunded Amount (INR)',
    ];
    const lines = [
      headers.map(csvEscape).join(','),
      ...hallUsage.map((h) =>
        [
          h.hallId,
          h.hallName,
          h.district,
          h.hourlyRate,
          h.totalBookings,
          h.approvedBookings,
          h.cancelledBookings,
          h.declinedBookings,
          h.approvedHours,
          h.expectedRevenue,
          h.collectedRevenue,
          h.refundedAmount,
        ]
          .map(csvEscape)
          .join(',')
      ),
    ];

    return new NextResponse(lines.join('\r\n'), {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="civicspaces-staff-report-${new Date().toISOString().slice(0, 10)}.csv"`,
        'Cache-Control': 'no-store',
      },
    });
  }

  return NextResponse.json(
    { summary, hallUsage },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}
