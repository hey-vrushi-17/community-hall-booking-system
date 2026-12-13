import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured, rethrowNextControlFlowError } from '@/lib/supabase/config';
import { bookingAmendmentSchema } from '@/lib/validation/booking-schema';
import {
  createBookingAmendmentRequest,
  getAmendmentsForBooking,
} from '@/lib/services/amendment-store';
import { getBookingById } from '@/lib/services/booking-store';
import { getHallById } from '@/lib/services/hall-service';
import { EquipmentId, RoomLayoutId } from '@/lib/config/equipment-catalog';

export async function GET(request: NextRequest) {
  try {
    const bookingId = new URL(request.url).searchParams.get('bookingId')?.trim();
    if (!bookingId) {
      return NextResponse.json({ error: 'bookingId is required.' }, { status: 400 });
    }

    const booking = await getBookingById(bookingId);
    if (!booking) {
      return NextResponse.json({ error: 'Booking not found.' }, { status: 404 });
    }

    const [amendments, hall] = await Promise.all([
      getAmendmentsForBooking(bookingId),
      getHallById(booking.hallId),
    ]);

    return NextResponse.json(
      { amendments, hall },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    return NextResponse.json({ error: 'Failed to load booking amendments.' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const parsed = bookingAmendmentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message || 'Invalid booking amendment request.',
          issues: parsed.error.issues,
        },
        { status: 422 }
      );
    }

    let userId: string | null = null;
    if (isSupabaseConfigured()) {
      try {
        const supabase = await createClient();
        const { data: authData } = supabase
          ? await supabase.auth.getUser()
          : { data: { user: null } };
        userId = authData?.user?.id || null;
      } catch {
        // Public requester with matching email is supported
      }
    }

    const result = await createBookingAmendmentRequest({
      bookingId: parsed.data.bookingId,
      requesterEmail: parsed.data.requesterEmail,
      reason: parsed.data.reason,
      requestedDate: parsed.data.requestedDate,
      requestedStartTime: parsed.data.requestedStartTime,
      requestedEndTime: parsed.data.requestedEndTime,
      requestedAttendees: parsed.data.requestedAttendees,
      requestedRoomLayout: parsed.data.requestedRoomLayout as RoomLayoutId | undefined,
      requestedEquipment: parsed.data.requestedEquipment as Array<{
        id: EquipmentId;
        quantity: number;
      }>,
      requestedNotes: parsed.data.requestedNotes,
      userId,
    });

    if (!result.success || !result.amendment) {
      return NextResponse.json(
        { error: result.error || 'Unable to submit booking amendment.' },
        { status: result.statusCode || 400 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        amendment: result.amendment,
        message:
          'Amendment request submitted for staff review. Your original booking remains unchanged until approved.',
      },
      { status: 201 }
    );
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    return NextResponse.json({ error: 'Failed to submit booking amendment.' }, { status: 500 });
  }
}
