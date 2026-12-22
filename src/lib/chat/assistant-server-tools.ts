import {
  checkSlotAvailability,
  getDaySchedule,
} from '@/lib/services/availability-service';
import { DatabaseSetupError, getAllHalls } from '@/lib/services/hall-service';
import { recommendHalls } from '@/lib/services/hall-recommendation-service';
import { createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import {
  formatDateInAppTz,
  formatTimeInAppTz,
  getAppTodayDateString,
  zonedLocalToUtcDate,
} from '@/lib/utils/timezone';
import { APP_TIMEZONE_LABEL } from '@/lib/config/site-config';
import { BookingStatus, Hall } from '@/types';
import type {
  AssistantBookingCard,
  AssistantHallCard,
} from '@/components/chat/hall-assistant-types';

export function toPublicHallSummary(hall: Hall): AssistantHallCard {
  return {
    id: hall.id,
    slug: hall.slug,
    name: hall.name,
    capacity: hall.capacity,
    location: hall.location,
    neighborhood: hall.neighborhood,
    amenities: hall.amenities.slice(0, 4),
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

export async function executeSearchHallsTool(params: {
  search?: string;
  minCapacity?: number;
  amenities?: string[];
}): Promise<{
  totalMatches: number;
  halls: AssistantHallCard[];
}> {
  const halls = await getAllHalls({
    search: params.search,
    minCapacity: params.minCapacity,
    amenities: params.amenities,
  });

  return {
    totalMatches: halls.length,
    halls: halls.slice(0, 6).map(toPublicHallSummary),
  };
}

export async function executeRecommendHallsTool(params: {
  expectedAttendance?: number;
  date?: string;
  startTime?: string;
  endTime?: string;
  requiredAmenities?: string[];
  preferredLocation?: string;
  budgetInr?: number;
}): Promise<{
  halls: AssistantHallCard[];
  missingPrompt: string | null;
  totalMatching: number;
}> {
  const result = await recommendHalls({
    ...params,
    limit: 4,
  });

  const halls: AssistantHallCard[] = result.recommendations.map((rec) => ({
    id: rec.hall.id,
    slug: rec.hall.slug,
    name: rec.hall.name,
    capacity: rec.hall.capacity,
    location: rec.hall.location,
    neighborhood: rec.hall.neighborhood,
    amenities: rec.hall.amenities,
    detailsHref: rec.viewHallHref,
    date: params.date,
    startTime: params.startTime,
    endTime: params.endTime,
    recommendationScore: rec.score,
    recommendationReasons: rec.reasons.slice(0, 3),
    availabilityLabel: rec.availabilityLabel,
    estimatedTotalInr: rec.estimatedCost?.totalAmount ?? null,
  }));

  return {
    halls,
    missingPrompt: result.missingPrompt,
    totalMatching: result.totalMatching,
  };
}

export async function executeCheckAvailabilityTool(params: {
  hallId?: string;
  hallQuery?: string;
  date?: string;
  startTime?: string;
  endTime?: string;
}): Promise<{
  status:
    | 'NEEDS_HALL'
    | 'MULTIPLE_HALLS_MATCHED'
    | 'NEEDS_DATE'
    | 'PAST_DATE'
    | 'INVALID_TIME_RANGE'
    | 'DAY_SUMMARY_NEEDS_TIME'
    | 'SLOT_CHECKED';
  hall?: AssistantHallCard;
  halls?: AssistantHallCard[];
  date?: string;
  startTime?: string;
  endTime?: string;
  timezone?: string;
  isAvailable?: boolean;
  message?: string;
  bookedSlots?: string[];
  maintenanceSlots?: string[];
  availableSlotCount?: number;
  totalSlotCount?: number;
  conflictingBookingsCount?: number;
  conflictingMaintenanceCount?: number;
}> {
  const activeHalls = await getAllHalls();
  let selectedHall: Hall | undefined;

  if (params.hallId) {
    selectedHall = activeHalls.find((h) => h.id === params.hallId);
  } else if (params.hallQuery) {
    const matches = findMatchingHalls(activeHalls, params.hallQuery);
    if (matches.length === 1) {
      selectedHall = matches[0];
    } else if (matches.length > 1) {
      return {
        status: 'MULTIPLE_HALLS_MATCHED',
        halls: matches.slice(0, 5).map(toPublicHallSummary),
      };
    }
  }

  if (!selectedHall) {
    return {
      status: 'NEEDS_HALL',
      halls: activeHalls.slice(0, 5).map(toPublicHallSummary),
    };
  }

  if (!params.date) {
    return {
      status: 'NEEDS_DATE',
      hall: toPublicHallSummary(selectedHall),
    };
  }

  if (params.date < getAppTodayDateString()) {
    return {
      status: 'PAST_DATE',
      hall: toPublicHallSummary(selectedHall),
      date: params.date,
    };
  }

  const slots = await getDaySchedule(selectedHall.id, params.date);
  const bookedSlots = slots
    .filter((s) => s.conflictReason === 'APPROVED_BOOKING')
    .map((s) => `${s.startTime}–${s.endTime}`);
  const maintenanceSlots = slots
    .filter((s) => s.conflictReason === 'MAINTENANCE_WINDOW')
    .map((s) => `${s.startTime}–${s.endTime}`);

  if (params.startTime && params.endTime) {
    if (params.endTime <= params.startTime) {
      return {
        status: 'INVALID_TIME_RANGE',
        hall: toPublicHallSummary(selectedHall),
        date: params.date,
      };
    }

    const startUtc = zonedLocalToUtcDate(params.date, params.startTime);
    const endUtc = zonedLocalToUtcDate(params.date, params.endTime);
    const slotResult = await checkSlotAvailability(selectedHall.id, startUtc, endUtc);

    return {
      status: 'SLOT_CHECKED',
      hall: {
        ...toPublicHallSummary(selectedHall),
        date: params.date,
        startTime: params.startTime,
        endTime: params.endTime,
      },
      date: params.date,
      startTime: params.startTime,
      endTime: params.endTime,
      timezone: APP_TIMEZONE_LABEL,
      isAvailable: slotResult.isAvailable,
      message: slotResult.message,
      conflictingBookingsCount: slotResult.conflictingBookings.length,
      conflictingMaintenanceCount: slotResult.conflictingMaintenance.length,
    };
  }

  return {
    status: 'DAY_SUMMARY_NEEDS_TIME',
    hall: {
      ...toPublicHallSummary(selectedHall),
      date: params.date,
    },
    date: params.date,
    timezone: APP_TIMEZONE_LABEL,
    bookedSlots,
    maintenanceSlots,
    availableSlotCount: slots.filter((s) => s.isAvailable).length,
    totalSlotCount: slots.length,
  };
}

export async function executeMyBookingsTool(): Promise<{
  requiresAuth: boolean;
  error?: string;
  bookings: AssistantBookingCard[];
}> {
  if (!isSupabaseConfigured()) {
    return {
      requiresAuth: true,
      error: 'Supabase authentication is not configured in this environment.',
      bookings: [],
    };
  }

  const supabase = await createClient();
  if (!supabase) {
    return {
      requiresAuth: true,
      error: 'Authentication unavailable.',
      bookings: [],
    };
  }

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user?.id) {
    return {
      requiresAuth: true,
      error: 'Please sign in to view your booking requests.',
      bookings: [],
    };
  }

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

  const bookings: AssistantBookingCard[] = (rows || []).map((row) => {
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

  return {
    requiresAuth: false,
    bookings,
  };
}
