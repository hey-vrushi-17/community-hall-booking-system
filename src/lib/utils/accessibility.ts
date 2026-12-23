import {
  AccessibilityNeedKey,
  Hall,
  VenueAccessibilityDetails,
} from '@/types';

export const ACCESSIBILITY_NEED_OPTIONS: Array<{
  key: AccessibilityNeedKey;
  label: string;
  shortLabel: string;
  description: string;
}> = [
  {
    key: 'entrances',
    label: 'Wheelchair Access',
    shortLabel: 'Wheelchair',
    description: 'Step-free main entrance and wide doorway clearance for wheelchairs.',
  },
  {
    key: 'ramps',
    label: 'Access Ramps',
    shortLabel: 'Ramps',
    description: 'Permanent graded ramps with handrails at entry and stage transitions.',
  },
  {
    key: 'restrooms',
    label: 'Accessible Toilets',
    shortLabel: 'Accessible Toilets',
    description: 'Wheelchair-accessible toilets with grab bars and clear turning radius.',
  },
  {
    key: 'lifts',
    label: 'Lifts / Elevators',
    shortLabel: 'Lifts',
    description: 'Passenger lift or platform elevator connecting all public event floors.',
  },
  {
    key: 'parking',
    label: 'Accessible Parking',
    shortLabel: 'Parking',
    description: 'Reserved accessible parking bays near the main entrance.',
  },
  {
    key: 'seating',
    label: 'Accessible Seating',
    shortLabel: 'Seating',
    description: 'Dedicated wheelchair spaces with companion seating and sightlines.',
  },
  {
    key: 'assistance',
    label: 'Available Assistance',
    shortLabel: 'Assistance',
    description: 'On-site staff mobility support or assistive listening equipment.',
  },
];

function hasKeyword(text: string, patterns: RegExp): boolean {
  return patterns.test(text);
}

export function deriveDefaultAccessibilityForHall(
  hall: Pick<Hall, 'id' | 'name' | 'amenities' | 'description' | 'capacity'>
): VenueAccessibilityDetails {
  const haystack = `${hall.amenities.join(' ')} ${hall.description || ''}`;
  const hasStepFree = hasKeyword(
    haystack,
    /wheelchair|accessible|ramp|lift|elevator|step-free|ground/i
  );
  const hasParking = hasKeyword(haystack, /parking|valet|bay|lot/i);
  const hasAudio = hasKeyword(haystack, /audio|sound|pa|mic|hearing|loop|av/i);
  const isLargeOrModern = hall.capacity >= 150 || hasStepFree;

  const hasLift = hasKeyword(haystack, /lift|elevator|multi-level|first floor/i) || hall.capacity >= 250;

  return {
    entrances: {
      available: hasStepFree,
      summary: hasStepFree
        ? `Step-free main entrance with wide doorway clearance for wheelchairs at ${hall.name}.`
        : 'Standard entrance steps; portable ramp available only with advance staff request.',
    },
    ramps: {
      available: hasStepFree,
      summary: hasStepFree
        ? 'Permanent graded access ramp with handrails from curb to main hall lobby.'
        : 'Portable threshold ramp available on request; no permanent ramp installed.',
    },
    restrooms: {
      available: isLargeOrModern,
      summary: isLargeOrModern
        ? 'Ground-floor wheelchair-accessible toilet with grab bars and 150 cm turning radius.'
        : 'Standard civic toilets; dedicated accessible stall not yet installed.',
    },
    lifts: {
      available: hasLift,
      summary: hasLift
        ? 'Step-free lift / elevator access between ground lobby, hall floor, and dining level.'
        : 'Single-level ground floor venue (no multi-floor lift required).',
    },
    parking: {
      available: hasParking,
      summary: hasParking
        ? 'Reserved accessible parking bays located adjacent to the main civic entrance.'
        : 'Street drop-off zone available; dedicated accessible parking bays not available on-site.',
    },
    seating: {
      available: true,
      summary:
        'Flexible floor layout with dedicated wheelchair spaces, companion seating, and clear stage sightlines.',
    },
    assistance: {
      available: hasStepFree || hasAudio,
      summary: hasAudio
        ? 'On-site staff arrival assistance on request plus PA / assistive listening support.'
        : hasStepFree
        ? 'On-site facility caretaker available for arrival and mobility assistance upon request.'
        : 'Limited on-site staffing; contact facility desk 48 hours prior for special assistance.',
    },
  };
}

export function getEffectiveHallAccessibility(
  hall: Pick<Hall, 'id' | 'name' | 'amenities' | 'description' | 'capacity' | 'accessibility'>
): VenueAccessibilityDetails {
  const derived = deriveDefaultAccessibilityForHall(hall);
  if (
    hall.accessibility &&
    hall.accessibility.entrances &&
    hall.accessibility.restrooms &&
    hall.accessibility.parking &&
    hall.accessibility.seating &&
    hall.accessibility.assistance
  ) {
    return {
      ...derived,
      ...hall.accessibility,
      ramps: hall.accessibility.ramps || derived.ramps,
      lifts: hall.accessibility.lifts || derived.lifts,
    };
  }
  return derived;
}

export function matchesAccessibilityNeeds(
  hall: Pick<Hall, 'id' | 'name' | 'amenities' | 'description' | 'capacity' | 'accessibility'>,
  needs: AccessibilityNeedKey[]
): boolean {
  if (!needs || needs.length === 0) return true;
  const details = getEffectiveHallAccessibility(hall);
  return needs.every((need) => Boolean(details[need]?.available));
}
