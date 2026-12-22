import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  checkSlotAvailability,
  getDaySchedule,
} from '@/lib/services/availability-service';
import { DatabaseSetupError, getAllHalls } from '@/lib/services/hall-service';
import { createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured, rethrowNextControlFlowError } from '@/lib/supabase/config';
import {
  formatDateInAppTz,
  formatTimeInAppTz,
  getAppTodayDateString,
  zonedLocalToUtcDate,
} from '@/lib/utils/timezone';
import { APP_TIMEZONE_LABEL } from '@/lib/config/site-config';
import { BookingStatus, Hall } from '@/types';

const searchHallsPayloadSchema = z.object({
  action: z.literal('search_halls'),
  search: z.string().trim().max(120).optional(),
  minCapacity: z.coerce.number().int().min(1).max(10000).optional(),
  amenities: z.array(z.string().trim().max(80)).max(5).optional(),
});

const checkAvailabilityPayloadSchema = z.object({
  action: z.literal('check_availability'),
  hallId: z.string().trim().max(120).optional(),
  hallQuery: z.string().trim().max(120).optional(),
  date: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format')
    .optional(),
  startTime: z
    .string()
    .trim()
    .regex(/^([01]\d|2[0-3]):([0-5]\d)$/, 'Start time must be HH:MM')
    .optional(),
  endTime: z
    .string()
    .trim()
    .regex(/^([01]\d|2[0-3]):([0-5]\d)$/, 'End time must be HH:MM')
    .optional(),
});

const myBookingsPayloadSchema = z.object({
  action: z.literal('my_bookings'),
});

const assistantRequestSchema = z.discriminatedUnion('action', [
  searchHallsPayloadSchema,
  checkAvailabilityPayloadSchema,
  myBookingsPayloadSchema,
]);

function toPublicHallSummary(hall: Hall) {
  return {
    id: hall.id,
    slug: hall.slug,
    name: hall.name,
    capacity: hall.capacity,
    location: hall.location,
    neighborhood: hall.neighborhood,
    hourlyRate: hall.hourlyRate,
    amenities: hall.amenities.slice(0, 4),
    operatingHours: hall.operatingHours,
    detailsHref: `/halls/${hall.slug}`,
  };
}

function findMatchingHalls(halls: Hall[], query: string): Hall[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const exact = halls.filter(
    (h) =>
      h.id.toLowerCase() === q ||
      h.slug.toLowerCase() === q ||
      h.name.toLowerCase() === q
  );
  if (exact.length > 0) return exact;

  return halls.filter(
    (h) =>
      h.name.toLowerCase().includes(q) ||
      h.location.toLowerCase().includes(q) ||
      h.neighborhood.toLowerCase().includes(q)
  );
}

export async function POST(request: NextRequest) {
  try {
    const rawBody = await request.json();
    const parsed = assistantRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid assistant request.', issues: parsed.error.issues },
        { status: 400 }
      );
    }

    const payload = parsed.data;

    // 1. Hall search (active halls from Supabase with capacity, location, amenities)
    if (payload.action === 'search_halls') {
      const halls = await getAllHalls({
        search: payload.search,
        minCapacity: payload.minCapacity,
        amenities: payload.amenities,
      });

      return NextResponse.json({
        action: 'search_halls',
        totalMatches: halls.length,
        halls: halls.slice(0, 6).map(toPublicHallSummary),
      });
    }

    // 2. Real availability lookup (never invents availability)
    if (payload.action === 'check_availability') {
      const activeHalls = await getAllHalls();
      let selectedHall: Hall | undefined;

      if (payload.hallId) {
        selectedHall = activeHalls.find((h) => h.id === payload.hallId);
      } else if (payload.hallQuery) {
        const matches = findMatchingHalls(activeHalls, payload.hallQuery);
        if (matches.length === 1) {
          selectedHall = matches[0];
        } else if (matches.length > 1) {
          return NextResponse.json({
            action: 'check_availability',
            status: 'MULTIPLE_HALLS_MATCHED',
            halls: matches.slice(0, 5).map(toPublicHallSummary),
          });
        }
      }

      if (!selectedHall) {
        return NextResponse.json({
          action: 'check_availability',
          status: 'NEEDS_HALL',
          halls: activeHalls.slice(0, 5).map(toPublicHallSummary),
        });
      }

      if (!payload.date) {
        return NextResponse.json({
          action: 'check_availability',
          status: 'NEEDS_DATE',
          hall: toPublicHallSummary(selectedHall),
        });
      }

      if (payload.date < getAppTodayDateString()) {
        return NextResponse.json({
          action: 'check_availability',
          status: 'PAST_DATE',
          hall: toPublicHallSummary(selectedHall),
          date: payload.date,
        });
      }

      const slots = await getDaySchedule(selectedHall.id, payload.date);
      const bookedSlots = slots
        .filter((s) => s.conflictReason === 'APPROVED_BOOKING')
        .map((s) => `${s.startTime}–${s.endTime}`);
      const maintenanceSlots = slots
        .filter((s) => s.conflictReason === 'MAINTENANCE_WINDOW')
        .map((s) => `${s.startTime}–${s.endTime}`);

      if (payload.startTime && payload.endTime) {
        if (payload.endTime <= payload.startTime) {
          return NextResponse.json({
            action: 'check_availability',
            status: 'INVALID_TIME_RANGE',
            hall: toPublicHallSummary(selectedHall),
            date: payload.date,
          });
        }

        const startUtc = zonedLocalToUtcDate(payload.date, payload.startTime);
        const endUtc = zonedLocalToUtcDate(payload.date, payload.endTime);
        const slotResult = await checkSlotAvailability(selectedHall.id, startUtc, endUtc);

        return NextResponse.json({
          action: 'check_availability',
          status: 'SLOT_CHECKED',
          hall: toPublicHallSummary(selectedHall),
          date: payload.date,
          startTime: payload.startTime,
          endTime: payload.endTime,
          timezone: APP_TIMEZONE_LABEL,
          isAvailable: slotResult.isAvailable,
          message: slotResult.message,
          conflictingBookingsCount: slotResult.conflictingBookings.length,
          conflictingMaintenanceCount: slotResult.conflictingMaintenance.length,
        });
      }

      return NextResponse.json({
        action: 'check_availability',
        status: 'DAY_SUMMARY_NEEDS_TIME',
        hall: toPublicHallSummary(selectedHall),
        date: payload.date,
        timezone: APP_TIMEZONE_LABEL,
        bookedSlots,
        maintenanceSlots,
        availableSlotCount: slots.filter((s) => s.isAvailable).length,
        totalSlotCount: slots.length,
      });
    }

    // 3. Signed-in user's bookings (enforces server-side auth + Supabase RLS)
    if (!isSupabaseConfigured()) {
      return NextResponse.json(
        {
          action: 'my_bookings',
          requiresAuth: true,
          error: 'Supabase authentication is not configured in this environment.',
        },
        { status: 401 }
      );
    }

    const supabase = await createClient();
    if (!supabase) {
      return NextResponse.json(
        { action: 'my_bookings', requiresAuth: true, error: 'Authentication unavailable.' },
        { status: 401 }
      );
    }

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user?.id) {
      return NextResponse.json(
        {
          action: 'my_bookings',
          requiresAuth: true,
          error: 'Please sign in to view your booking requests.',
        },
        { status: 401 }
      );
    }

    // Query with user-scoped RLS client and explicit user_id filter; select only non-sensitive fields
    const { data: rows, error: dbError } = await supabase
      .from('bookings')
      .select('id, reference_number, hall_id, start_time, end_time, status, event_name, halls(name)')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(8);

    if (dbError) {
      throw new DatabaseSetupError(
        `Unable to load your bookings (${dbError.code || 'DB_ERROR'}).`,
        dbError.code || 'DB_ERROR'
      );
    }

    const bookings = (rows || []).map((row) => {
      const hallRel = row.halls as { name?: string } | { name?: string }[] | null;
      const hallName = Array.isArray(hallRel)
        ? hallRel[0]?.name || 'Community Hall'
        : hallRel?.name || 'Community Hall';
      return {
        id: String(row.id),
        referenceNumber: String(row.reference_number),
        hallName,
        eventName: String(row.event_name),
        date: formatDateInAppTz(String(row.start_time)),
        timeRange: `${formatTimeInAppTz(String(row.start_time))} – ${formatTimeInAppTz(
          String(row.end_time)
        )} (${APP_TIMEZONE_LABEL})`,
        status: String(row.status) as BookingStatus,
      };
    });

    return NextResponse.json({
      action: 'my_bookings',
      bookings,
    });
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    if (err instanceof DatabaseSetupError) {
      return NextResponse.json(
        { error: 'The hall database is temporarily unavailable. Please try again shortly.' },
        { status: 503 }
      );
    }
    return NextResponse.json(
      { error: 'Unable to process your assistant request right now.' },
      { status: 500 }
    );
  }
}
