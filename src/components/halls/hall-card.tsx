import * as React from 'react';
import Link from 'next/link';
import { Users, MapPin, CheckCircle, ArrowRight, Clock, CalendarCheck, Navigation, GitCompare, Heart } from 'lucide-react';
import { Hall } from '@/types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

export interface HallCardProps {
  hall: Hall;
  dateContext?: {
    date: string;
    availableHours: number;
  };
  isCompared?: boolean;
  compareDisabled?: boolean;
  onToggleCompare?: (hall: Hall) => void;
  isFavorite?: boolean;
  onToggleFavorite?: (hall: Hall) => void;
}

export function HallCard({
  hall,
  dateContext,
  isCompared = false,
  compareDisabled = false,
  onToggleCompare,
  isFavorite = false,
  onToggleFavorite,
}: HallCardProps) {
  const primaryImage = hall.images[0] || {
    url: 'https://images.unsplash.com/photo-1519167758481-83f550bb49b3?auto=format&fit=crop&w=1200&q=80',
    alt: hall.name,
  };

  const googleMapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${hall.name}, ${hall.address}`)}`;

  return (
    <article className="civic-card relative flex flex-col h-full overflow-hidden group border border-[#E5DFD5] hover:border-[#1A3B2B]/35 hover:shadow-xl hover:-translate-y-1 transition-all duration-300 rounded-2xl">
      <div className="relative aspect-16/10 w-full overflow-hidden bg-[#EAE4DB] rounded-t-2xl">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={primaryImage.url}
          alt={primaryImage.alt || hall.name}
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
          loading="lazy"
        />
        {/* Gradient overlay on hover */}
        <div className="absolute inset-0 bg-gradient-to-t from-[#0D1F14]/60 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />

        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
          <Badge variant="default" className="bg-white/95 text-[#1C1917] backdrop-blur-sm font-semibold shadow-sm border-0">
            <Users className="w-3 h-3 mr-1 text-[#1A3B2B]" />
            Cap. {hall.capacity}
          </Badge>
          {hall.featured && (
            <Badge variant="success" className="shadow-sm font-medium border-0">
              ★ Featured
            </Badge>
          )}
        </div>
        {onToggleFavorite && (
          <button
            type="button"
            onClick={() => onToggleFavorite(hall)}
            aria-pressed={isFavorite}
            aria-label={isFavorite ? `Remove ${hall.name} from favorites` : `Save ${hall.name} to favorites`}
            title={isFavorite ? 'Remove from favorites' : 'Save to favorites'}
            className={`absolute top-3 right-3 z-10 w-8 h-8 rounded-full flex items-center justify-center backdrop-blur-sm shadow-sm border transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1A3B2B] ${
              isFavorite
                ? 'bg-[#B42318] text-white border-[#B42318]'
                : 'bg-white/95 text-[#615B52] border-white/60 hover:text-[#B42318]'
            }`}
          >
            <Heart className={`w-4 h-4 ${isFavorite ? 'fill-current' : ''}`} />
          </button>
        )}
        {/* Rate badge — always visible, pops on hover */}
        <div className="absolute bottom-3 right-3">
          <span className="bg-[#1A3B2B] text-[#9DD4AE] text-xs px-3 py-1.5 rounded-full backdrop-blur-sm font-bold shadow-md tracking-tight">
            ₹{hall.hourlyRate}<span className="font-normal text-[#9DD4AE]/80">/hr</span>
          </span>
        </div>
      </div>

      <div className="p-5 flex-1 flex flex-col">
        <div className="flex items-center justify-between gap-2 text-xs text-[#615B52] mb-1">
          <div className="flex items-center gap-1.5 min-w-0">
            <MapPin className="w-3.5 h-3.5 text-[#C85A32] shrink-0" />
            <span className="truncate">{hall.location}</span>
            <span>•</span>
            <span className="shrink-0">{hall.neighborhood}</span>
          </div>
          <a
            href={googleMapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            title={`View ${hall.name} on Google Maps`}
            className="relative z-10 inline-flex items-center gap-1 text-[11px] font-semibold text-[#1A3B2B] hover:underline shrink-0"
          >
            <Navigation className="w-3 h-3" />
            <span>Map</span>
          </a>
        </div>

        <p className="text-[11px] text-[#8A8275] truncate mb-2">
          {hall.address}
        </p>

        <h3 className="font-display text-lg font-semibold text-[#1C1917] tracking-tight group-hover:text-[#1A3B2B] transition-colors mb-2 leading-snug">
          <Link href={`/halls/${hall.slug}`} className="focus:outline-none after:absolute after:inset-0">
            {hall.name}
          </Link>
        </h3>

        <p className="text-xs text-[#615B52] line-clamp-2 leading-relaxed mb-4 flex-1">
          {hall.tagline || hall.description}
        </p>

        {dateContext && (
          <div className="mb-3 px-2.5 py-1.5 rounded bg-[#EBF3EE] border border-[#CDE3D5] text-[11px] font-medium text-[#1A3B2B] flex items-center gap-1.5">
            <CalendarCheck className="w-3.5 h-3.5 shrink-0" />
            <span>
              {dateContext.availableHours} open hrs on {dateContext.date}
            </span>
          </div>
        )}

        <div className="border-t border-[#E5DFD5] pt-3.5 mb-4">
          <div className="text-[11px] font-semibold text-[#8A8275] uppercase tracking-wider mb-2">
            Key Amenities
          </div>
          <div className="flex flex-wrap gap-1.5">
            {hall.amenities.slice(0, 3).map((amenity, idx) => (
              <span
                key={idx}
                className="inline-flex items-center text-[11px] px-2 py-0.5 rounded bg-[#F3EFE8] text-[#4D4841]"
              >
                <CheckCircle className="w-2.5 h-2.5 mr-1 text-[#1A3B2B]" />
                {amenity}
              </span>
            ))}
            {hall.amenities.length > 3 && (
              <span className="text-[11px] text-[#8A8275] self-center pl-1">
                +{hall.amenities.length - 3} more
              </span>
            )}
          </div>
        </div>

        <div className="pt-2 flex items-center justify-between gap-2 border-t border-[#E5DFD5]">
          <div className="flex items-center text-xs text-[#615B52]">
            <Clock className="w-3.5 h-3.5 mr-1 text-[#8A8275]" />
            <span>{hall.operatingHours.open} – {hall.operatingHours.close}</span>
          </div>

          <div className="flex items-center gap-1.5 relative z-10">
            {onToggleCompare && (
              <button
                type="button"
                onClick={() => onToggleCompare(hall)}
                disabled={compareDisabled && !isCompared}
                aria-pressed={isCompared}
                aria-label={
                  isCompared
                    ? `Remove ${hall.name} from comparison`
                    : `Select ${hall.name} to compare`
                }
                title={
                  compareDisabled && !isCompared
                    ? 'Maximum 3 halls can be compared'
                    : isCompared
                    ? 'Remove from comparison'
                    : 'Compare this hall'
                }
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1A3B2B] disabled:opacity-40 disabled:cursor-not-allowed ${
                  isCompared
                    ? 'bg-[#1A3B2B] text-white border-[#1A3B2B]'
                    : 'bg-[#FBF9F5] text-[#4D4841] border-[#E5DFD5] hover:border-[#1A3B2B] hover:text-[#1A3B2B]'
                }`}
              >
                <GitCompare className="w-3 h-3" />
                <span>{isCompared ? 'Selected' : 'Compare'}</span>
              </button>
            )}

            <Link href={dateContext ? `/halls/${hall.slug}?date=${dateContext.date}` : `/halls/${hall.slug}`}>
              <Button variant="outline" size="sm" className="gap-1.5 text-xs group-hover:bg-[#1A3B2B] group-hover:text-white group-hover:border-[#1A3B2B] transition-all duration-200">
                <span>View Details</span>
                <ArrowRight className="w-3 h-3 transition-transform group-hover:translate-x-0.5" />
              </Button>
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}
