'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import {
  Search,
  RotateCcw,
  Building2,
  Check,
  Calendar,
  AlertCircle,
  MapPin,
  GitCompare,
  X,
  Accessibility,
  ArrowUpDown,
  Users,
  Share2,
  Map as MapIcon,
  List,
  LocateFixed,
} from 'lucide-react';
import { AccessibilityNeedKey, Hall } from '@/types';
import { HallCard } from './hall-card';
import { HallCompareModal } from './hall-compare-modal';
import { HallMapDiscovery } from './hall-map-discovery';
import {
  calculateDistanceKm,
  GeoPoint,
  getEffectiveHallCoordinates,
  KNOWN_LOCATION_ANCHORS,
  resolveLocationQueryCoordinates,
} from '@/lib/utils/geo';
import { Button } from '@/components/ui/button';
import { getDistrictOptions, getDistrictDisplayLabel, matchesDistrictFilter } from '@/lib/utils/districts';
import {
  ACCESSIBILITY_NEED_OPTIONS,
  matchesAccessibilityNeeds,
} from '@/lib/utils/accessibility';
import { useSupabaseUser } from '@/lib/supabase/use-user';

export type HallSortOption =
  | 'recommended'
  | 'price_asc'
  | 'price_desc'
  | 'capacity_desc'
  | 'capacity_asc'
  | 'availability';

export interface HallFilterViewProps {
  initialHalls: Hall[];
  availableAmenities: string[];
  availableNeighborhoods: string[];
  initialDistrict?: string;
  initialSearch?: string;
  initialDate?: string;
  initialCapacity?: string;
  initialGuests?: string;
  initialAmenities?: string[];
  initialAccessibleOnly?: boolean;
  initialAccessibilityNeeds?: AccessibilityNeedKey[];
  initialSort?: string;
}

interface HallDateAvailability {
  availableHours: number;
  totalHours: number;
  hasAvailability: boolean;
}

export function HallFilterView({
  initialHalls,
  availableAmenities,
  availableNeighborhoods,
  initialDistrict = 'all',
  initialSearch = '',
  initialDate = '',
  initialCapacity = 'all',
  initialGuests = '',
  initialAmenities = [],
  initialAccessibleOnly = false,
  initialAccessibilityNeeds = [],
  initialSort = 'recommended',
}: HallFilterViewProps) {
  const districtOptions = React.useMemo(() => {
    const opts = getDistrictOptions(initialHalls);
    if (opts.length > 0) return opts;
    return availableNeighborhoods.map((n) => ({
      value: n,
      label: getDistrictDisplayLabel(n),
      count: 0,
      isKarnataka: false,
    }));
  }, [initialHalls, availableNeighborhoods]);

  const resolvedInitialDistrict = React.useMemo(() => {
    const raw = initialDistrict?.trim();
    if (!raw || raw.toLowerCase() === 'all') return 'all';
    const exact = districtOptions.find(
      (d) =>
        d.value.toLowerCase() === raw.toLowerCase() ||
        d.label.toLowerCase() === raw.toLowerCase()
    );
    return exact ? exact.value : raw;
  }, [initialDistrict, districtOptions]);

  const [search, setSearch] = React.useState(initialSearch);
  const [capacityRange, setCapacityRange] = React.useState<string>(initialCapacity || 'all');
  const [minGuests, setMinGuests] = React.useState<string>(initialGuests || '');
  const [selectedNeighborhood, setSelectedNeighborhood] = React.useState<string>(resolvedInitialDistrict);
  const [selectedAmenities, setSelectedAmenities] = React.useState<string[]>(initialAmenities);
  const [accessibleOnly, setAccessibleOnly] = React.useState<boolean>(initialAccessibleOnly);
  const [selectedAccessibilityNeeds, setSelectedAccessibilityNeeds] =
    React.useState<AccessibilityNeedKey[]>(initialAccessibilityNeeds);
  const [viewMode, setViewMode] = React.useState<'LIST' | 'MAP'>('LIST');
  const [locationInput, setLocationInput] = React.useState('');
  const [geoCoords, setGeoCoords] = React.useState<GeoPoint | null>(null);
  const [geoError, setGeoError] = React.useState<string | null>(null);
  const [maxDistanceKm, setMaxDistanceKm] = React.useState<number>(0);
  const [sortBy, setSortBy] = React.useState<HallSortOption>(
    (['recommended', 'price_asc', 'price_desc', 'capacity_desc', 'capacity_asc', 'availability'].includes(
      initialSort
    )
      ? initialSort
      : 'recommended') as HallSortOption
  );
  const [selectedDate, setSelectedDate] = React.useState<string>(initialDate || '');
  const [dateAvailability, setDateAvailability] = React.useState<
    Record<string, HallDateAvailability> | null
  >(null);
  const [isCheckingDate, setIsCheckingDate] = React.useState(false);
  const [dateError, setDateError] = React.useState<string | null>(null);
  const [comparedHalls, setComparedHalls] = React.useState<Hall[]>([]);
  const [isCompareOpen, setIsCompareOpen] = React.useState(false);
  const [shareCopied, setShareCopied] = React.useState(false);
  const [favoriteIds, setFavoriteIds] = React.useState<string[]>([]);
  const router = useRouter();
  const { user: signedInUser } = useSupabaseUser();

  React.useEffect(() => {
    let active = true;
    if (!signedInUser) {
      Promise.resolve().then(() => {
        if (active) setFavoriteIds([]);
      });
      return () => {
        active = false;
      };
    }
    fetch('/api/favorites?idsOnly=true', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.favoriteIds) {
          setFavoriteIds(data.favoriteIds);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [signedInUser]);

  const toggleFavoriteHall = React.useCallback(
    async (hall: Hall) => {
      if (!signedInUser) {
        router.push('/login?next=/halls');
        return;
      }
      const currentlyFav = favoriteIds.includes(hall.id);
      setFavoriteIds((prev) =>
        currentlyFav ? prev.filter((id) => id !== hall.id) : [hall.id, ...prev]
      );
      try {
        const res = await fetch(
          currentlyFav ? `/api/favorites?hallId=${encodeURIComponent(hall.id)}` : '/api/favorites',
          {
            method: currentlyFav ? 'DELETE' : 'POST',
            headers: currentlyFav ? undefined : { 'Content-Type': 'application/json' },
            body: currentlyFav ? undefined : JSON.stringify({ hallId: hall.id }),
          }
        );
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.favoriteIds)) {
            setFavoriteIds(data.favoriteIds);
          }
        }
      } catch {
        // Revert optimistic update on failure
        setFavoriteIds((prev) =>
          currentlyFav ? [hall.id, ...prev] : prev.filter((id) => id !== hall.id)
        );
      }
    },
    [signedInUser, favoriteIds, router]
  );

  const toggleCompareHall = React.useCallback((hall: Hall) => {
    setComparedHalls((prev) => {
      if (prev.some((h) => h.id === hall.id)) {
        return prev.filter((h) => h.id !== hall.id);
      }
      if (prev.length >= 3) {
        return prev;
      }
      return [...prev, hall];
    });
  }, []);

  const handleDateChange = React.useCallback(async (newDate: string) => {
    setSelectedDate(newDate);
    setDateError(null);
    if (!newDate) {
      setDateAvailability(null);
      return;
    }

    setIsCheckingDate(true);
    try {
      const res = await fetch(`/api/availability?date=${encodeURIComponent(newDate)}`, {
        cache: 'no-store',
      });
      const data = await res.json();
      if (!res.ok) {
        setDateAvailability(null);
        setDateError(data.error || 'Real availability data is currently unavailable.');
      } else {
        setDateAvailability(data.hallsAvailability || null);
      }
    } catch {
      setDateAvailability(null);
      setDateError('Unable to verify date availability. Please try again.');
    } finally {
      setIsCheckingDate(false);
    }
  }, []);

  React.useEffect(() => {
    if (initialDate && /^\d{4}-\d{2}-\d{2}$/.test(initialDate)) {
      Promise.resolve().then(() => handleDateChange(initialDate));
    }
  }, [initialDate, handleDateChange]);

  const matchesCapacity = (hallCapacity: number, range: string) => {
    switch (range) {
      case 'small':
        return hallCapacity <= 150;
      case 'medium':
        return hallCapacity > 150 && hallCapacity <= 600;
      case 'large':
        return hallCapacity > 600;
      default:
        return true;
    }
  };

  const toggleAmenity = (amenity: string) => {
    setSelectedAmenities((prev) =>
      prev.includes(amenity)
        ? prev.filter((a) => a !== amenity)
        : [...prev, amenity]
    );
  };

  const toggleAccessibilityNeed = (need: AccessibilityNeedKey) => {
    setSelectedAccessibilityNeeds((prev) =>
      prev.includes(need) ? prev.filter((n) => n !== need) : [...prev, need]
    );
  };

  const referencePoint = React.useMemo<GeoPoint | null>(() => {
    if (geoCoords) return geoCoords;
    if (locationInput.trim()) {
      return resolveLocationQueryCoordinates(locationInput);
    }
    if (selectedNeighborhood && selectedNeighborhood !== 'all') {
      return resolveLocationQueryCoordinates(selectedNeighborhood);
    }
    return null;
  }, [geoCoords, locationInput, selectedNeighborhood]);

  const handleUseMyLocation = () => {
    setGeoError(null);
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGeoError('Browser location is not supported on this device.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGeoCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setLocationInput('My Current Location');
        if (maxDistanceKm === 0) setMaxDistanceKm(25);
      },
      () => {
        setGeoError('Location permission denied or unavailable. Select a city/district instead.');
      },
      { enableHighAccuracy: false, timeout: 8000 }
    );
  };

  const resetFilters = () => {
    setSearch('');
    setCapacityRange('all');
    setMinGuests('');
    setSelectedNeighborhood('all');
    setSelectedAmenities([]);
    setAccessibleOnly(false);
    setSelectedAccessibilityNeeds([]);
    setSortBy('recommended');
    setSelectedDate('');
    setDateAvailability(null);
    setDateError(null);
    setLocationInput('');
    setGeoCoords(null);
    setGeoError(null);
    setMaxDistanceKm(0);
  };

  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams();
    if (selectedNeighborhood && selectedNeighborhood !== 'all') {
      params.set('district', selectedNeighborhood);
    }
    if (search.trim()) {
      params.set('q', search.trim());
    }
    if (selectedDate) {
      params.set('date', selectedDate);
    }
    if (capacityRange && capacityRange !== 'all') {
      params.set('capacity', capacityRange);
    }
    if (minGuests.trim() && Number(minGuests) > 0) {
      params.set('guests', String(Number(minGuests)));
    }
    if (selectedAmenities.length > 0) {
      params.set('amenities', selectedAmenities.join(','));
    }
    if (accessibleOnly) {
      params.set('accessible', '1');
    }
    if (selectedAccessibilityNeeds.length > 0) {
      params.set('accessibility', selectedAccessibilityNeeds.join(','));
    }
    if (sortBy && sortBy !== 'recommended') {
      params.set('sort', sortBy);
    }
    const qs = params.toString();
    const nextUrl = qs ? `${window.location.pathname}?${qs}` : window.location.pathname;
    window.history.replaceState(null, '', nextUrl);
  }, [
    selectedNeighborhood,
    search,
    selectedDate,
    capacityRange,
    minGuests,
    selectedAmenities,
    accessibleOnly,
    selectedAccessibilityNeeds,
    sortBy,
  ]);

  const filteredHalls = React.useMemo(() => {
    const guestThreshold = Number(minGuests);
    const filtered = initialHalls.filter((hall) => {
      if (search.trim()) {
        const q = search.toLowerCase().trim();
        const matchesName = hall.name.toLowerCase().includes(q);
        const matchesDesc = hall.description.toLowerCase().includes(q);
        const matchesLoc = hall.location.toLowerCase().includes(q);
        const matchesAddress = hall.address.toLowerCase().includes(q);
        const matchesDistrict = matchesDistrictFilter(hall, q);
        const matchesAmenity = hall.amenities.some((a) => a.toLowerCase().includes(q));

        if (!matchesName && !matchesDesc && !matchesLoc && !matchesAddress && !matchesDistrict && !matchesAmenity) {
          return false;
        }
      }

      if (!matchesCapacity(hall.capacity, capacityRange)) {
        return false;
      }

      if (!Number.isNaN(guestThreshold) && guestThreshold > 0 && hall.capacity < guestThreshold) {
        return false;
      }

      if (selectedNeighborhood !== 'all' && !matchesDistrictFilter(hall, selectedNeighborhood)) {
        return false;
      }

      if (accessibleOnly) {
        if (!matchesAccessibilityNeeds(hall, ['entrances'])) {
          return false;
        }
      }

      if (selectedAccessibilityNeeds.length > 0) {
        if (!matchesAccessibilityNeeds(hall, selectedAccessibilityNeeds)) {
          return false;
        }
      }

      if (selectedAmenities.length > 0) {
        const hasAllAmenities = selectedAmenities.every((selAmenity) =>
          hall.amenities.some((a) => a.toLowerCase().includes(selAmenity.toLowerCase()))
        );
        if (!hasAllAmenities) {
          return false;
        }
      }

      if (referencePoint && maxDistanceKm > 0) {
        const dist = calculateDistanceKm(referencePoint, getEffectiveHallCoordinates(hall));
        if (dist > maxDistanceKm) {
          return false;
        }
      }

      if (selectedDate && dateAvailability) {
        const info = dateAvailability[hall.id];
        if (!info || !info.hasAvailability) {
          return false;
        }
      }

      return true;
    });

    const getOperatingSpan = (h: Hall) => {
      const openH = parseInt(h.operatingHours?.open?.split(':')[0] || '8', 10);
      const closeH = parseInt(h.operatingHours?.close?.split(':')[0] || '22', 10);
      return Math.max(0, closeH - openH);
    };

    const sorted = [...filtered];
    switch (sortBy) {
      case 'price_asc':
        sorted.sort((a, b) => a.hourlyRate - b.hourlyRate);
        break;
      case 'price_desc':
        sorted.sort((a, b) => b.hourlyRate - a.hourlyRate);
        break;
      case 'capacity_desc':
        sorted.sort((a, b) => b.capacity - a.capacity);
        break;
      case 'capacity_asc':
        sorted.sort((a, b) => a.capacity - b.capacity);
        break;
      case 'availability':
        sorted.sort((a, b) => {
          if (selectedDate && dateAvailability) {
            const availA = dateAvailability[a.id]?.availableHours ?? -1;
            const availB = dateAvailability[b.id]?.availableHours ?? -1;
            if (availB !== availA) return availB - availA;
          }
          return getOperatingSpan(b) - getOperatingSpan(a);
        });
        break;
      default:
        break;
    }

    return sorted;
  }, [
    initialHalls,
    search,
    capacityRange,
    minGuests,
    selectedNeighborhood,
    accessibleOnly,
    selectedAccessibilityNeeds,
    selectedAmenities,
    referencePoint,
    maxDistanceKm,
    selectedDate,
    dateAvailability,
    sortBy,
  ]);

  const hasActiveFilters =
    search.trim() !== '' ||
    capacityRange !== 'all' ||
    (minGuests.trim() !== '' && Number(minGuests) > 0) ||
    selectedNeighborhood !== 'all' ||
    accessibleOnly ||
    selectedAccessibilityNeeds.length > 0 ||
    selectedAmenities.length > 0 ||
    selectedDate !== '' ||
    sortBy !== 'recommended';

  const keyAmenities = React.useMemo(() => {
    const preferred = [
      'Air-Conditioned',
      'Stage',
      'Wheelchair Accessible',
      'Sound System',
      'Parking',
      'Green Rooms',
      'Exhibition',
      'Canteen',
    ];
    if (availableAmenities.length === 0) return preferred;
    return preferred.filter((p) =>
      availableAmenities.some((a) => a.toLowerCase().includes(p.toLowerCase()))
    );
  }, [availableAmenities]);

  return (
    <div className="space-y-8">
      {/* Search & Filter Control Panel */}
      <div className="civic-card p-5 bg-white border border-[#E5DFD5]">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5 items-center">
          {/* Main Keyword Search */}
          <div className="md:col-span-4 relative">
            <Search className="w-4 h-4 text-[#8A8275] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search hall name, amenity, or address..."
              aria-label="Search halls by name, amenity, or address"
              className="w-full pl-9 pr-4 py-2 text-sm rounded-md border border-[#E5DFD5] bg-[#FBF9F5] placeholder:text-[#8A8275] focus:ring-1 focus:ring-[#1A3B2B] focus:border-[#1A3B2B]"
            />
          </div>

          {/* Date Availability Filter */}
          <div className="md:col-span-3 relative">
            <Calendar className="w-4 h-4 text-[#8A8275] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => handleDateChange(e.target.value)}
              aria-label="Filter by available event date"
              className="w-full pl-9 pr-3 py-2 text-sm rounded-md border border-[#E5DFD5] bg-[#FBF9F5] text-[#1C1917] focus:ring-1 focus:ring-[#1A3B2B] focus:border-[#1A3B2B]"
            />
          </div>

          {/* Capacity Dropdown */}
          <div className="md:col-span-2">
            <select
              value={capacityRange}
              onChange={(e) => setCapacityRange(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-md border border-[#E5DFD5] bg-[#FBF9F5] text-[#1C1917] focus:ring-1 focus:ring-[#1A3B2B] focus:border-[#1A3B2B]"
              aria-label="Filter by guest capacity"
            >
              <option value="all">Any Capacity</option>
              <option value="small">Up to 150</option>
              <option value="medium">151 – 600</option>
              <option value="large">600+ guests</option>
            </select>
          </div>

          {/* District / City Dropdown */}
          <div className="md:col-span-2 relative">
            <MapPin className="w-3.5 h-3.5 text-[#1A3B2B] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <select
              value={selectedNeighborhood}
              onChange={(e) => setSelectedNeighborhood(e.target.value)}
              className="w-full pl-7 pr-2 py-2 text-sm rounded-md border border-[#E5DFD5] bg-[#FBF9F5] text-[#1C1917] focus:ring-1 focus:ring-[#1A3B2B] focus:border-[#1A3B2B]"
              aria-label="Filter by district or city"
            >
              <option value="all">All Districts ({initialHalls.length})</option>
              {districtOptions.some((d) => d.isKarnataka) && (
                <optgroup label="Karnataka Districts">
                  {districtOptions
                    .filter((d) => d.isKarnataka)
                    .map((d) => (
                      <option key={d.value} value={d.value}>
                        {d.label} ({d.count})
                      </option>
                    ))}
                </optgroup>
              )}
              {districtOptions.some((d) => !d.isKarnataka) && (
                <optgroup label="Other Indian Cities">
                  {districtOptions
                    .filter((d) => !d.isKarnataka)
                    .map((d) => (
                      <option key={d.value} value={d.value}>
                        {d.label} ({d.count})
                      </option>
                    ))}
                </optgroup>
              )}
              {!districtOptions.some((d) => d.value === selectedNeighborhood) &&
                selectedNeighborhood !== 'all' && (
                  <option value={selectedNeighborhood}>{selectedNeighborhood}</option>
                )}
            </select>
          </div>

          {/* Reset Action */}
          <div className="md:col-span-1 flex justify-end">
            <button
              type="button"
              onClick={resetFilters}
              disabled={!hasActiveFilters}
              title="Reset all filters"
              aria-label="Reset all filters"
              className="p-2 text-[#615B52] hover:text-[#1C1917] hover:bg-[#F3EFE8] disabled:opacity-30 disabled:pointer-events-none rounded-md transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Secondary Controls: Exact Guest Count, Accessibility Toggle & Sort */}
        <div className="mt-3 grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
          <div className="sm:col-span-4 relative">
            <Users className="w-3.5 h-3.5 text-[#8A8275] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="number"
              min={1}
              max={5000}
              value={minGuests}
              onChange={(e) => setMinGuests(e.target.value)}
              placeholder="Min guest count (e.g. 200)"
              aria-label="Minimum guest count"
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-md border border-[#E5DFD5] bg-[#FBF9F5] text-[#1C1917] placeholder:text-[#8A8275] focus:ring-1 focus:ring-[#1A3B2B] focus:border-[#1A3B2B]"
            />
          </div>

          <div className="sm:col-span-4">
            <button
              type="button"
              onClick={() => setAccessibleOnly((prev) => !prev)}
              aria-pressed={accessibleOnly}
              className={`w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs rounded-md border transition-colors ${
                accessibleOnly
                  ? 'bg-[#1A3B2B] text-white border-[#1A3B2B] font-semibold'
                  : 'bg-[#FBF9F5] text-[#4D4841] border-[#E5DFD5] hover:border-[#1A3B2B]'
              }`}
            >
              <Accessibility className="w-3.5 h-3.5" />
              <span>Wheelchair / Step-Free Accessible</span>
            </button>
          </div>

          <div className="sm:col-span-4 relative">
            <ArrowUpDown className="w-3.5 h-3.5 text-[#8A8275] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as HallSortOption)}
              aria-label="Sort halls"
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-md border border-[#E5DFD5] bg-[#FBF9F5] text-[#1C1917] focus:ring-1 focus:ring-[#1A3B2B] focus:border-[#1A3B2B]"
            >
              <option value="recommended">Sort: Recommended</option>
              <option value="price_asc">Sort: Price (Low to High)</option>
              <option value="price_desc">Sort: Price (High to Low)</option>
              <option value="capacity_desc">Sort: Capacity (Largest First)</option>
              <option value="capacity_asc">Sort: Capacity (Smallest First)</option>
              <option value="availability">Sort: Most Availability</option>
            </select>
          </div>
        </div>

        {/* Date Filter Status */}
        {isCheckingDate && (
          <div className="mt-3 text-xs text-[#615B52] flex items-center gap-2">
            <div className="w-3.5 h-3.5 border-2 border-[#1A3B2B] border-t-transparent rounded-full animate-spin" />
            <span>Checking real-time hall availability for {selectedDate}...</span>
          </div>
        )}

        {dateError && (
          <div className="mt-3 p-2.5 rounded bg-[#FEF3F2] border border-[#FECDCA] text-xs text-[#B42318] flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{dateError}</span>
          </div>
        )}

        {/* Accessibility Needs Filter Chips */}
        <div className="mt-4 pt-3.5 border-t border-[#E5DFD5]">
          <div className="flex flex-col sm:flex-row sm:items-center gap-2">
            <span className="text-xs font-semibold text-[#8A8275] uppercase tracking-wider shrink-0 flex items-center gap-1">
              <Accessibility className="w-3.5 h-3.5 text-[#1A3B2B]" />
              <span>Accessibility Needs:</span>
            </span>
            <div className="flex flex-wrap gap-1.5">
              {ACCESSIBILITY_NEED_OPTIONS.map((opt) => {
                const isSelected = selectedAccessibilityNeeds.includes(opt.key);
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => toggleAccessibilityNeed(opt.key)}
                    aria-pressed={isSelected}
                    title={opt.description}
                    className={`inline-flex items-center text-xs px-2.5 py-1 rounded-full border transition-colors ${
                      isSelected
                        ? 'bg-[#1A3B2B] text-white border-[#1A3B2B] font-medium'
                        : 'bg-[#FBF9F5] text-[#4D4841] border-[#E5DFD5] hover:border-[#1A3B2B]/50 hover:text-[#1C1917]'
                    }`}
                  >
                    {isSelected && <Check className="w-3 h-3 mr-1" />}
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Amenity Filter Chips */}
        <div className="mt-4 pt-3.5 border-t border-[#E5DFD5]">
          <div className="flex flex-col sm:flex-row sm:items-center gap-2">
            <span className="text-xs font-semibold text-[#8A8275] uppercase tracking-wider shrink-0">
              Filter by Amenities:
            </span>
            <div className="flex flex-wrap gap-1.5">
              {keyAmenities.map((amenity) => {
                const isSelected = selectedAmenities.includes(amenity);
                return (
                  <button
                    key={amenity}
                    type="button"
                    onClick={() => toggleAmenity(amenity)}
                    aria-pressed={isSelected}
                    className={`inline-flex items-center text-xs px-2.5 py-1 rounded-full border transition-colors ${
                      isSelected
                        ? 'bg-[#1A3B2B] text-white border-[#1A3B2B] font-medium'
                        : 'bg-[#FBF9F5] text-[#615B52] border-[#E5DFD5] hover:border-[#CDC5B7] hover:text-[#1C1917]'
                    }`}
                  >
                    {isSelected && <Check className="w-3 h-3 mr-1" />}
                    {amenity}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Results Header */}
      <div className="flex items-center justify-between text-xs text-[#615B52] px-1">
        <span>
          Showing <strong className="text-[#1C1917]">{filteredHalls.length}</strong> of{' '}
          <strong>{initialHalls.length}</strong> active community facilities
          {selectedDate && !dateError && dateAvailability && (
            <span> with open slots on <strong>{selectedDate}</strong></span>
          )}
        </span>
        {hasActiveFilters && (
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                if (typeof window !== 'undefined' && navigator.clipboard) {
                  navigator.clipboard.writeText(window.location.href).then(() => {
                    setShareCopied(true);
                    setTimeout(() => setShareCopied(false), 2000);
                  });
                }
              }}
              className="inline-flex items-center gap-1 text-[#1A3B2B] hover:underline font-semibold"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>{shareCopied ? 'Link Copied!' : 'Share Search Link'}</span>
            </button>
            <button
              type="button"
              onClick={resetFilters}
              className="text-[#C85A32] hover:text-[#AF4924] font-semibold underline decoration-dotted"
            >
              Clear active filters
            </button>
          </div>
        )}

        {/* Location Search, Distance Filter & Map/List View Switcher */}
        <div className="pt-3 border-t border-[#E5DFD5] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 flex-1">
            <div className="relative min-w-[200px] flex-1 max-w-xs">
              <MapPin className="w-3.5 h-3.5 text-[#C85A32] absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                list="hall-location-anchors"
                type="text"
                value={locationInput}
                onChange={(e) => {
                  setGeoCoords(null);
                  setGeoError(null);
                  setLocationInput(e.target.value);
                }}
                placeholder="Search by city or area..."
                aria-label="Search by location"
                className="w-full h-9 pl-8 pr-2.5 rounded-md border border-[#E5DFD5] bg-[#FBF9F5] text-xs"
              />
              <datalist id="hall-location-anchors">
                {KNOWN_LOCATION_ANCHORS.map((a) => (
                  <option key={a.label} value={a.label} />
                ))}
              </datalist>
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleUseMyLocation}
              className="h-9 text-xs gap-1.5"
            >
              <LocateFixed className="w-3.5 h-3.5 text-[#1A3B2B]" />
              <span>Use My Location</span>
            </Button>

            {referencePoint && (
              <select
                aria-label="Filter by maximum distance"
                value={maxDistanceKm}
                onChange={(e) => setMaxDistanceKm(Number(e.target.value))}
                className="h-9 px-2.5 rounded-md border border-[#E5DFD5] bg-[#FBF9F5] text-xs"
              >
                <option value={0}>Any distance</option>
                <option value={5}>Within 5 km</option>
                <option value={10}>Within 10 km</option>
                <option value={25}>Within 25 km</option>
                <option value={50}>Within 50 km</option>
              </select>
            )}
          </div>

          <div className="flex items-center gap-1.5 self-start lg:self-auto">
            <Button
              type="button"
              size="sm"
              variant={viewMode === 'LIST' ? 'primary' : 'outline'}
              onClick={() => setViewMode('LIST')}
              className="h-9 text-xs gap-1.5"
            >
              <List className="w-3.5 h-3.5" />
              <span>List View</span>
            </Button>
            <Button
              type="button"
              size="sm"
              variant={viewMode === 'MAP' ? 'primary' : 'outline'}
              onClick={() => setViewMode('MAP')}
              className="h-9 text-xs gap-1.5"
            >
              <MapIcon className="w-3.5 h-3.5" />
              <span>Map View</span>
            </Button>
          </div>
        </div>
        {geoError && <p className="text-xs text-[#B42318]">{geoError}</p>}
      </div>

      {/* Hall Map or List Grid */}
      {viewMode === 'MAP' ? (
        <HallMapDiscovery
          halls={filteredHalls}
          referencePoint={referencePoint}
          availabilityByHallId={dateAvailability || undefined}
          selectedDate={selectedDate || undefined}
          onSwitchToList={() => setViewMode('LIST')}
        />
      ) : filteredHalls.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredHalls.map((hall) => (
            <HallCard
              key={hall.id}
              hall={hall}
              dateContext={
                selectedDate && dateAvailability?.[hall.id]
                  ? {
                      date: selectedDate,
                      availableHours: dateAvailability[hall.id].availableHours,
                    }
                  : undefined
              }
              isCompared={comparedHalls.some((h) => h.id === hall.id)}
              compareDisabled={comparedHalls.length >= 3}
              onToggleCompare={toggleCompareHall}
              isFavorite={favoriteIds.includes(hall.id)}
              onToggleFavorite={toggleFavoriteHall}
            />
          ))}
        </div>
      ) : (
        <div className="civic-card p-10 text-center bg-white border border-[#E5DFD5] space-y-4">
          <div className="w-12 h-12 rounded-full bg-[#F3EFE8] text-[#8A8275] flex items-center justify-center mx-auto">
            <Building2 className="w-6 h-6" />
          </div>
          <div className="space-y-1.5">
            <h3 className="text-base font-bold text-[#1C1917]">
              No Community Halls Match Your Filter Criteria
            </h3>
            <p className="text-xs text-[#615B52] max-w-md mx-auto leading-relaxed">
              Try loosening one of your active filters below — such as lowering the minimum guest
              count, picking another date, or clearing amenity restrictions.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2 max-w-lg mx-auto">
            {search.trim() && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="inline-flex items-center gap-1 text-[11px] px-2.5 py-1 rounded-full bg-[#FBF9F5] border border-[#E5DFD5] text-[#1C1917] hover:border-[#C85A32]"
              >
                <span>Search: &ldquo;{search.trim()}&rdquo;</span>
                <X className="w-3 h-3 text-[#C85A32]" />
              </button>
            )}
            {selectedNeighborhood !== 'all' && (
              <button
                type="button"
                onClick={() => setSelectedNeighborhood('all')}
                className="inline-flex items-center gap-1 text-[11px] px-2.5 py-1 rounded-full bg-[#FBF9F5] border border-[#E5DFD5] text-[#1C1917] hover:border-[#C85A32]"
              >
                <span>District: {selectedNeighborhood}</span>
                <X className="w-3 h-3 text-[#C85A32]" />
              </button>
            )}
            {minGuests.trim() && Number(minGuests) > 0 && (
              <button
                type="button"
                onClick={() => setMinGuests('')}
                className="inline-flex items-center gap-1 text-[11px] px-2.5 py-1 rounded-full bg-[#FBF9F5] border border-[#E5DFD5] text-[#1C1917] hover:border-[#C85A32]"
              >
                <span>Min Guests: {minGuests}</span>
                <X className="w-3 h-3 text-[#C85A32]" />
              </button>
            )}
            {accessibleOnly && (
              <button
                type="button"
                onClick={() => setAccessibleOnly(false)}
                className="inline-flex items-center gap-1 text-[11px] px-2.5 py-1 rounded-full bg-[#FBF9F5] border border-[#E5DFD5] text-[#1C1917] hover:border-[#C85A32]"
              >
                <span>Accessible Only</span>
                <X className="w-3 h-3 text-[#C85A32]" />
              </button>
            )}
            {selectedDate && (
              <button
                type="button"
                onClick={() => handleDateChange('')}
                className="inline-flex items-center gap-1 text-[11px] px-2.5 py-1 rounded-full bg-[#FBF9F5] border border-[#E5DFD5] text-[#1C1917] hover:border-[#C85A32]"
              >
                <span>Date: {selectedDate}</span>
                <X className="w-3 h-3 text-[#C85A32]" />
              </button>
            )}
            {selectedAmenities.map((a) => (
              <button
                key={a}
                type="button"
                onClick={() => toggleAmenity(a)}
                className="inline-flex items-center gap-1 text-[11px] px-2.5 py-1 rounded-full bg-[#FBF9F5] border border-[#E5DFD5] text-[#1C1917] hover:border-[#C85A32]"
              >
                <span>{a}</span>
                <X className="w-3 h-3 text-[#C85A32]" />
              </button>
            ))}
          </div>

          <Button variant="outline" size="sm" onClick={resetFilters} className="text-xs">
            Reset All Filters &amp; View All Halls
          </Button>
        </div>
      )}

      {/* Sticky Bottom Compare Bar */}
      {comparedHalls.length > 0 && (
        <div
          role="region"
          aria-label="Hall comparison bar"
          className="fixed bottom-4 left-1/2 -translate-x-1/2 z-30 w-[calc(100%-2rem)] max-w-4xl rounded-xl bg-[#18283E] text-white p-3.5 shadow-2xl border border-white/15 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#F4A688] shrink-0">
              <GitCompare className="w-4 h-4" />
              Compare ({comparedHalls.length}/3):
            </span>
            {comparedHalls.map((h) => (
              <span
                key={h.id}
                className="inline-flex items-center gap-1.5 text-[11px] bg-white/10 border border-white/15 px-2.5 py-1 rounded-full max-w-[180px]"
              >
                <span className="truncate">{h.name}</span>
                <button
                  type="button"
                  onClick={() => toggleCompareHall(h)}
                  aria-label={`Remove ${h.name} from comparison`}
                  className="hover:text-[#F4A688] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white rounded-full"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setComparedHalls([])}
              className="text-xs text-white/75 hover:text-white underline px-2 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white rounded"
            >
              Clear
            </button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() => setIsCompareOpen(true)}
              className="text-xs bg-[#C85A32] hover:bg-[#B24E2A] text-white border-0 gap-1.5"
            >
              <GitCompare className="w-3.5 h-3.5" />
              <span>Compare Halls ({comparedHalls.length})</span>
            </Button>
          </div>
        </div>
      )}

      <HallCompareModal
        halls={comparedHalls}
        isOpen={isCompareOpen}
        onClose={() => setIsCompareOpen(false)}
        onRemoveHall={(id) => setComparedHalls((prev) => prev.filter((h) => h.id !== id))}
        initialDate={selectedDate}
        initialDateAvailability={dateAvailability}
      />
    </div>
  );
}
