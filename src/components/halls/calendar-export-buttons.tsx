'use client';

import * as React from 'react';
import { CalendarPlus, Download, ExternalLink } from 'lucide-react';
import { Booking } from '@/types';
import {
  buildGoogleCalendarUrl,
  buildOutlookCalendarUrl,
} from '@/lib/utils/calendar-export';
import {
  formatDateInAppTz,
  formatTimeInAppTz,
  getTimezoneLabel,
} from '@/lib/utils/timezone';

interface CalendarExportButtonsProps {
  booking: Booking;
  hallAddress?: string | null;
}

export function CalendarExportButtons({
  booking,
  hallAddress: initialAddress,
}: CalendarExportButtonsProps) {
  const [resolvedAddress, setResolvedAddress] = React.useState<string | null>(
    initialAddress || null
  );
  const tzLabel = getTimezoneLabel();

  React.useEffect(() => {
    if (booking.status !== 'APPROVED' || initialAddress) return;
    let active = true;

    fetch(
      `/api/bookings/${encodeURIComponent(booking.id)}/calendar?format=json&ref=${encodeURIComponent(
        booking.referenceNumber
      )}`,
      { cache: 'no-store' }
    )
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.hallAddress) {
          setResolvedAddress(data.hallAddress);
        }
      })
      .catch(() => undefined);

    return () => {
      active = false;
    };
  }, [booking.id, booking.referenceNumber, booking.status, initialAddress]);

  if (booking.status !== 'APPROVED') {
    return null;
  }

  const effectiveAddress = initialAddress || resolvedAddress;
  const googleUrl = buildGoogleCalendarUrl(booking, effectiveAddress);
  const outlookUrl = buildOutlookCalendarUrl(booking, effectiveAddress);
  const icsUrl = `/api/bookings/${encodeURIComponent(booking.id)}/calendar?ref=${encodeURIComponent(
    booking.referenceNumber
  )}`;

  return (
    <div className="p-3.5 rounded-lg bg-[#FBF9F5] border border-[#E5DFD5] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="space-y-0.5 text-xs">
        <div className="font-bold text-[#1C1917] flex items-center gap-1.5">
          <CalendarPlus className="w-4 h-4 text-[#1A3B2B]" />
          <span>Add Approved Event to Calendar</span>
        </div>
        <p className="text-[11px] text-[#615B52]">
          {formatDateInAppTz(booking.startTime)} • {formatTimeInAppTz(booking.startTime)} –{' '}
          {formatTimeInAppTz(booking.endTime)} ({tzLabel}) • Ref:{' '}
          <span className="font-mono font-semibold text-[#1C1917]">
            {booking.referenceNumber}
          </span>
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2 shrink-0">
        <a
          href={googleUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#D8CBB8] bg-white hover:bg-[#F3EFE8] text-xs font-semibold text-[#1C1917] transition-colors"
        >
          <span>Google Calendar</span>
          <ExternalLink className="w-3 h-3 text-[#615B52]" />
        </a>
        <a
          href={outlookUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#D8CBB8] bg-white hover:bg-[#F3EFE8] text-xs font-semibold text-[#1C1917] transition-colors"
        >
          <span>Outlook</span>
          <ExternalLink className="w-3 h-3 text-[#615B52]" />
        </a>
        <a
          href={icsUrl}
          download={`CivicSpaces-${booking.referenceNumber}.ics`}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#1A3B2B] hover:bg-[#142e22] text-xs font-semibold text-white transition-colors"
        >
          <Download className="w-3 h-3" />
          <span>Download .ics</span>
        </a>
      </div>
    </div>
  );
}
