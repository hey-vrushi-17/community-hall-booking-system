'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { MapPin, Search, ArrowRight, ChevronDown, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DistrictOption, DISTRICT_ALIAS_MAP } from '@/lib/utils/districts';

export interface DistrictSearchBarProps {
  districts: DistrictOption[];
  totalVenues: number;
}

const POPULAR_KARNATAKA_DISTRICTS = [
  'Bengaluru',
  'Mysuru',
  'Mangaluru',
  'Hubballi',
  'Belagavi',
  'Kalaburagi',
  'Shivamogga',
  'Tumakuru',
  'Udupi',
  'Vijayapura',
];

export function DistrictSearchBar({ districts, totalVenues }: DistrictSearchBarProps) {
  const router = useRouter();
  const containerRef = React.useRef<HTMLDivElement>(null);
  const [query, setQuery] = React.useState('');
  const [selectedDistrict, setSelectedDistrict] = React.useState('');
  const [isOpen, setIsOpen] = React.useState(false);

  React.useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const filteredDistricts = React.useMemo(() => {
    const q = query.toLowerCase().trim();
    if (!q) return districts;

    const aliasTargets = Object.entries(DISTRICT_ALIAS_MAP)
      .filter(([alias]) => alias.includes(q))
      .flatMap(([, targets]) => targets.map((t) => t.toLowerCase()));

    return districts.filter(
      (d) =>
        d.value.toLowerCase().includes(q) ||
        d.label.toLowerCase().includes(q) ||
        aliasTargets.includes(d.value.toLowerCase())
    );
  }, [districts, query]);

  const karnatakaDistricts = React.useMemo(
    () => filteredDistricts.filter((d) => d.isKarnataka),
    [filteredDistricts]
  );
  const otherCities = React.useMemo(
    () => filteredDistricts.filter((d) => !d.isKarnataka),
    [filteredDistricts]
  );

  const navigateToDistrict = (districtValue: string) => {
    setIsOpen(false);
    router.push(`/halls?district=${encodeURIComponent(districtValue)}`);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setIsOpen(false);

    if (selectedDistrict) {
      router.push(`/halls?district=${encodeURIComponent(selectedDistrict)}`);
      return;
    }

    const typed = query.trim();
    if (!typed) {
      router.push('/halls');
      return;
    }

    const exactMatch = districts.find(
      (d) =>
        d.value.toLowerCase() === typed.toLowerCase() ||
        d.label.toLowerCase() === typed.toLowerCase()
    );
    if (exactMatch) {
      router.push(`/halls?district=${encodeURIComponent(exactMatch.value)}`);
      return;
    }

    const aliasTargets = DISTRICT_ALIAS_MAP[typed.toLowerCase()];
    if (aliasTargets && aliasTargets.length === 1) {
      router.push(`/halls?district=${encodeURIComponent(aliasTargets[0])}`);
      return;
    }

    router.push(`/halls?q=${encodeURIComponent(typed)}`);
  };

  return (
    <section className="civic-container">
      <div className="civic-card bg-white border border-[#E5DFD5] p-6 sm:p-8 rounded-2xl shadow-sm space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-[#C85A32] mb-1">
              <MapPin className="w-3.5 h-3.5" />
              <span>Search by District</span>
            </div>
            <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#1C1917] tracking-tight">
              Find Community Halls in Your District
            </h2>
          </div>
          <Link
            href="/halls"
            className="text-xs font-semibold text-[#1A3B2B] hover:underline inline-flex items-center gap-1 self-start sm:self-center"
          >
            <span>Browse all {totalVenues} venues</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-3">
          {/* Single Unified District Search & Selector */}
          <div ref={containerRef} className="relative flex-1">
            <MapPin className="w-4 h-4 text-[#1A3B2B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              role="combobox"
              aria-expanded={isOpen}
              aria-controls="district-combobox-list"
              aria-label="Search or select a district"
              value={query}
              onFocus={() => setIsOpen(true)}
              onChange={(e) => {
                setQuery(e.target.value);
                setSelectedDistrict('');
                setIsOpen(true);
              }}
              placeholder="Search or select district (e.g. Mysuru, Bengaluru, Dakshina Kannada, Kodagu)..."
              className="w-full pl-9 pr-16 py-2.5 text-sm rounded-lg border border-[#E5DFD5] bg-[#FBF9F5] text-[#1C1917] placeholder:text-[#8A8275] focus:ring-2 focus:ring-[#1A3B2B]/25 focus:border-[#1A3B2B]"
            />
            <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setSelectedDistrict('');
                    setIsOpen(true);
                  }}
                  aria-label="Clear district search"
                  className="p-1 text-[#8A8275] hover:text-[#1C1917] rounded"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsOpen((prev) => !prev)}
                aria-label="Toggle district list"
                className="p-1 text-[#615B52] hover:text-[#1C1917] rounded"
              >
                <ChevronDown className={`w-4 h-4 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
              </button>
            </div>

            {isOpen && (
              <div
                id="district-combobox-list"
                role="listbox"
                className="absolute left-0 right-0 mt-1.5 max-h-72 overflow-y-auto rounded-xl border border-[#E5DFD5] bg-white shadow-lg z-30 py-1.5"
              >
                {filteredDistricts.length === 0 ? (
                  <div className="px-4 py-3 text-xs text-[#615B52]">
                    No matching districts. Press Find Halls to search all venues for &ldquo;{query}&rdquo;.
                  </div>
                ) : (
                  <>
                    {karnatakaDistricts.length > 0 && (
                      <div>
                        <div className="px-3.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-[#8A8275] bg-[#FBF9F5]">
                          Karnataka Districts
                        </div>
                        {karnatakaDistricts.map((d) => (
                          <button
                            key={d.value}
                            type="button"
                            role="option"
                            aria-selected={selectedDistrict === d.value}
                            onClick={() => {
                              setQuery(d.label);
                              setSelectedDistrict(d.value);
                              navigateToDistrict(d.value);
                            }}
                            className="w-full text-left px-3.5 py-2 text-sm text-[#1C1917] hover:bg-[#EBF3EE] hover:text-[#1A3B2B] flex items-center justify-between transition-colors"
                          >
                            <span>{d.label}</span>
                            <span className="text-xs font-medium text-[#615B52]">
                              {d.count} {d.count === 1 ? 'hall' : 'halls'}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                    {otherCities.length > 0 && (
                      <div>
                        <div className="px-3.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-[#8A8275] bg-[#FBF9F5] border-t border-[#E5DFD5]">
                          Other Indian Cities
                        </div>
                        {otherCities.map((d) => (
                          <button
                            key={d.value}
                            type="button"
                            role="option"
                            aria-selected={selectedDistrict === d.value}
                            onClick={() => {
                              setQuery(d.label);
                              setSelectedDistrict(d.value);
                              navigateToDistrict(d.value);
                            }}
                            className="w-full text-left px-3.5 py-2 text-sm text-[#1C1917] hover:bg-[#EBF3EE] hover:text-[#1A3B2B] flex items-center justify-between transition-colors"
                          >
                            <span>{d.label}</span>
                            <span className="text-xs font-medium text-[#615B52]">
                              {d.count} {d.count === 1 ? 'hall' : 'halls'}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
          </div>

          <Button
            type="submit"
            variant="primary"
            className="sm:w-auto min-h-[42px] px-6 gap-1.5 text-sm font-semibold shrink-0"
          >
            <Search className="w-4 h-4" />
            <span>Find Halls</span>
          </Button>
        </form>

        {/* Quick-Pick Karnataka Districts */}
        <div className="pt-1 flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#8A8275] mr-1">
            Popular Districts:
          </span>
          {POPULAR_KARNATAKA_DISTRICTS.filter((name) =>
            districts.some((d) => d.value === name)
          ).map((district) => (
            <Link
              key={district}
              href={`/halls?district=${encodeURIComponent(district)}`}
              className="text-xs px-2.5 py-1 rounded-full bg-[#EBF3EE] text-[#1A3B2B] hover:bg-[#1A3B2B] hover:text-white border border-[#C3D9CB] transition-colors font-medium"
            >
              {district}
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
