import { Metadata } from 'next';
import { Suspense } from 'react';
import { AccessibilityNeedKey } from '@/types';
import { getAllHallsSafe, getAllAmenities, getAllNeighborhoods } from '@/lib/services/hall-service';
import { HallFilterView } from '@/components/halls/hall-filter-view';
import { HallRecommender } from '@/components/halls/hall-recommender';
import { Landmark, AlertTriangle } from 'lucide-react';
import { DataSourceIndicator } from '@/components/ui/datasource-indicator';

export const metadata: Metadata = {
  title: 'Community Halls Directory | CivicSpaces',
  description:
    'Browse municipal community halls, filter by district, date, capacity, location, and amenities, and submit booking requests.',
};

export const instant = false;

interface HallsPageProps {
  searchParams: Promise<{
    district?: string;
    q?: string;
    date?: string;
    capacity?: string;
    guests?: string;
    amenities?: string;
    accessible?: string;
    accessibility?: string;
    sort?: string;
  }>;
}

const VALID_ACCESSIBILITY_NEEDS = new Set<AccessibilityNeedKey>([
  'entrances',
  'restrooms',
  'parking',
  'seating',
  'assistance',
]);

async function HallsDirectoryContent({ searchParams }: HallsPageProps) {
  const {
    district,
    q,
    date,
    capacity,
    guests,
    amenities: amenitiesParam,
    accessible,
    accessibility: accessibilityParam,
    sort,
  } = await searchParams;
  const { halls, dbError } = await getAllHallsSafe();
  const amenities = getAllAmenities(halls);
  const neighborhoods = getAllNeighborhoods(halls);

  if (dbError) {
    return (
      <div className="civic-card p-10 bg-white border border-[#FECDCA] text-center space-y-3">
        <AlertTriangle className="w-10 h-10 text-[#B42318] mx-auto" />
        <h2 className="text-lg font-bold text-[#1C1917]">
          Unable to Load Live Hall Listings
        </h2>
        <p className="text-xs text-[#615B52] max-w-lg mx-auto leading-relaxed">
          {dbError}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <HallRecommender
        availableAmenities={amenities}
        availableNeighborhoods={neighborhoods}
      />
      <HallFilterView
      initialHalls={halls}
      availableAmenities={amenities}
      availableNeighborhoods={neighborhoods}
      initialDistrict={district}
      initialSearch={q}
      initialDate={date}
      initialCapacity={capacity}
      initialGuests={guests}
      initialAmenities={
        amenitiesParam
          ? amenitiesParam
              .split(',')
              .map((a) => a.trim())
              .filter(Boolean)
          : []
      }
      initialAccessibleOnly={accessible === '1' || accessible === 'true'}
      initialAccessibilityNeeds={
        accessibilityParam
          ? (accessibilityParam
              .split(',')
              .map((a) => a.trim())
              .filter((a): a is AccessibilityNeedKey =>
                VALID_ACCESSIBILITY_NEEDS.has(a as AccessibilityNeedKey)
              ))
          : []
      }
      initialSort={sort}
    />
    </div>
  );
}

export default function HallsPage({ searchParams }: HallsPageProps) {
  return (
    <div className="py-10 md:py-14">
      <div className="civic-container space-y-8">
        <Suspense fallback={null}>
          <DataSourceIndicator />
        </Suspense>

        <div className="border-b border-[#E5DFD5] pb-8">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EBF3EE] text-[#1A3B2B] text-xs font-semibold mb-3 border border-[#C3D9CB]">
            <Landmark className="w-3.5 h-3.5" />
            <span>Public Facility Directory</span>
          </div>

          <h1 className="font-display text-3xl md:text-4xl font-semibold text-[#1C1917] tracking-tight mb-3">
            Municipal Community Halls
          </h1>

          <p className="text-sm md:text-base text-[#615B52] max-w-2xl leading-relaxed">
            Explore public halls and neighborhood gathering spaces across Karnataka and civic districts.
            Search by district, event date, guest capacity, and amenities to begin your reservation request.
          </p>
        </div>

        <Suspense
          fallback={
            <div className="py-12 text-center text-xs text-[#615B52]">
              Loading district directory and community halls...
            </div>
          }
        >
          <HallsDirectoryContent searchParams={searchParams} />
        </Suspense>
      </div>
    </div>
  );
}
