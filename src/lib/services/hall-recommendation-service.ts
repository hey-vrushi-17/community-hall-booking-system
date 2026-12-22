import { getAllHalls } from '@/lib/services/hall-service';
import { checkSlotAvailability, getDaySchedule } from '@/lib/services/availability-service';
import { calculateBookingFeeSummary } from '@/lib/config/compliance-config';
import { APP_TIMEZONE_LABEL } from '@/lib/config/site-config';
import { getAppTodayDateString, zonedLocalToUtcDate } from '@/lib/utils/timezone';

export interface HallRecommendationInput {
  expectedAttendance?: number;
  date?: string; // YYYY-MM-DD
  startTime?: string; // HH:MM
  endTime?: string; // HH:MM
  requiredAmenities?: string[];
  preferredLocation?: string;
  budgetInr?: number;
  limit?: number;
}

export interface HallRecommendationScoreBreakdown {
  availability: number; // max 35
  capacity: number; // max 25
  amenities: number; // max 20
  location: number; // max 10
  budget: number; // max 10
}

export interface RecommendedHallItem {
  hall: {
    id: string;
    slug: string;
    name: string;
    capacity: number;
    location: string;
    neighborhood: string;
    hourlyRate: number;
    amenities: string[];
  };
  score: number;
  scoreBreakdown: HallRecommendationScoreBreakdown;
  reasons: string[];
  availabilityStatus: 'AVAILABLE' | 'UNAVAILABLE' | 'DATE_OR_TIME_NEEDED';
  availabilityLabel: string;
  estimatedCost: {
    baseRentalFee: number;
    securityDeposit: number;
    totalAmount: number;
    durationHours: number;
  } | null;
  viewHallHref: string;
  requestBookingHref: string;
}

export interface HallRecommendationResult {
  recommendations: RecommendedHallItem[];
  missingFields: Array<'expectedAttendance' | 'date' | 'startTime' | 'endTime'>;
  missingPrompt: string | null;
  totalEvaluated: number;
  totalMatching: number;
}

function normalizeText(value: string): string {
  return value.trim().toLowerCase();
}

export async function recommendHalls(
  input: HallRecommendationInput
): Promise<HallRecommendationResult> {
  const missingFields: Array<'expectedAttendance' | 'date' | 'startTime' | 'endTime'> = [];
  if (!input.expectedAttendance || input.expectedAttendance <= 0) {
    missingFields.push('expectedAttendance');
  }
  if (!input.date) {
    missingFields.push('date');
  }
  if (!input.startTime) {
    missingFields.push('startTime');
  }
  if (!input.endTime) {
    missingFields.push('endTime');
  }

  let missingPrompt: string | null = null;
  if (missingFields.length > 0) {
    const labels: string[] = [];
    if (missingFields.includes('expectedAttendance')) labels.push('expected attendance');
    if (missingFields.includes('date')) labels.push('preferred date');
    if (missingFields.includes('startTime') || missingFields.includes('endTime')) {
      labels.push('preferred start and end time');
    }
    missingPrompt = `To verify live slot availability and capacity fit, please provide your ${labels.join(', ')}.`;
  }

  const todayStr = getAppTodayDateString();
  const hasValidDate = Boolean(input.date && /^\d{4}-\d{2}-\d{2}$/.test(input.date) && input.date >= todayStr);
  const hasValidTimeRange = Boolean(
    input.startTime &&
      input.endTime &&
      /^([01]\d|2[0-3]):([0-5]\d)$/.test(input.startTime) &&
      /^([01]\d|2[0-3]):([0-5]\d)$/.test(input.endTime) &&
      input.endTime > input.startTime
  );

  const halls = await getAllHalls();
  const reqAmenities = (input.requiredAmenities || [])
    .map((a) => normalizeText(a))
    .filter(Boolean);
  const prefLoc = input.preferredLocation ? normalizeText(input.preferredLocation) : '';

  // Pre-filter by capacity and location if provided so availability checks only run on plausible halls
  const candidateHalls = halls.filter((hall) => {
    if (input.expectedAttendance && hall.capacity < input.expectedAttendance) {
      return false;
    }
    return true;
  });

  // Sort candidates lightly by location/amenity match before running Supabase availability checks (cap at 24 for speed)
  const prioritized = [...candidateHalls].sort((a, b) => {
    const aLoc = prefLoc && `${a.location} ${a.neighborhood} ${a.address} ${a.name}`.toLowerCase().includes(prefLoc) ? 1 : 0;
    const bLoc = prefLoc && `${b.location} ${b.neighborhood} ${b.address} ${b.name}`.toLowerCase().includes(prefLoc) ? 1 : 0;
    return bLoc - aLoc;
  });

  const evalSet = prioritized.slice(0, 24);
  const results: RecommendedHallItem[] = [];

  for (const hall of evalSet) {
    const reasons: string[] = [];

    // 1. Real Availability (35 pts)
    let availabilityPts = 20;
    let availabilityStatus: RecommendedHallItem['availabilityStatus'] = 'DATE_OR_TIME_NEEDED';
    let availabilityLabel = 'Select a date & time to check live slot availability';

    if (hasValidDate && hasValidTimeRange && input.date && input.startTime && input.endTime) {
      const startUtc = zonedLocalToUtcDate(input.date, input.startTime);
      const endUtc = zonedLocalToUtcDate(input.date, input.endTime);
      const slot = await checkSlotAvailability(hall.id, startUtc, endUtc);

      if (!slot.isAvailable) {
        // Exclude unavailable halls from recommendations
        continue;
      }
      availabilityPts = 35;
      availabilityStatus = 'AVAILABLE';
      availabilityLabel = `Available on ${input.date} (${input.startTime}–${input.endTime} ${APP_TIMEZONE_LABEL})`;
      reasons.push(availabilityLabel);
    } else if (hasValidDate && input.date) {
      const schedule = await getDaySchedule(hall.id, input.date);
      const openSlots = schedule.filter((s) => s.isAvailable).length;
      if (openSlots === 0) {
        continue;
      }
      availabilityPts = 28;
      availabilityStatus = 'AVAILABLE';
      availabilityLabel = `${openSlots} open hourly slots on ${input.date}`;
      reasons.push(availabilityLabel);
    }

    // 2. Capacity Fit (25 pts)
    let capacityPts = 20;
    if (input.expectedAttendance && input.expectedAttendance > 0) {
      const ratio = input.expectedAttendance / hall.capacity;
      if (ratio >= 0.45 && ratio <= 0.95) {
        capacityPts = 25;
      } else if (ratio >= 0.25) {
        capacityPts = 20;
      } else {
        capacityPts = 14;
      }
      reasons.push(`Fits ${input.expectedAttendance} guests (hall capacity ${hall.capacity})`);
    } else {
      reasons.push(`Capacity up to ${hall.capacity} guests`);
    }

    // 3. Amenities Match (20 pts)
    let amenitiesPts = 20;
    if (reqAmenities.length > 0) {
      const haystack = `${hall.amenities.join(' ')} ${hall.description}`.toLowerCase();
      const matched = reqAmenities.filter((req) => haystack.includes(req));
      amenitiesPts = Math.round((matched.length / reqAmenities.length) * 20);
      if (matched.length > 0) {
        reasons.push(`Matches ${matched.length}/${reqAmenities.length} requested amenities`);
      } else {
        reasons.push('Does not include all requested amenities');
      }
    }

    // 4. Location Match (10 pts)
    let locationPts = 5;
    if (prefLoc) {
      const locHaystack = `${hall.location} ${hall.neighborhood} ${hall.address} ${hall.name}`.toLowerCase();
      if (locHaystack.includes(prefLoc)) {
        locationPts = 10;
        reasons.push(`Located in preferred area (${hall.neighborhood})`);
      } else {
        locationPts = 0;
      }
    } else {
      reasons.push(`Located in ${hall.neighborhood}`);
    }

    // 5. Estimated Cost & Budget (10 pts)
    let budgetPts = 8;
    let estimatedCost: RecommendedHallItem['estimatedCost'] = null;
    if (hall.hourlyRate > 0) {
      const feeSummary = calculateBookingFeeSummary(
        hall.hourlyRate,
        hasValidTimeRange && input.startTime ? input.startTime : '10:00',
        hasValidTimeRange && input.endTime ? input.endTime : '14:00'
      );
      if (feeSummary) {
        const estTotal = feeSummary.baseRentalFee + feeSummary.securityDeposit;
        estimatedCost = {
          baseRentalFee: feeSummary.baseRentalFee,
          securityDeposit: feeSummary.securityDeposit,
          totalAmount: estTotal,
          durationHours: feeSummary.durationHours,
        };
        if (input.budgetInr && input.budgetInr > 0) {
          if (estTotal <= input.budgetInr) {
            budgetPts = 10;
            reasons.push(
              `Estimated total Rs. ${estTotal.toLocaleString('en-IN')} is within Rs. ${input.budgetInr.toLocaleString('en-IN')} budget`
            );
          } else if (estTotal <= input.budgetInr * 1.15) {
            budgetPts = 4;
            reasons.push(
              `Estimated total Rs. ${estTotal.toLocaleString('en-IN')} is slightly above budget`
            );
          } else {
            budgetPts = 0;
          }
        } else {
          reasons.push(
            `Estimated total Rs. ${estTotal.toLocaleString('en-IN')} (${feeSummary.durationHours}h incl. deposit)`
          );
        }
      }
    }

    const totalScore = availabilityPts + capacityPts + amenitiesPts + locationPts + budgetPts;

    const queryParams = new URLSearchParams({ hallId: hall.id });
    if (hasValidDate && input.date) queryParams.set('date', input.date);
    if (hasValidTimeRange && input.startTime && input.endTime) {
      queryParams.set('startTime', input.startTime);
      queryParams.set('endTime', input.endTime);
    }
    if (input.expectedAttendance && input.expectedAttendance > 0) {
      queryParams.set('guests', String(input.expectedAttendance));
    }

    results.push({
      hall: {
        id: hall.id,
        slug: hall.slug,
        name: hall.name,
        capacity: hall.capacity,
        location: hall.location,
        neighborhood: hall.neighborhood,
        hourlyRate: hall.hourlyRate,
        amenities: hall.amenities.slice(0, 4),
      },
      score: totalScore,
      scoreBreakdown: {
        availability: availabilityPts,
        capacity: capacityPts,
        amenities: amenitiesPts,
        location: locationPts,
        budget: budgetPts,
      },
      reasons,
      availabilityStatus,
      availabilityLabel,
      estimatedCost,
      viewHallHref: `/halls/${hall.slug}`,
      requestBookingHref: `/request?${queryParams.toString()}`,
    });
  }

  results.sort((a, b) => b.score - a.score || a.hall.capacity - b.hall.capacity);
  const limit = Math.min(Math.max(input.limit || 6, 1), 12);

  return {
    recommendations: results.slice(0, limit),
    missingFields,
    missingPrompt,
    totalEvaluated: evalSet.length,
    totalMatching: results.length,
  };
}
