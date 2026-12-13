import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getBookingById } from '@/lib/services/booking-store';
import { getHallById } from '@/lib/services/hall-service';
import { calculateAmendmentPricing } from '@/lib/services/amendment-store';
import { checkSlotAvailability } from '@/lib/services/availability-service';
import { zonedLocalToUtcDate } from '@/lib/utils/timezone';
import { EquipmentId, RoomLayoutId } from '@/lib/config/equipment-catalog';
import { rethrowNextControlFlowError } from '@/lib/supabase/config';

const previewSchema = z.object({
  bookingId: z.string().min(1),
  requestedDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  requestedStartTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/),
  requestedEndTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/),
  requestedRoomLayout: z
    .enum(['THEATER', 'CLASSROOM', 'BANQUET', 'U_SHAPE', 'OPEN_FLOOR'])
    .optional(),
  requestedEquipment: z
    .array(
      z.object({
        id: z.enum(['tables', 'chairs', 'microphones', 'projector', 'podium']),
        quantity: z.coerce.number().int().min(0).max(2000),
      })
    )
    .optional()
    .default([]),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const parsed = previewSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid amendment preview parameters.' },
        { status: 422 }
      );
    }

    const booking = await getBookingById(parsed.data.bookingId);
    if (!booking) {
      return NextResponse.json({ error: 'Booking not found.' }, { status: 404 });
    }
    const hall = await getHallById(booking.hallId);
    if (!hall) {
      return NextResponse.json({ error: 'Facility not found.' }, { status: 404 });
    }

    if (parsed.data.requestedEndTime <= parsed.data.requestedStartTime) {
      return NextResponse.json({ error: 'End time must be after start time.' }, { status: 422 });
    }

    const pricing = calculateAmendmentPricing({
      booking,
      hall,
      requestedStartTime: parsed.data.requestedStartTime,
      requestedEndTime: parsed.data.requestedEndTime,
      requestedRoomLayout: parsed.data.requestedRoomLayout as RoomLayoutId | undefined,
      requestedEquipment: parsed.data.requestedEquipment as Array<{
        id: EquipmentId;
        quantity: number;
      }>,
    });

    if (!pricing.valid) {
      return NextResponse.json(
        { error: pricing.error || 'Invalid equipment or layout selection.' },
        { status: 422 }
      );
    }

    const startUtc = zonedLocalToUtcDate(
      parsed.data.requestedDate,
      parsed.data.requestedStartTime
    );
    const endUtc = zonedLocalToUtcDate(parsed.data.requestedDate, parsed.data.requestedEndTime);
    const availability = await checkSlotAvailability(hall.id, startUtc, endUtc);
    const otherConflicts = availability.conflictingBookings.filter((b) => b.id !== booking.id);
    const slotAvailable =
      otherConflicts.length === 0 && availability.conflictingMaintenance.length === 0;

    return NextResponse.json(
      {
        success: true,
        pricing,
        slotAvailable,
        slotConflictMessage: slotAvailable
          ? undefined
          : otherConflicts.length > 0
          ? `Overlaps with approved booking ${otherConflicts[0].referenceNumber} (${otherConflicts[0].eventName})`
          : `Overlaps with maintenance window: ${availability.conflictingMaintenance[0].title}`,
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    return NextResponse.json({ error: 'Failed to preview amendment pricing.' }, { status: 500 });
  }
}
