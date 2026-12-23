import { Booking } from '@/types';
import { APP_TIMEZONE } from '@/lib/config/site-config';
import {
  formatDateInAppTz,
  formatTimeInAppTz,
  getTimezoneLabel,
} from '@/lib/utils/timezone';

/**
 * Formats an ISO timestamp as YYYYMMDDTHHmmss in the configured local timezone.
 */
export function formatLocalCompactForCalendar(
  iso: string,
  timeZone: string = APP_TIMEZONE
): string {
  const date = new Date(iso);
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });

  const parts = formatter.formatToParts(date);
  const lookup: Record<string, string> = {};
  for (const part of parts) {
    if (part.type !== 'literal') {
      lookup[part.type] = part.value;
    }
  }
  const hour = lookup.hour === '24' ? '00' : lookup.hour;
  return `${lookup.year}${lookup.month}${lookup.day}T${hour}${lookup.minute}${lookup.second}`;
}

/**
 * Formats an ISO timestamp as UTC YYYYMMDDTHHmmssZ for RFC 5545 iCalendar files.
 */
export function formatUtcCompactForCalendar(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}` +
    `T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`
  );
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

export function buildCalendarEventDetails(
  booking: Booking,
  hallAddress?: string | null
): {
  title: string;
  location: string;
  description: string;
  localTimeSummary: string;
} {
  const tzLabel = getTimezoneLabel();
  const venueName = booking.hallName || 'Community Hall';
  const addressText = hallAddress?.trim() || '';
  const location = addressText ? `${venueName}, ${addressText}` : venueName;
  const localTimeSummary = `${formatDateInAppTz(booking.startTime)} • ${formatTimeInAppTz(
    booking.startTime
  )} – ${formatTimeInAppTz(booking.endTime)} (${tzLabel})`;

  const descriptionLines = [
    `Booking Reference: ${booking.referenceNumber}`,
    `Venue: ${venueName}`,
    ...(addressText ? [`Address: ${addressText}`] : []),
    `Local Time: ${localTimeSummary}`,
    `Event Type: ${booking.eventType}`,
    `Expected Attendees: ${booking.expectedAttendees}`,
    'Status: APPROVED',
  ];

  return {
    title: `${booking.eventName} (${booking.referenceNumber})`,
    location,
    description: descriptionLines.join('\n'),
    localTimeSummary,
  };
}

export function buildGoogleCalendarUrl(
  booking: Booking,
  hallAddress?: string | null
): string {
  const details = buildCalendarEventDetails(booking, hallAddress);
  const startLocal = formatLocalCompactForCalendar(booking.startTime, APP_TIMEZONE);
  const endLocal = formatLocalCompactForCalendar(booking.endTime, APP_TIMEZONE);

  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: details.title,
    dates: `${startLocal}/${endLocal}`,
    ctz: APP_TIMEZONE,
    location: details.location,
    details: details.description,
  });

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export function buildOutlookCalendarUrl(
  booking: Booking,
  hallAddress?: string | null
): string {
  const details = buildCalendarEventDetails(booking, hallAddress);
  const params = new URLSearchParams({
    path: '/calendar/action/compose',
    rru: 'addevent',
    subject: details.title,
    startdt: new Date(booking.startTime).toISOString(),
    enddt: new Date(booking.endTime).toISOString(),
    location: details.location,
    body: details.description,
  });

  return `https://outlook.live.com/calendar/0/deeplink/compose?${params.toString()}`;
}

function buildVEventLines(
  booking: Booking,
  dtStamp: string,
  hallAddress?: string | null
): string[] {
  const details = buildCalendarEventDetails(booking, hallAddress);
  const dtStart = formatUtcCompactForCalendar(booking.startTime);
  const dtEnd = formatUtcCompactForCalendar(booking.endTime);

  return [
    'BEGIN:VEVENT',
    `UID:${booking.referenceNumber}@civicspaces.local`,
    `DTSTAMP:${dtStamp}`,
    `DTSTART:${dtStart}`,
    `DTEND:${dtEnd}`,
    `SUMMARY:${escapeIcsText(details.title)}`,
    `LOCATION:${escapeIcsText(details.location)}`,
    `DESCRIPTION:${escapeIcsText(details.description)}`,
    'STATUS:CONFIRMED',
    'END:VEVENT',
  ];
}

export function generateIcsContent(
  booking: Booking,
  hallAddress?: string | null
): string {
  const dtStamp = formatUtcCompactForCalendar(new Date().toISOString());

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//CivicSpaces//Community Hall Booking//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-TIMEZONE:${APP_TIMEZONE}`,
    ...buildVEventLines(booking, dtStamp, hallAddress),
    'END:VCALENDAR',
  ];

  return lines.join('\r\n');
}

export function generateMultiEventIcsContent(
  bookings: Booking[],
  hallAddresses: Record<string, string | undefined> = {}
): string {
  const dtStamp = formatUtcCompactForCalendar(new Date().toISOString());
  const eventLines = bookings.flatMap((booking) =>
    buildVEventLines(booking, dtStamp, hallAddresses[booking.hallId])
  );

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//CivicSpaces//Community Hall Schedule//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-TIMEZONE:${APP_TIMEZONE}`,
    ...eventLines,
    'END:VCALENDAR',
  ];

  return lines.join('\r\n');
}
