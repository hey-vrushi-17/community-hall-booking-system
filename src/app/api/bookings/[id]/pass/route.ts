import { NextRequest, NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/auth/admin-auth';
import { createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured, rethrowNextControlFlowError } from '@/lib/supabase/config';
import { getBookingById } from '@/lib/services/booking-store';
import { getHallById } from '@/lib/services/hall-service';
import {
  buildBookingPassData,
  generateBookingPassQrPngBuffer,
  generateBookingPassQrSvg,
  generatePrintableBookingPassHtml,
} from '@/lib/services/booking-pass-service';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const { searchParams } = new URL(request.url);
    const refParam = searchParams.get('ref')?.trim().toUpperCase() || '';
    const format = searchParams.get('format') || 'html';

    const booking = await getBookingById(id);
    if (!booking) {
      return NextResponse.json({ error: 'Booking not found.' }, { status: 404 });
    }

    let isAuthorized = false;
    const adminSession = await getAdminSession();
    if (adminSession.isAuthenticated) {
      isAuthorized = true;
    } else if (refParam && refParam === booking.referenceNumber.toUpperCase()) {
      isAuthorized = true;
    } else if (isSupabaseConfigured()) {
      const supabase = await createClient();
      const { data: authData } = supabase
        ? await supabase.auth.getUser()
        : { data: { user: null } };
      const user = authData?.user;
      if (
        user &&
        ((booking.userId && user.id === booking.userId) ||
          (user.email && user.email.toLowerCase() === booking.requesterEmail.toLowerCase()))
      ) {
        isAuthorized = true;
      }
    }

    if (!isAuthorized) {
      return NextResponse.json({ error: 'Forbidden.' }, { status: 403 });
    }

    if (booking.status !== 'APPROVED') {
      return NextResponse.json(
        { error: 'QR booking passes are only issued for approved reservations.' },
        { status: 409 }
      );
    }

    const hall = await getHallById(booking.hallId);
    const pass = buildBookingPassData(booking, hall);

    if (format === 'png') {
      const pngBuffer = await generateBookingPassQrPngBuffer(pass.qrPayloadJson);
      return new NextResponse(new Uint8Array(pngBuffer), {
        status: 200,
        headers: {
          'Content-Type': 'image/png',
          'Content-Disposition': `attachment; filename="Booking-Pass-${booking.referenceNumber}.png"`,
          'Cache-Control': 'no-store',
        },
      });
    }

    const qrSvg = await generateBookingPassQrSvg(pass.qrPayloadJson);

    if (format === 'svg') {
      return new NextResponse(qrSvg, {
        status: 200,
        headers: {
          'Content-Type': 'image/svg+xml; charset=utf-8',
          'Content-Disposition': `attachment; filename="Booking-Pass-${booking.referenceNumber}.svg"`,
          'Cache-Control': 'no-store',
        },
      });
    }

    if (format === 'json') {
      return NextResponse.json(
        { pass, qrSvg },
        { headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const pngDownloadUrl = `/api/bookings/${encodeURIComponent(
      booking.id
    )}/pass?ref=${encodeURIComponent(booking.referenceNumber)}&format=png`;
    const html = generatePrintableBookingPassHtml(pass, qrSvg, pngDownloadUrl);

    return new NextResponse(html, {
      status: 200,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
      },
    });
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    console.error('Booking pass error:', err);
    return NextResponse.json(
      { error: 'Failed to generate QR booking pass.' },
      { status: 500 }
    );
  }
}
