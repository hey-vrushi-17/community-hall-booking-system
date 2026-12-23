'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  MapPin,
  Users,
  Clock,
  Navigation,
  ArrowRight,
  Compass,
  List,
} from 'lucide-react';
import { Hall } from '@/types';
import { Button } from '@/components/ui/button';
import {
  buildDirectionsUrl,
  calculateDistanceKm,
  GeoPoint,
  getEffectiveHallCoordinates,
} from '@/lib/utils/geo';

interface HallMapDiscoveryProps {
  halls: Hall[];
  referencePoint?: GeoPoint | null;
  availabilityByHallId?: Record<
    string,
    { availableHours: number; totalHours: number; hasAvailability: boolean }
  >;
  selectedDate?: string;
  onSwitchToList: () => void;
}

export function HallMapDiscovery({
  halls,
  referencePoint,
  availabilityByHallId = {},
  selectedDate,
  onSwitchToList,
}: HallMapDiscoveryProps) {
  const [selectedHallId, setSelectedHallId] = React.useState<string>(halls[0]?.id || '');
  const mapContainerRef = React.useRef<HTMLDivElement | null>(null);
  const googleMapsKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY?.trim() || '';
  const [googleMapReady, setGoogleMapReady] = React.useState(false);

  const selectedHall = React.useMemo(
    () => halls.find((h) => h.id === selectedHallId) || halls[0] || null,
    [halls, selectedHallId]
  );

  // Bounding box for interactive fallback coordinate map
  const bounds = React.useMemo(() => {
    if (halls.length === 0) {
      return { minLat: 12.0, maxLat: 16.0, minLng: 74.0, maxLng: 78.5 };
    }
    const pts = halls.map((h) => getEffectiveHallCoordinates(h));
    if (referencePoint) pts.push(referencePoint);
    let minLat = Math.min(...pts.map((p) => p.lat));
    let maxLat = Math.max(...pts.map((p) => p.lat));
    let minLng = Math.min(...pts.map((p) => p.lng));
    let maxLng = Math.max(...pts.map((p) => p.lng));
    if (maxLat - minLat < 0.05) {
      minLat -= 0.05;
      maxLat += 0.05;
    }
    if (maxLng - minLng < 0.05) {
      minLng -= 0.05;
      maxLng += 0.05;
    }
    return { minLat, maxLat, minLng, maxLng };
  }, [halls, referencePoint]);

  // Optional Google Maps JS API integration when NEXT_PUBLIC_GOOGLE_MAPS_API_KEY is configured
  React.useEffect(() => {
    if (!googleMapsKey || !mapContainerRef.current || halls.length === 0) return;

    let cancelled = false;

    const initMap = () => {
      const g = (
        window as unknown as {
          google?: {
            maps?: {
              Map: new (el: HTMLElement, opts: Record<string, unknown>) => {
                setCenter: (pos: GeoPoint) => void;
              };
              Marker: new (opts: Record<string, unknown>) => {
                addListener: (ev: string, fn: () => void) => void;
              };
            };
          };
        }
      ).google;

      if (!g?.maps || !mapContainerRef.current || cancelled) return;
      const firstCoords = referencePoint || getEffectiveHallCoordinates(halls[0]);
      const map = new g.maps.Map(mapContainerRef.current, {
        center: firstCoords,
        zoom: referencePoint ? 12 : 7,
        mapTypeControl: false,
        streetViewControl: false,
      });

      for (const h of halls.slice(0, 60)) {
        const coords = getEffectiveHallCoordinates(h);
        const marker = new g.maps.Marker({
          position: coords,
          map,
          title: h.name,
        });
        marker.addListener('click', () => {
          setSelectedHallId(h.id);
        });
      }
      setGoogleMapReady(true);
    };

    if ((window as unknown as { google?: { maps?: unknown } }).google?.maps) {
      initMap();
      return () => {
        cancelled = true;
      };
    }

    const script = document.createElement('script');
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(googleMapsKey)}`;
    script.async = true;
    script.onload = initMap;
    document.body.appendChild(script);

    return () => {
      cancelled = true;
    };
  }, [googleMapsKey, halls, referencePoint]);

  if (halls.length === 0) {
    return (
      <div className="civic-card p-10 bg-white border border-[#E5DFD5] text-center space-y-3">
        <MapPin className="w-8 h-8 text-[#989082] mx-auto" />
        <p className="text-sm font-semibold text-[#1C1917]">No halls match your location/distance filters.</p>
        <Button type="button" variant="outline" size="sm" onClick={onSwitchToList}>
          Return to List View
        </Button>
      </div>
    );
  }

  const selectedCoords = selectedHall ? getEffectiveHallCoordinates(selectedHall) : null;
  const selectedDist =
    selectedCoords && referencePoint ? calculateDistanceKm(referencePoint, selectedCoords) : null;
  const selectedAvail = selectedHall ? availabilityByHallId[selectedHall.id] : undefined;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Map Canvas */}
      <div className="lg:col-span-2 civic-card bg-white border border-[#E5DFD5] overflow-hidden flex flex-col">
        <div className="p-3.5 bg-[#FBF9F5] border-b border-[#E5DFD5] flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-[#1C1917] flex items-center gap-1.5">
            <Compass className="w-4 h-4 text-[#1A3B2B]" />
            Interactive Hall Map ({halls.length} venue{halls.length === 1 ? '' : 's'})
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onSwitchToList}
            className="text-xs h-8 gap-1"
          >
            <List className="w-3.5 h-3.5" />
            <span>Switch to List View</span>
          </Button>
        </div>

        {googleMapsKey ? (
          <div className="relative w-full h-[420px] bg-[#EAE4DB]">
            <div ref={mapContainerRef} className="w-full h-full" />
            {!googleMapReady && (
              <div className="absolute inset-0 flex items-center justify-center text-xs text-[#615B52]">
                Loading Google Maps...
              </div>
            )}
          </div>
        ) : (
          <div
            role="region"
            aria-label="Interactive hall coordinate map"
            className="relative w-full h-[420px] bg-[#F3EFE8] overflow-hidden select-none"
          >
            {/* Subtle coordinate grid */}
            <div
              className="absolute inset-0 opacity-30 pointer-events-none"
              style={{
                backgroundImage:
                  'linear-gradient(to right, #D8CBB8 1px, transparent 1px), linear-gradient(to bottom, #D8CBB8 1px, transparent 1px)',
                backgroundSize: '48px 48px',
              }}
            />

            {referencePoint && (() => {
              const rx =
                ((referencePoint.lng - bounds.minLng) / (bounds.maxLng - bounds.minLng)) * 86 + 7;
              const ry =
                (1 - (referencePoint.lat - bounds.minLat) / (bounds.maxLat - bounds.minLat)) * 82 + 9;
              return (
                <div
                  style={{ left: `${rx}%`, top: `${ry}%` }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 z-20 flex flex-col items-center"
                  title="Selected reference location"
                >
                  <span className="w-4 h-4 rounded-full bg-[#18283E] ring-4 ring-[#18283E]/25 border-2 border-white" />
                  <span className="mt-1 px-1.5 py-0.5 rounded bg-[#18283E] text-white text-[9px] font-bold whitespace-nowrap">
                    Your Location
                  </span>
                </div>
              );
            })()}

            {halls.slice(0, 60).map((hall) => {
              const coords = getEffectiveHallCoordinates(hall);
              const x =
                ((coords.lng - bounds.minLng) / (bounds.maxLng - bounds.minLng)) * 86 + 7;
              const y =
                (1 - (coords.lat - bounds.minLat) / (bounds.maxLat - bounds.minLat)) * 82 + 9;
              const isSelected = selectedHall?.id === hall.id;

              return (
                <button
                  key={hall.id}
                  type="button"
                  onClick={() => setSelectedHallId(hall.id)}
                  style={{ left: `${x}%`, top: `${y}%` }}
                  aria-label={`Select ${hall.name}`}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 transition-transform cursor-pointer ${
                    isSelected ? 'z-30 scale-115' : 'z-10 hover:z-20 hover:scale-110'
                  }`}
                >
                  <span
                    className={`flex items-center justify-center w-7 h-7 rounded-full border-2 border-white shadow-md ${
                      isSelected ? 'bg-[#C85A32] text-white' : 'bg-[#1A3B2B] text-white'
                    }`}
                  >
                    <MapPin className="w-3.5 h-3.5" />
                  </span>
                </button>
              );
            })}

            <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2 px-3 py-1.5 rounded bg-white/90 border border-[#E5DFD5] text-[11px] text-[#615B52]">
              <span>Click any marker to preview hall capacity, availability, and directions.</span>
              <span className="font-mono text-[10px] hidden sm:inline">
                {selectedCoords ? `${selectedCoords.lat.toFixed(4)}, ${selectedCoords.lng.toFixed(4)}` : ''}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Selected Marker Preview & Quick Venue List */}
      <div className="space-y-4">
        {selectedHall && (
          <div className="civic-card p-5 bg-white border border-[#1A3B2B]/40 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#C85A32]">
                  Selected Venue Marker
                </span>
                <h3 className="text-base font-bold text-[#1C1917] leading-snug">
                  {selectedHall.name}
                </h3>
                <p className="text-xs text-[#615B52]">{selectedHall.location}</p>
              </div>
              {selectedDist !== null && (
                <span className="px-2 py-0.5 rounded bg-[#EDF3FA] text-[#18283E] text-[11px] font-bold shrink-0">
                  {selectedDist} km away
                </span>
              )}
            </div>

            <div className="p-3 rounded-md bg-[#FBF9F5] border border-[#E5DFD5] text-xs space-y-1.5">
              <div className="flex items-center gap-2 text-[#1C1917]">
                <Users className="w-3.5 h-3.5 text-[#1A3B2B]" />
                <span>
                  Capacity: <strong>{selectedHall.capacity} guests</strong>
                </span>
              </div>
              <div className="flex items-center gap-2 text-[#1C1917]">
                <Clock className="w-3.5 h-3.5 text-[#1A3B2B]" />
                <span>
                  {selectedDate && selectedAvail
                    ? `${selectedDate}: ${selectedAvail.availableHours} of ${selectedAvail.totalHours} hrs open`
                    : `Hours: ${selectedHall.operatingHours.open} – ${selectedHall.operatingHours.close} (${selectedHall.isActive ? 'Active' : 'Archived'})`}
                </span>
              </div>
              <p className="text-[11px] text-[#615B52]">{selectedHall.address}</p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Link href={`/halls/${selectedHall.slug}`} className="flex-1">
                <Button size="sm" className="w-full bg-[#1A3B2B] text-white text-xs gap-1">
                  <span>View Hall</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Button>
              </Link>
              <a
                href={buildDirectionsUrl(selectedHall)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center justify-center gap-1.5 h-9 px-3 rounded-md border border-[#18283E] text-[#18283E] hover:bg-[#EDF3FA] text-xs font-semibold"
              >
                <Navigation className="w-3.5 h-3.5" />
                <span>Directions</span>
              </a>
            </div>
          </div>
        )}

        <div className="civic-card p-3 bg-white border border-[#E5DFD5] max-h-[240px] overflow-y-auto divide-y divide-[#EFECE6]">
          {halls.slice(0, 20).map((hall) => {
            const isSel = selectedHall?.id === hall.id;
            const dist = referencePoint
              ? calculateDistanceKm(referencePoint, getEffectiveHallCoordinates(hall))
              : null;
            return (
              <button
                key={hall.id}
                type="button"
                onClick={() => setSelectedHallId(hall.id)}
                className={`w-full text-left py-2 px-2 text-xs flex items-center justify-between gap-2 rounded ${
                  isSel ? 'bg-[#EBF3EE] font-semibold text-[#1A3B2B]' : 'hover:bg-[#FBF9F5]'
                }`}
              >
                <span className="truncate">{hall.name}</span>
                <span className="text-[11px] text-[#615B52] shrink-0">
                  {dist !== null ? `${dist} km` : `${hall.capacity} cap`}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
