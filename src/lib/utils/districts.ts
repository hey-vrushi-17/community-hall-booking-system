import { Hall } from '@/types';

/**
 * Maps official Karnataka district names (and common spelling variants)
 * to the corresponding `neighborhood` values used in the hall catalog so
 * searching or selecting either a city or its district name matches reliably.
 */
export const DISTRICT_ALIAS_MAP: Record<string, string[]> = {
  'bengaluru urban': ['Bengaluru'],
  bangalore: ['Bengaluru'],
  'bengaluru rural': ['Bengaluru Rural'],
  mysore: ['Mysuru'],
  'dakshina kannada': ['Mangaluru'],
  mangalore: ['Mangaluru'],
  'uttara kannada': ['Karwar'],
  kodagu: ['Madikeri'],
  coorg: ['Madikeri'],
  vijayanagara: ['Hosapete'],
  hospet: ['Hosapete'],
  dharwad: ['Dharwad', 'Hubballi'],
  'hubballi-dharwad': ['Hubballi', 'Dharwad'],
  hubli: ['Hubballi'],
  belgaum: ['Belagavi'],
  gulbarga: ['Kalaburagi'],
  shimoga: ['Shivamogga'],
  tumkur: ['Tumakuru'],
  bellary: ['Ballari'],
  bijapur: ['Vijayapura'],
  chikmagalur: ['Chikkamagaluru'],
};

export interface DistrictOption {
  value: string;
  label: string;
  count: number;
  isKarnataka: boolean;
}

/**
 * Returns sorted district/city options derived from the active halls list,
 * enriching coastal/regional headquarters with their official district name
 * (e.g. `Karwar (Uttara Kannada)`).
 */
const DISTRICT_DISPLAY_LABELS: Record<string, string> = {
  Bengaluru: 'Bengaluru (Bengaluru Urban)',
  Mangaluru: 'Mangaluru (Dakshina Kannada)',
  Karwar: 'Karwar (Uttara Kannada)',
  Madikeri: 'Madikeri (Kodagu)',
  Hosapete: 'Hosapete (Vijayanagara)',
  Hubballi: 'Hubballi (Dharwad)',
};

export function getDistrictDisplayLabel(neighborhood: string): string {
  return DISTRICT_DISPLAY_LABELS[neighborhood] || neighborhood;
}

export function getDistrictOptions(halls: Hall[]): DistrictOption[] {
  const counts = new Map<string, { count: number; isKarnataka: boolean }>();

  for (const hall of halls) {
    const existing = counts.get(hall.neighborhood);
    const isKa = hall.address.toLowerCase().includes('karnataka');
    if (existing) {
      existing.count += 1;
      existing.isKarnataka = existing.isKarnataka || isKa;
    } else {
      counts.set(hall.neighborhood, { count: 1, isKarnataka: isKa });
    }
  }

  return Array.from(counts.entries())
    .map(([value, meta]) => ({
      value,
      label: getDistrictDisplayLabel(value),
      count: meta.count,
      isKarnataka: meta.isKarnataka,
    }))
    .sort((a, b) => {
      if (a.isKarnataka !== b.isKarnataka) {
        return a.isKarnataka ? -1 : 1;
      }
      return a.value.localeCompare(b.value);
    });
}

/**
 * Checks whether a hall matches a selected district filter or free-text
 * district query (including official district aliases and address strings).
 */
export function matchesDistrictFilter(hall: Hall, districtQuery: string): boolean {
  const normalized = districtQuery.toLowerCase().trim();
  if (!normalized || normalized === 'all') {
    return true;
  }

  if (hall.neighborhood.toLowerCase() === normalized) {
    return true;
  }

  const aliasTargets = DISTRICT_ALIAS_MAP[normalized];
  if (aliasTargets && aliasTargets.some((n) => n.toLowerCase() === hall.neighborhood.toLowerCase())) {
    return true;
  }

  const displayLabel = getDistrictDisplayLabel(hall.neighborhood).toLowerCase();
  return (
    displayLabel.includes(normalized) ||
    hall.location.toLowerCase().includes(normalized) ||
    hall.address.toLowerCase().includes(normalized)
  );
}
