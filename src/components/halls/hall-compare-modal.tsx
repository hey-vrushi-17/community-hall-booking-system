'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  X,
  Users,
  Clock,
  CheckCircle2,
  Accessibility,
  Calendar,
  MapPin,
  ArrowRight,
} from 'lucide-react';
import { Hall } from '@/types';
import { Modal } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';
import { getAppTodayDateString } from '@/lib/utils/timezone';

interface HallCompareModalProps {
  halls: Hall[];
  isOpen: boolean;
  onClose: () => void;
  onRemoveHall: (hallId: string) => void;
  initialDate?: string;
  initialDateAvailability?: Record<string, { availableHours: number; totalHours: number; hasAvailability: boolean }> | null;
}

function getAccessibilitySummary(hall: Hall): string[] {
  const matches = hall.amenities.filter((a) =>
    /wheelchair|accessible|ramp|lift|elevator|step-free/i.test(a)
  );
  return matches.length > 0
    ? matches
    : ['Standard ground-level / municipal access (verify specific needs with desk)'];
}

export function HallCompareModal({
  halls,
  isOpen,
  onClose,
  onRemoveHall,
  initialDate = '',
  initialDateAvailability = null,
}: HallCompareModalProps) {
  const [compareDate, setCompareDate] = React.useState(initialDate || getAppTodayDateString());
  const [availabilityMap, setAvailabilityMap] = React.useState<
    Record<string, { availableHours: number; totalHours: number; hasAvailability: boolean }>
  >({});
  const [isLoadingAvail, setIsLoadingAvail] = React.useState(false);

  React.useEffect(() => {
    if (initialDate) {
      setCompareDate(initialDate);
    }
  }, [initialDate]);

  React.useEffect(() => {
    if (!isOpen || halls.length === 0 || !compareDate) return;

    if (initialDate && compareDate === initialDate && initialDateAvailability) {
      const seeded: Record<string, { availableHours: number; totalHours: number; hasAvailability: boolean }> = {};
      for (const h of halls) {
        if (initialDateAvailability[h.id]) {
          seeded[h.id] = initialDateAvailability[h.id];
        }
      }
      if (Object.keys(seeded).length === halls.length) {
        setAvailabilityMap(seeded);
        return;
      }
    }

    let active = true;
    setIsLoadingAvail(true);
    Promise.all(
      halls.map(async (h) => {
        try {
          const res = await fetch(
            `/api/availability?hallId=${encodeURIComponent(h.id)}&date=${encodeURIComponent(compareDate)}`,
            { cache: 'no-store' }
          );
          if (!res.ok) return [h.id, null] as const;
          const data = await res.json();
          const slots: Array<{ isAvailable: boolean }> = data.schedule || [];
          const availableHours = slots.filter((s) => s.isAvailable).length;
          return [
            h.id,
            {
              availableHours,
              totalHours: slots.length,
              hasAvailability: availableHours > 0,
            },
          ] as const;
        } catch {
          return [h.id, null] as const;
        }
      })
    )
      .then((entries) => {
        if (!active) return;
        const next: Record<string, { availableHours: number; totalHours: number; hasAvailability: boolean }> = {};
        for (const [id, val] of entries) {
          if (val) next[id] = val;
        }
        setAvailabilityMap(next);
      })
      .finally(() => {
        if (active) setIsLoadingAvail(false);
      });

    return () => {
      active = false;
    };
  }, [isOpen, halls, compareDate, initialDate, initialDateAvailability]);

  if (!isOpen || halls.length === 0) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Compare Community Halls (${halls.length} of 3)`}
      description="Side-by-side comparison of pricing, capacity, amenities, accessibility, operating hours, and live availability."
      maxWidth="4xl"
    >
      <div className="space-y-5">
        {/* Date picker for live availability comparison */}
        <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-lg bg-[#FBF9F5] border border-[#E5DFD5]">
          <div className="flex items-center gap-2 text-xs text-[#1C1917]">
            <Calendar className="w-4 h-4 text-[#1A3B2B]" />
            <label htmlFor="compare-availability-date" className="font-semibold">
              Check Availability for Date:
            </label>
          </div>
          <div className="flex items-center gap-2">
            <input
              id="compare-availability-date"
              type="date"
              value={compareDate}
              onChange={(e) => setCompareDate(e.target.value)}
              className="text-xs px-2.5 py-1.5 rounded-md border border-[#E5DFD5] bg-white text-[#1C1917] focus:outline-none focus:ring-2 focus:ring-[#1A3B2B]"
            />
            {isLoadingAvail && (
              <span className="text-[11px] text-[#615B52]">Checking…</span>
            )}
          </div>
        </div>

        {/* Desktop / Tablet Comparison Table */}
        <div
          className="hidden md:block overflow-x-auto rounded-lg border border-[#E5DFD5] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1A3B2B]"
          tabIndex={0}
          aria-label="Scrollable hall comparison table"
        >
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#FBF9F5] border-b border-[#E5DFD5]">
                <th scope="col" className="p-3.5 font-bold text-[#615B52] uppercase tracking-wider w-40">
                  Feature
                </th>
                {halls.map((hall) => (
                  <th key={hall.id} scope="col" className="p-3.5 align-top min-w-[200px]">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <Link
                          href={`/halls/${hall.slug}`}
                          className="font-bold text-sm text-[#1C1917] hover:text-[#1A3B2B] hover:underline"
                        >
                          {hall.name}
                        </Link>
                        <div className="flex items-center gap-1 text-[11px] font-normal text-[#615B52] mt-0.5">
                          <MapPin className="w-3 h-3 text-[#C85A32] shrink-0" />
                          <span>{hall.neighborhood}</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onRemoveHall(hall.id)}
                        aria-label={`Remove ${hall.name} from comparison`}
                        className="p-1 rounded text-[#8A8275] hover:text-[#B42318] hover:bg-[#FEF3F2] focus-visible:ring-2 focus-visible:ring-[#1A3B2B]"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5DFD5] bg-white">
              <tr>
                <th scope="row" className="p-3.5 font-semibold text-[#1C1917] bg-[#FBF9F5]/60">
                  Price
                </th>
                {halls.map((hall) => (
                  <td key={hall.id} className="p-3.5">
                    <span className="text-base font-bold text-[#1A3B2B]">
                      ₹{hall.hourlyRate.toLocaleString('en-IN')}
                    </span>
                    <span className="text-[#615B52]"> / hr</span>
                  </td>
                ))}
              </tr>

              <tr>
                <th scope="row" className="p-3.5 font-semibold text-[#1C1917] bg-[#FBF9F5]/60">
                  Capacity
                </th>
                {halls.map((hall) => (
                  <td key={hall.id} className="p-3.5 font-medium text-[#1C1917]">
                    <span className="inline-flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5 text-[#1A3B2B]" />
                      {hall.capacity} guests
                    </span>
                  </td>
                ))}
              </tr>

              <tr>
                <th scope="row" className="p-3.5 font-semibold text-[#1C1917] bg-[#FBF9F5]/60">
                  Operating Hours
                </th>
                {halls.map((hall) => (
                  <td key={hall.id} className="p-3.5 text-[#4D4841]">
                    <div className="inline-flex items-center gap-1.5 font-medium text-[#1C1917]">
                      <Clock className="w-3.5 h-3.5 text-[#1A3B2B]" />
                      <span>
                        {hall.operatingHours.open} – {hall.operatingHours.close}
                      </span>
                    </div>
                    <div className="text-[11px] text-[#8A8275] mt-0.5">
                      {hall.operatingHours.days}
                    </div>
                  </td>
                ))}
              </tr>

              <tr>
                <th scope="row" className="p-3.5 font-semibold text-[#1C1917] bg-[#FBF9F5]/60">
                  Availability ({compareDate})
                </th>
                {halls.map((hall) => {
                  const avail = availabilityMap[hall.id];
                  return (
                    <td key={hall.id} className="p-3.5">
                      {isLoadingAvail && !avail ? (
                        <span className="text-[#8A8275]">Checking…</span>
                      ) : avail ? (
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                            avail.hasAvailability
                              ? 'bg-[#EBF3EE] text-[#1A3B2B]'
                              : 'bg-[#FEF3F2] text-[#B42318]'
                          }`}
                        >
                          {avail.hasAvailability
                            ? `${avail.availableHours} / ${avail.totalHours} hrs open`
                            : 'Fully booked / closed'}
                        </span>
                      ) : (
                        <span className="text-[#8A8275]">Check hall page</span>
                      )}
                    </td>
                  );
                })}
              </tr>

              <tr>
                <th scope="row" className="p-3.5 font-semibold text-[#1C1917] bg-[#FBF9F5]/60 align-top">
                  Accessibility
                </th>
                {halls.map((hall) => (
                  <td key={hall.id} className="p-3.5 align-top">
                    <ul className="space-y-1 text-[11px] text-[#4D4841]">
                      {getAccessibilitySummary(hall).map((item, i) => (
                        <li key={i} className="flex items-start gap-1.5">
                          <Accessibility className="w-3.5 h-3.5 text-[#1A3B2B] shrink-0 mt-0.5" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </td>
                ))}
              </tr>

              <tr>
                <th scope="row" className="p-3.5 font-semibold text-[#1C1917] bg-[#FBF9F5]/60 align-top">
                  Amenities
                </th>
                {halls.map((hall) => (
                  <td key={hall.id} className="p-3.5 align-top">
                    <ul className="space-y-1 text-[11px] text-[#4D4841]">
                      {hall.amenities.map((a, i) => (
                        <li key={i} className="flex items-start gap-1.5">
                          <CheckCircle2 className="w-3 h-3 text-[#1A3B2B] shrink-0 mt-0.5" />
                          <span>{a}</span>
                        </li>
                      ))}
                    </ul>
                  </td>
                ))}
              </tr>

              <tr>
                <th scope="row" className="p-3.5 font-semibold text-[#1C1917] bg-[#FBF9F5]/60">
                  Book / Details
                </th>
                {halls.map((hall) => (
                  <td key={hall.id} className="p-3.5">
                    <Link href={`/halls/${hall.slug}?date=${encodeURIComponent(compareDate)}`}>
                      <Button variant="primary" size="sm" className="w-full text-xs gap-1.5">
                        <span>View &amp; Book</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Button>
                    </Link>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>

        {/* Mobile Stacked Comparison Cards */}
        <div className="md:hidden space-y-4">
          {halls.map((hall) => {
            const avail = availabilityMap[hall.id];
            return (
              <div
                key={hall.id}
                className="rounded-xl border border-[#E5DFD5] bg-white p-4 space-y-3 text-xs"
              >
                <div className="flex items-start justify-between gap-2 border-b border-[#E5DFD5] pb-2.5">
                  <div>
                    <Link
                      href={`/halls/${hall.slug}`}
                      className="font-bold text-sm text-[#1C1917] hover:underline"
                    >
                      {hall.name}
                    </Link>
                    <div className="text-[11px] text-[#615B52]">
                      {hall.location} • {hall.neighborhood}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRemoveHall(hall.id)}
                    aria-label={`Remove ${hall.name} from comparison`}
                    className="p-1 rounded text-[#8A8275] hover:text-[#B42318]"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <dl className="grid grid-cols-2 gap-2.5">
                  <div>
                    <dt className="text-[10px] uppercase font-semibold text-[#8A8275]">Price</dt>
                    <dd className="font-bold text-[#1A3B2B]">₹{hall.hourlyRate.toLocaleString('en-IN')}/hr</dd>
                  </div>
                  <div>
                    <dt className="text-[10px] uppercase font-semibold text-[#8A8275]">Capacity</dt>
                    <dd className="font-semibold text-[#1C1917]">{hall.capacity} guests</dd>
                  </div>
                  <div>
                    <dt className="text-[10px] uppercase font-semibold text-[#8A8275]">Hours</dt>
                    <dd className="text-[#4D4841]">
                      {hall.operatingHours.open} – {hall.operatingHours.close}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[10px] uppercase font-semibold text-[#8A8275]">Availability</dt>
                    <dd className="font-semibold text-[#1A3B2B]">
                      {avail
                        ? avail.hasAvailability
                          ? `${avail.availableHours}/${avail.totalHours} hrs open`
                          : 'Unavailable'
                        : isLoadingAvail
                        ? 'Checking…'
                        : '—'}
                    </dd>
                  </div>
                </dl>

                <div>
                  <span className="text-[10px] uppercase font-semibold text-[#8A8275] block mb-1">
                    Accessibility
                  </span>
                  <p className="text-[11px] text-[#4D4841]">
                    {getAccessibilitySummary(hall).join(', ')}
                  </p>
                </div>

                <div>
                  <span className="text-[10px] uppercase font-semibold text-[#8A8275] block mb-1">
                    Amenities
                  </span>
                  <p className="text-[11px] text-[#4D4841]">{hall.amenities.join(' • ')}</p>
                </div>

                <Link href={`/halls/${hall.slug}?date=${encodeURIComponent(compareDate)}`} className="block">
                  <Button variant="primary" size="sm" className="w-full text-xs gap-1.5">
                    <span>View &amp; Book</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Button>
                </Link>
              </div>
            );
          })}
        </div>
      </div>
    </Modal>
  );
}
