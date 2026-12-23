import { NextRequest, NextResponse } from 'next/server';
import {
  checkSlotAvailability,
  getDaySchedule,
  getHallsAvailabilityForDate,
  getMonthAvailabilitySummary,
  getWeekAvailabilitySummary,
} from '@/lib/services/availability-service';
import { TimeSlot } from '@/types';
import { DatabaseSetupError } from '@/lib/services/hall-service';
import { availabilityQuerySchema } from '@/lib/validation/booking-schema';
import { isSupabaseConfigured, rethrowNextControlFlowError } from '@/lib/supabase/config';
import { zonedLocalToUtcDate } from '@/lib/utils/timezone';
import { APP_TIMEZONE_LABEL } from '@/lib/config/site-config';

function sanitizeSlotForPublicCalendar(slot: TimeSlot): TimeSlot {
  if (slot.conflictReason === 'APPROVED_BOOKING') {
    return {
      startTime: slot.startTime,
      endTime: slot.endTime,
      isAvailable: false,
      conflictReason: 'APPROVED_BOOKING',
      conflictDetails: 'Reserved (Approved Booking)',
      bookingStatus: 'APPROVED',
    };
  }
  if (slot.conflictReason === 'BUFFER_PERIOD') {
    return {
      startTime: slot.startTime,
      endTime: slot.endTime,
      isAvailable: false,
      conflictReason: 'BUFFER_PERIOD',
      conflictDetails: slot.conflictDetails || 'Setup / Cleaning Buffer',
    };
  }
  if (slot.conflictReason === 'MAINTENANCE_WINDOW') {
    return {
      startTime: slot.startTime,
      endTime: slot.endTime,
      isAvailable: false,
      conflictReason: 'MAINTENANCE_WINDOW',
      conflictDetails: 'Scheduled Facility Maintenance',
    };
  }
  return {
    startTime: slot.startTime,
    endTime: slot.endTime,
    isAvailable: slot.isAvailable,
  };
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const hallId = searchParams.get('hallId');
    const date = searchParams.get('date');
    const month = searchParams.get('month');
    const weekStart = searchParams.get('weekStart');
    const startTime = searchParams.get('startTime') || undefined;
    const endTime = searchParams.get('endTime') || undefined;

    // Weekly live calendar summary for a hall (YYYY-MM-DD)
    if (hallId && weekStart && /^\d{4}-\d{2}-\d{2}$/.test(weekStart)) {
      const rawDays = await getWeekAvailabilitySummary(hallId, weekStart);
      const days = Object.fromEntries(
        Object.entries(rawDays).map(([dayKey, dayVal]) => [
          dayKey,
          {
            ...dayVal,
            slots: dayVal.slots.map(sanitizeSlotForPublicCalendar),
          },
        ])
      );
      return NextResponse.json(
        {
          hallId,
          weekStart,
          timezone: APP_TIMEZONE_LABEL,
          days,
          dataSource: isSupabaseConfigured() ? 'LIVE_DATABASE' : 'ISOLATED_SAMPLE_STORE',
        },
        { headers: { 'Cache-Control': 'no-store' } }
      );
    }

    // Monthly live calendar summary for a hall (YYYY-MM)
    if (hallId && month && /^\d{4}-\d{2}$/.test(month)) {
      const days = await getMonthAvailabilitySummary(hallId, month);
      return NextResponse.json(
        {
          hallId,
          month,
          timezone: APP_TIMEZONE_LABEL,
          days,
          dataSource: isSupabaseConfigured() ? 'LIVE_DATABASE' : 'ISOLATED_SAMPLE_STORE',
        },
        { headers: { 'Cache-Control': 'no-store' } }
      );
    }

    // Directory-level date availability query (all active halls for a given date)
    if (!hallId && date && /^\d{4}-\d{2}-\d{2}$/.test(date)) {
      const summary = await getHallsAvailabilityForDate(date);
      return NextResponse.json({
        date,
        timezone: APP_TIMEZONE_LABEL,
        hallsAvailability: summary,
      });
    }

    const validation = availabilityQuerySchema.safeParse({
      hallId,
      date,
      startTime,
      endTime,
    });

    if (!validation.success) {
      return NextResponse.json(
        { error: 'Invalid query parameters', details: validation.error.flatten() },
        { status: 400 }
      );
    }

    const { hallId: validHallId, date: validDate, startTime: validStart, endTime: validEnd } =
      validation.data;

    const schedule = (await getDaySchedule(validHallId, validDate)).map(
      sanitizeSlotForPublicCalendar
    );

    let slotCheck = null;
    if (validStart && validEnd) {
      const startDateTime = zonedLocalToUtcDate(validDate, validStart);
      const endDateTime = zonedLocalToUtcDate(validDate, validEnd);
      const rawCheck = await checkSlotAvailability(validHallId, startDateTime, endDateTime);
      slotCheck = {
        isAvailable: rawCheck.isAvailable,
        message: rawCheck.isAvailable
          ? 'Requested time slot is available.'
          : 'This time slot conflicts with an existing approved booking or scheduled maintenance window.',
      };
    }

    const isLive = isSupabaseConfigured();

    return NextResponse.json({
      hallId: validHallId,
      date: validDate,
      timezone: APP_TIMEZONE_LABEL,
      schedule,
      slotCheck,
      dataSource: isLive ? 'LIVE_DATABASE' : 'ISOLATED_SAMPLE_STORE',
      notice: isLive
        ? `Live Supabase schedule (${APP_TIMEZONE_LABEL}): Approved bookings and active maintenance windows block availability. Submitted requests remain pending and do not block dates.`
        : `Development sample schedule (${APP_TIMEZONE_LABEL}): Approved bookings and active maintenance windows block availability. Submitted requests remain pending and do not block dates.`,
    });
  } catch (error: unknown) {
    rethrowNextControlFlowError(error);
    if (error instanceof DatabaseSetupError) {
      return NextResponse.json(
        {
          error: 'Real availability data is currently unavailable.',
          details: error.message,
          code: error.code,
        },
        { status: 503 }
      );
    }
    console.error('Availability check error:', error);
    return NextResponse.json(
      { error: 'An error occurred while evaluating facility availability' },
      { status: 500 }
    );
  }
}
