import { NextRequest, NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/auth/admin-auth';
import { createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured, rethrowNextControlFlowError } from '@/lib/supabase/config';
import { getBookingById } from '@/lib/services/booking-store';
import { getHallById } from '@/lib/services/hall-service';
import {
  buildGoogleCalendarUrl,
  buildOutlookCalendarUrl,
  generateIcsContent,
} from '@/lib/utils/calendar-export';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const { searchParams } = new URL(request.url);
    const refParam = searchParams.get('ref')?.trim().toUpperCase() || '';
    const format = searchParams.get('format') || 'ics';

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
        { error: 'Calendar export is only available for approved bookings.' },
        { status: 409 }
      );
    }

    const hall = await getHallById(booking.hallId);
    const hallAddress = hall?.address || '';

    if (format === 'json') {
      return NextResponse.json(
        {
          hallAddress,
          googleUrl: buildGoogleCalendarUrl(booking, hallAddress),
          outlookUrl: buildOutlookCalendarUrl(booking, hallAddress),
          icsUrl: `/api/bookings/${encodeURIComponent(booking.id)}/calendar?ref=${encodeURIComponent(
            booking.referenceNumber
          )}`,
        },
        { headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const icsContent = generateIcsContent(booking, hallAddress);
    return new NextResponse(icsContent, {
      status: 200,
      headers: {
        'Content-Type': 'text/calendar; charset=utf-8',
        'Content-Disposition': `attachment; filename="CivicSpaces-${booking.referenceNumber}.ics"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    console.error('Calendar export error:', err);
    return NextResponse.json(
      { error: 'Failed to generate calendar export.' },
      { status: 500 }
    );
  }
}
