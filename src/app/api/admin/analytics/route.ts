import { NextRequest, NextResponse } from 'next/server';
import { requireAdminOnly } from '@/lib/auth/admin-auth';
import { BookingStatus } from '@/types';
import { bookingStore } from '@/lib/services/booking-store';
import {
  generateAuthorizedBookingsCsv,
  getAdminAnalyticsReport,
} from '@/lib/services/admin-analytics-service';
import { rethrowNextControlFlowError } from '@/lib/supabase/config';

export async function GET(request: NextRequest) {
  try {
    const session = await requireAdminOnly();
    if (!session.isAuthenticated || !session.user) {
      return NextResponse.json(
        { error: 'Unauthorized: Administrator permissions required.' },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);
    const startDate = searchParams.get('startDate') || undefined;
    const endDate = searchParams.get('endDate') || undefined;
    const hallId = searchParams.get('hallId') || undefined;
    const status = (searchParams.get('status') as BookingStatus | 'ALL' | null) || undefined;
    const format = searchParams.get('format') || 'json';

    if (format === 'csv') {
      const csv = await generateAuthorizedBookingsCsv({ startDate, endDate, hallId, status });
      await bookingStore
        .recordAuditEvent({
          actorId: session.user.id || null,
          actorEmail: session.user.email,
          action: 'ADMIN_EXPORT_BOOKINGS_CSV',
          entityType: 'Booking',
          entityId: hallId || 'ALL',
          summary: `Exported filtered booking records CSV (${csv.filename})`,
        })
        .catch(() => undefined);

      return new NextResponse(csv.content, {
        status: 200,
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="${csv.filename}"`,
          'Cache-Control': 'no-store',
        },
      });
    }

    const report = await getAdminAnalyticsReport({ startDate, endDate, hallId, status });
    return NextResponse.json(report, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    console.error('Admin analytics error:', err);
    return NextResponse.json(
      { error: 'Failed to load booking analytics.' },
      { status: 500 }
    );
  }
}
