import { Hall } from '@/types';

export interface GeoPoint {
  lat: number;
  lng: number;
}

const CITY_COORDINATES: Array<{ keywords: string[]; lat: number; lng: number; label: string }> = [
  { keywords: ['bengaluru', 'bangalore'], lat: 12.9716, lng: 77.5946, label: 'Bengaluru' },
  { keywords: ['mysuru', 'mysore'], lat: 12.2958, lng: 76.6394, label: 'Mysuru' },
  { keywords: ['mangaluru', 'mangalore', 'dakshina kannada'], lat: 12.9141, lng: 74.856, label: 'Mangaluru' },
  { keywords: ['hubballi', 'hubli', 'dharwad'], lat: 15.3647, lng: 75.124, label: 'Hubballi-Dharwad' },
  { keywords: ['belagavi', 'belgaum'], lat: 15.8497, lng: 74.4977, label: 'Belagavi' },
  { keywords: ['kalaburagi', 'gulbarga'], lat: 17.3297, lng: 76.8343, label: 'Kalaburagi' },
  { keywords: ['shivamogga', 'shimoga'], lat: 13.9299, lng: 75.5681, label: 'Shivamogga' },
  { keywords: ['tumakuru', 'tumkur'], lat: 13.3379, lng: 77.1173, label: 'Tumakuru' },
  { keywords: ['udupi'], lat: 13.3409, lng: 74.7421, label: 'Udupi' },
  { keywords: ['davangere', 'davanagere'], lat: 14.4644, lng: 75.9218, label: 'Davangere' },
  { keywords: ['ballari', 'bellary'], lat: 15.1394, lng: 76.9214, label: 'Ballari' },
  { keywords: ['vijayapura', 'bijapur'], lat: 16.8302, lng: 75.71, label: 'Vijayapura' },
  { keywords: ['hassan'], lat: 13.0033, lng: 76.1004, label: 'Hassan' },
  { keywords: ['madikeri', 'kodagu', 'coorg'], lat: 12.4244, lng: 75.7382, label: 'Kodagu' },
  { keywords: ['mandya'], lat: 12.5218, lng: 76.8951, label: 'Mandya' },
  { keywords: ['raichur'], lat: 16.212, lng: 77.3439, label: 'Raichur' },
  { keywords: ['bidar'], lat: 17.9104, lng: 77.5199, label: 'Bidar' },
  { keywords: ['chitradurga'], lat: 14.2251, lng: 76.398, label: 'Chitradurga' },
  { keywords: ['kolar'], lat: 13.1362, lng: 78.1291, label: 'Kolar' },
  { keywords: ['chikkamagaluru', 'chikmagalur'], lat: 13.3161, lng: 75.772, label: 'Chikkamagaluru' },
  { keywords: ['karwar', 'uttara kannada'], lat: 14.8185, lng: 74.1416, label: 'Karwar' },
  { keywords: ['hospet', 'hosapete', 'vijayanagara'], lat: 15.2689, lng: 76.3909, label: 'Vijayanagara' },
  { keywords: ['delhi', 'new delhi'], lat: 28.6139, lng: 77.209, label: 'New Delhi' },
  { keywords: ['chennai', 'teynampet'], lat: 13.0827, lng: 80.2707, label: 'Chennai' },
  { keywords: ['kochi', 'ernakulam'], lat: 9.9312, lng: 76.2673, label: 'Kochi' },
  { keywords: ['mumbai'], lat: 19.076, lng: 72.8777, label: 'Mumbai' },
  { keywords: ['pune'], lat: 18.5204, lng: 73.8567, label: 'Pune' },
  { keywords: ['hyderabad'], lat: 17.385, lng: 78.4867, label: 'Hyderabad' },
];

export const KNOWN_LOCATION_ANCHORS = CITY_COORDINATES.map((c) => ({
  label: c.label,
  lat: c.lat,
  lng: c.lng,
}));

function hashOffset(id: string): { dLat: number; dLng: number } {
  let h = 0;
  for (let i = 0; i < id.length; i++) {
    h = (h * 31 + id.charCodeAt(i)) | 0;
  }
  const dLat = ((h % 100) / 100 - 0.5) * 0.035;
  const dLng = (((h >> 6) % 100) / 100 - 0.5) * 0.035;
  return { dLat, dLng };
}

export function getEffectiveHallCoordinates(hall: Hall): GeoPoint {
  if (
    typeof hall.latitude === 'number' &&
    Number.isFinite(hall.latitude) &&
    typeof hall.longitude === 'number' &&
    Number.isFinite(hall.longitude)
  ) {
    return { lat: hall.latitude, lng: hall.longitude };
  }

  const haystack = `${hall.neighborhood} ${hall.location} ${hall.address} ${hall.name}`.toLowerCase();
  const matched = CITY_COORDINATES.find((c) =>
    c.keywords.some((kw) => haystack.includes(kw))
  );
  const base = matched || { lat: 12.9716, lng: 77.5946 };
  const { dLat, dLng } = hashOffset(hall.id);
  return {
    lat: Math.round((base.lat + dLat) * 100000) / 100000,
    lng: Math.round((base.lng + dLng) * 100000) / 100000,
  };
}

export function resolveLocationQueryCoordinates(query: string): GeoPoint | null {
  const q = query.trim().toLowerCase();
  if (!q) return null;
  const matched = CITY_COORDINATES.find(
    (c) => c.label.toLowerCase().includes(q) || c.keywords.some((kw) => q.includes(kw) || kw.includes(q))
  );
  return matched ? { lat: matched.lat, lng: matched.lng } : null;
}

export function calculateDistanceKm(a: GeoPoint, b: GeoPoint): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat +
    Math.cos((a.lat * Math.PI) / 180) *
      Math.cos((b.lat * Math.PI) / 180) *
      sinLng *
      sinLng;
  return Math.round(2 * R * Math.asin(Math.min(1, Math.sqrt(h))) * 10) / 10;
}

export function buildDirectionsUrl(hall: Hall): string {
  const coords = getEffectiveHallCoordinates(hall);
  return `https://www.google.com/maps/dir/?api=1&destination=${coords.lat},${coords.lng}`;
}
