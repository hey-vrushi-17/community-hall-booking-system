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
    label: 'Accessible Entrances',
    shortLabel: 'Entrances',
    description: 'Step-free access, ramps, lifts, or wide automatic entry doors.',
  },
  {
    key: 'restrooms',
    label: 'Accessible Restrooms',
    shortLabel: 'Restrooms',
    description: 'Wheelchair-accessible stalls with grab bars and clear turning radius.',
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

  return {
    entrances: {
      available: hasStepFree,
      summary: hasStepFree
        ? `Step-free main entrance with ramp/lift access and wide doorway clearance at ${hall.name}.`
        : 'Standard entrance steps; portable ramp available only with advance staff request.',
    },
    restrooms: {
      available: isLargeOrModern,
      summary: isLargeOrModern
        ? 'Ground-floor wheelchair-accessible restroom with grab bars and 150 cm turning radius.'
        : 'Standard civic restrooms; dedicated accessible stall not yet installed.',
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
  if (
    hall.accessibility &&
    hall.accessibility.entrances &&
    hall.accessibility.restrooms &&
    hall.accessibility.parking &&
    hall.accessibility.seating &&
    hall.accessibility.assistance
  ) {
    return hall.accessibility;
  }
  return deriveDefaultAccessibilityForHall(hall);
}

export function matchesAccessibilityNeeds(
  hall: Pick<Hall, 'id' | 'name' | 'amenities' | 'description' | 'capacity' | 'accessibility'>,
  needs: AccessibilityNeedKey[]
): boolean {
  if (!needs || needs.length === 0) return true;
  const details = getEffectiveHallAccessibility(hall);
  return needs.every((need) => Boolean(details[need]?.available));
}
