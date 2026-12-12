import { NextRequest, NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/auth/admin-auth';
import { rethrowNextControlFlowError } from '@/lib/supabase/config';
import { BookingStatus } from '@/types';
import { exportBookingsDataset, exportHallsDataset } from '@/lib/services/backup-service';

export async function GET(request: NextRequest) {
  try {
    const session = await getAdminSession();
    if (!session.isAuthenticated || !session.user) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 403 });
    }

    const searchParams = new URL(request.url).searchParams;
    const dataset = searchParams.get('dataset') || 'bookings';
    const format = searchParams.get('format') === 'json' ? 'json' : 'csv';
    const includePii = searchParams.get('includePii') === 'true';
    const status = (searchParams.get('status') || 'ALL') as BookingStatus | 'ALL';

    if (dataset === 'halls') {
      const result = await exportHallsDataset({
        format,
        actorEmail: session.user.email,
      });
      return new NextResponse(result.content, {
        status: 200,
        headers: {
          'Content-Type': result.contentType,
          'Content-Disposition': `attachment; filename="${result.filename}"`,
          'Cache-Control': 'no-store',
        },
      });
    }

    if (dataset === 'bookings') {
      const result = await exportBookingsDataset({
        format,
        status,
        includePii,
        actorEmail: session.user.email,
      });
      return new NextResponse(result.content, {
        status: 200,
        headers: {
          'Content-Type': result.contentType,
          'Content-Disposition': `attachment; filename="${result.filename}"`,
          'Cache-Control': 'no-store',
        },
      });
    }

    return NextResponse.json({ error: 'Unsupported export dataset.' }, { status: 400 });
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    console.error('Admin export error:', err);
    return NextResponse.json({ error: 'Failed to generate export.' }, { status: 500 });
  }
}
