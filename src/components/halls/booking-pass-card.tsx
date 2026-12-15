'use client';

import * as React from 'react';
import { QrCode, Printer, Download } from 'lucide-react';
import { Booking } from '@/types';
import {
  formatDateInAppTz,
  formatTimeInAppTz,
  getTimezoneLabel,
} from '@/lib/utils/timezone';

interface BookingPassCardProps {
  booking: Booking;
}

export function BookingPassCard({ booking }: BookingPassCardProps) {
  const tzLabel = getTimezoneLabel();

  if (booking.status !== 'APPROVED') {
    return null;
  }

  const basePassUrl = `/api/bookings/${encodeURIComponent(
    booking.id
  )}/pass?ref=${encodeURIComponent(booking.referenceNumber)}`;
  const svgUrl = `${basePassUrl}&format=svg`;
  const pngUrl = `${basePassUrl}&format=png`;

  return (
    <div className="p-4 rounded-xl bg-white border border-[#C6DFCE] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div className="flex items-center gap-4">
        <div className="p-1.5 rounded-lg border border-[#E5DFD5] bg-white shrink-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={svgUrl}
            alt={`QR Booking Pass for ${booking.referenceNumber}`}
            className="w-24 h-24 object-contain"
          />
        </div>
        <div className="space-y-1 text-xs">
          <div className="font-bold text-[#1A3B2B] flex items-center gap-1.5">
            <QrCode className="w-4 h-4" />
            <span>QR Code Booking Pass</span>
          </div>
          <p className="text-[#1C1917] font-semibold">
            {booking.hallName || 'Community Hall'} •{' '}
            <span className="font-mono">{booking.referenceNumber}</span>
          </p>
          <p className="text-[#615B52]">
            {formatDateInAppTz(booking.startTime)} • {formatTimeInAppTz(booking.startTime)} –{' '}
            {formatTimeInAppTz(booking.endTime)} ({tzLabel})
          </p>
          <p className="text-[11px] text-[#8A8275]">
            Scan at venue check-in. Contains only booking reference, venue, date, and approved time.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap sm:flex-col gap-2 shrink-0">
        <a
          href={basePassUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-md bg-[#1A3B2B] hover:bg-[#142e22] text-white text-xs font-semibold transition-colors"
        >
          <Printer className="w-3.5 h-3.5" />
          <span>Print Pass</span>
        </a>
        <a
          href={pngUrl}
          download={`Booking-Pass-${booking.referenceNumber}.png`}
          className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-md border border-[#D8CBB8] bg-[#FBF9F5] hover:bg-[#F3EFE8] text-[#1C1917] text-xs font-semibold transition-colors"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Download QR</span>
        </a>
      </div>
    </div>
  );
}
