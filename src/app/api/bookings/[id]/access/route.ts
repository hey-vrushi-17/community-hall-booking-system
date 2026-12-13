import { NextRequest, NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/auth/admin-auth';
import { createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured, rethrowNextControlFlowError } from '@/lib/supabase/config';
import { getBookingById } from '@/lib/services/booking-store';
import { getHallById } from '@/lib/services/hall-service';
import {
  getVenueAccessForAuthorizedBooking,
  VenueAccessViewer,
} from '@/lib/services/venue-access-service';

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const booking = await getBookingById(id);
    if (!booking) {
      return NextResponse.json(
        { error: 'Booking not found.' },
        { status: 404, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const viewer: VenueAccessViewer = {
      isAdmin: false,
      userId: null,
      userEmail: null,
    };

    const adminSession = await getAdminSession();
    if (adminSession.isAuthenticated) {
      viewer.isAdmin = true;
      viewer.userId = adminSession.user?.id || null;
      viewer.userEmail = adminSession.user?.email || null;
    } else if (isSupabaseConfigured()) {
      const supabase = await createClient();
      const { data: authData } = supabase
        ? await supabase.auth.getUser()
        : { data: { user: null } };
      if (authData?.user) {
        viewer.userId = authData.user.id;
        viewer.userEmail = authData.user.email || null;
      }
    }

    const hall = await getHallById(booking.hallId);
    const result = await getVenueAccessForAuthorizedBooking(booking, hall, viewer);

    if (!result.authorized) {
      return NextResponse.json(
        { error: result.reason },
        { status: result.status, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    return NextResponse.json(
      { access: result.payload },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    console.error('Fetch venue access instructions error:', err);
    return NextResponse.json(
      { error: 'Failed to retrieve venue access instructions.' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
