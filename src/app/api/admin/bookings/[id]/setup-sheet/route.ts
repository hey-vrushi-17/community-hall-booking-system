import { NextRequest, NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/auth/admin-auth';
import { getBookingById } from '@/lib/services/booking-store';
import { getHallById } from '@/lib/services/hall-service';
import { rethrowNextControlFlowError } from '@/lib/supabase/config';
import {
  buildEventSetupSheetData,
  generatePrintableSetupSheetHtml,
} from '@/lib/services/setup-sheet-service';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getAdminSession();
    if (!session.isAuthenticated) {
      return NextResponse.json(
        { error: 'Unauthorized: Staff or Administrator permissions required.' },
        { status: 403 }
      );
    }

    const { id } = await context.params;
    const booking = await getBookingById(id);
    if (!booking) {
      return NextResponse.json({ error: 'Booking not found.' }, { status: 404 });
    }

    if (booking.status !== 'APPROVED') {
      return NextResponse.json(
        { error: 'Setup sheets are only available for approved bookings.' },
        { status: 409 }
      );
    }

    const hall = await getHallById(booking.hallId);
    const setupSheet = buildEventSetupSheetData(booking, hall);

    const format = new URL(request.url).searchParams.get('format');
    if (format === 'json') {
      return NextResponse.json(
        { setupSheet },
        { headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const html = generatePrintableSetupSheetHtml(setupSheet);
    return new NextResponse(html, {
      status: 200,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
      },
    });
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    console.error('Generate setup sheet error:', err);
    return NextResponse.json(
      { error: 'Failed to generate printable setup sheet.' },
      { status: 500 }
    );
  }
}
