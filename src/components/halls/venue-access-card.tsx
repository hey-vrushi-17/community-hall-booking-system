'use client';

import * as React from 'react';
import Link from 'next/link';
import { KeyRound, MapPin, Clock, PhoneCall, Mail, ShieldCheck, Lock } from 'lucide-react';
import { BookingStatus, BookingVenueAccessPayload } from '@/types';
import { formatTimeInAppTz, getTimezoneLabel } from '@/lib/utils/timezone';

interface VenueAccessCardProps {
  bookingId: string;
  bookingStatus: BookingStatus;
}

export function VenueAccessCard({ bookingId, bookingStatus }: VenueAccessCardProps) {
  const [access, setAccess] = React.useState<BookingVenueAccessPayload | null>(null);
  const [isRestricted, setIsRestricted] = React.useState(false);
  const [loadedBookingId, setLoadedBookingId] = React.useState<string | null>(null);
  const tzLabel = getTimezoneLabel();

  const isLoading = bookingStatus === 'APPROVED' && loadedBookingId !== bookingId;

  React.useEffect(() => {
    if (bookingStatus !== 'APPROVED') {
      return;
    }

    let active = true;

    fetch(`/api/bookings/${encodeURIComponent(bookingId)}/access`, {
      cache: 'no-store',
    })
      .then(async (res) => {
        if (!active) return;
        if (res.status === 401 || res.status === 403) {
          setIsRestricted(true);
          setAccess(null);
          return;
        }
        if (!res.ok) {
          setAccess(null);
          return;
        }
        const data = await res.json().catch(() => null);
        if (active && data?.access) {
          setAccess(data.access);
          setIsRestricted(false);
        }
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) setLoadedBookingId(bookingId);
      });

    return () => {
      active = false;
    };
  }, [bookingId, bookingStatus]);

  if (bookingStatus !== 'APPROVED') {
    return null;
  }

  if (isLoading) {
    return (
      <div className="p-4 rounded-xl bg-[#FBF9F5] border border-[#E5DFD5] text-xs text-[#615B52]">
        Loading venue access instructions...
      </div>
    );
  }

  if (isRestricted) {
    return (
      <div className="p-4 rounded-xl bg-[#FBF9F5] border border-[#E5DFD5] flex items-start gap-3">
        <Lock className="w-4 h-4 text-[#C85A32] shrink-0 mt-0.5" />
        <div className="space-y-1.5 text-xs">
          <p className="font-bold text-[#1C1917]">
            Venue Access Instructions Restricted to Booker
          </p>
          <p className="text-[#615B52] leading-relaxed">
            Hall-specific arrival details, entry instructions, setup times, and staff contact are
            private to the approved booker. Sign in with the account or email used for this booking
            to view access details.
          </p>
          <div className="flex flex-wrap gap-3 pt-1">
            <Link
              href="/login"
              className="font-semibold text-[#1A3B2B] hover:underline"
            >
              Sign In to Citizen Portal →
            </Link>
            <Link
              href="/my-requests"
              className="font-semibold text-[#615B52] hover:text-[#1C1917] hover:underline"
            >
              Open My Booking Requests
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!access) {
    return null;
  }

  const { instructions } = access;

  return (
    <div className="p-4 sm:p-5 rounded-xl bg-[#EBF3EE]/60 border border-[#C6DFCE] space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#C6DFCE] pb-3">
        <div className="flex items-center gap-2">
          <KeyRound className="w-4 h-4 text-[#1A3B2B]" />
          <h4 className="text-sm font-bold text-[#1C1917]">
            Venue Access &amp; Arrival Instructions
          </h4>
        </div>
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white border border-[#C6DFCE] text-[11px] font-semibold text-[#1A3B2B]">
          <ShieldCheck className="w-3 h-3" />
          Private to Booker
        </span>
      </div>

      {/* Setup & Teardown Window */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 bg-white p-3 rounded-lg border border-[#D8EAE0] text-xs">
        <div>
          <span className="block text-[11px] text-[#615B52]">Setup Access Opens</span>
          <span className="font-bold text-[#1A3B2B]">
            {formatTimeInAppTz(access.setupOpensAt)} ({tzLabel})
          </span>
          <span className="block text-[11px] text-[#8A8275]">
            {instructions.setupMinutesBefore} mins before start
          </span>
        </div>
        <div>
          <span className="block text-[11px] text-[#615B52]">Booked Event Window</span>
          <span className="font-bold text-[#1C1917]">
            {formatTimeInAppTz(access.eventStartsAt)} – {formatTimeInAppTz(access.eventEndsAt)}
          </span>
          <span className="block text-[11px] text-[#8A8275]">{tzLabel}</span>
        </div>
        <div>
          <span className="block text-[11px] text-[#615B52]">Premises Clear By</span>
          <span className="font-bold text-[#C85A32]">
            {formatTimeInAppTz(access.premisesClearBy)} ({tzLabel})
          </span>
          <span className="block text-[11px] text-[#8A8275]">
            {instructions.teardownMinutesAfter} mins teardown buffer
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5 font-bold text-[#1C1917]">
            <MapPin className="w-3.5 h-3.5 text-[#1A3B2B]" />
            <span>Arrival Details</span>
          </div>
          <p className="text-[#4D4841] leading-relaxed">{instructions.arrivalDetails}</p>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5 font-bold text-[#1C1917]">
            <KeyRound className="w-3.5 h-3.5 text-[#1A3B2B]" />
            <span>Entry Instructions</span>
          </div>
          <p className="text-[#4D4841] leading-relaxed">{instructions.entryInstructions}</p>
        </div>
      </div>

      {instructions.setupNotes && (
        <div className="flex items-start gap-2 text-xs bg-white/80 p-3 rounded-lg border border-[#D8EAE0]">
          <Clock className="w-3.5 h-3.5 text-[#1A3B2B] shrink-0 mt-0.5" />
          <p className="text-[#4D4841] leading-relaxed">
            <strong className="text-[#1C1917]">Setup Guidelines:</strong> {instructions.setupNotes}
          </p>
        </div>
      )}

      {/* Staff Contact */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t border-[#C6DFCE] text-xs">
        <div>
          <span className="text-[11px] uppercase tracking-wider font-semibold text-[#615B52] block">
            On-Duty Staff Contact
          </span>
          <span className="font-bold text-[#1C1917]">{instructions.staffContactName}</span>{' '}
          <span className="text-[#615B52]">• {instructions.staffContactRole}</span>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <a
            href={`tel:${instructions.staffContactPhone}`}
            className="inline-flex items-center gap-1 font-semibold text-[#1A3B2B] hover:underline"
          >
            <PhoneCall className="w-3.5 h-3.5" />
            <span>{instructions.staffContactPhone}</span>
          </a>
          <a
            href={`mailto:${instructions.staffContactEmail}`}
            className="inline-flex items-center gap-1 font-semibold text-[#1A3B2B] hover:underline"
          >
            <Mail className="w-3.5 h-3.5" />
            <span>{instructions.staffContactEmail}</span>
          </a>
        </div>
      </div>
    </div>
  );
}
