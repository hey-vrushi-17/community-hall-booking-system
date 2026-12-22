import QRCode from 'qrcode';
import { Booking, Hall } from '@/types';
import {
  formatDateInAppTz,
  formatTimeInAppTz,
  getDatePartInAppTz,
  getTimezoneLabel,
} from '@/lib/utils/timezone';

export interface BookingPassQrPayload {
  type: 'CIVICSPACES_BOOKING_PASS';
  referenceNumber: string;
  venue: string;
  eventDate: string;
  approvedTime: string;
  verificationUrl: string;
}

export interface BookingPassData {
  bookingId: string;
  referenceNumber: string;
  venue: string;
  venueAddress?: string | null;
  eventName: string;
  eventDate: string;
  eventDateIso: string;
  approvedTime: string;
  qrPayload: BookingPassQrPayload;
  qrPayloadJson: string;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Builds the QR booking pass payload strictly without private contact or payment details.
 */
export function buildBookingPassData(
  booking: Booking,
  hall?: Hall | null
): BookingPassData {
  const venue = hall?.name || booking.hallName || 'Community Hall';
  const eventDate = formatDateInAppTz(booking.startTime);
  const eventDateIso = getDatePartInAppTz(booking.startTime);
  const approvedTime = `${formatTimeInAppTz(booking.startTime)} – ${formatTimeInAppTz(
    booking.endTime
  )} (${getTimezoneLabel()})`;

  const baseUrl = (process.env.NEXT_PUBLIC_SITE_URL || '').replace(/\/+$/, '');
  const verificationUrl = `${baseUrl}/admin/check-in?q=${encodeURIComponent(booking.referenceNumber)}`;

  const qrPayload: BookingPassQrPayload = {
    type: 'CIVICSPACES_BOOKING_PASS',
    referenceNumber: booking.referenceNumber,
    venue,
    eventDate: eventDateIso,
    approvedTime,
    verificationUrl,
  };

  return {
    bookingId: booking.id,
    referenceNumber: booking.referenceNumber,
    venue,
    venueAddress: hall?.address || null,
    eventName: booking.eventName,
    eventDate,
    eventDateIso,
    approvedTime,
    qrPayload,
    qrPayloadJson: JSON.stringify(qrPayload),
  };
}

export async function generateBookingPassQrSvg(qrPayloadJson: string): Promise<string> {
  return QRCode.toString(qrPayloadJson, {
    type: 'svg',
    margin: 1,
    width: 220,
    errorCorrectionLevel: 'M',
    color: {
      dark: '#1C1917',
      light: '#FFFFFF',
    },
  });
}

export async function generateBookingPassQrPngBuffer(qrPayloadJson: string): Promise<Buffer> {
  return QRCode.toBuffer(qrPayloadJson, {
    type: 'png',
    margin: 2,
    width: 360,
    errorCorrectionLevel: 'M',
    color: {
      dark: '#1C1917',
      light: '#FFFFFF',
    },
  });
}

export function generatePrintableBookingPassHtml(
  pass: BookingPassData,
  qrSvg: string,
  pngDownloadUrl: string
): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Booking Pass — ${escapeHtml(pass.referenceNumber)}</title>
  <style>
    * { box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
      background: #F5F2EB;
      color: #1C1917;
      margin: 0;
      padding: 24px;
      line-height: 1.5;
    }
    .toolbar {
      max-width: 560px;
      margin: 0 auto 14px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 10px;
    }
    .btn {
      display: inline-block;
      padding: 9px 15px;
      border-radius: 6px;
      font-size: 13px;
      font-weight: 600;
      text-decoration: none;
      cursor: pointer;
      border: 1px solid #1A3B2B;
    }
    .btn-primary { background: #1A3B2B; color: #FFFFFF; }
    .btn-outline { background: #FFFFFF; color: #1A3B2B; }
    .pass {
      max-width: 560px;
      margin: 0 auto;
      background: #FFFFFF;
      border: 2px solid #1A3B2B;
      border-radius: 14px;
      overflow: hidden;
    }
    .pass-header {
      background: #1A3B2B;
      color: #FFFFFF;
      padding: 18px 24px;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .pass-body {
      padding: 24px;
      display: grid;
      grid-template-columns: 1fr auto;
      gap: 20px;
      align-items: center;
    }
    .qr-box {
      padding: 10px;
      border: 1px solid #E5DFD5;
      border-radius: 10px;
      background: #FFFFFF;
      text-align: center;
    }
    .qr-box svg { display: block; width: 170px; height: 170px; }
    .label {
      font-size: 11px;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: #615B52;
      font-weight: 600;
      display: block;
    }
    .value {
      font-size: 14px;
      font-weight: 700;
      color: #1C1917;
      margin-bottom: 12px;
      display: block;
    }
    .pass-footer {
      background: #FBF9F5;
      border-top: 1px solid #E5DFD5;
      padding: 12px 24px;
      font-size: 11px;
      color: #615B52;
    }
    @media (max-width: 560px) {
      .pass-body { grid-template-columns: 1fr; }
      .qr-box { margin: 0 auto; }
    }
    @media print {
      body { background: #FFFFFF; padding: 0; }
      .toolbar { display: none; }
      .pass { max-width: 100%; }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <a href="${escapeHtml(pngDownloadUrl)}" download="Booking-Pass-${escapeHtml(pass.referenceNumber)}.png" class="btn btn-outline">
      Download QR (.png)
    </a>
    <button type="button" onclick="window.print()" class="btn btn-primary">
      Print Booking Pass
    </button>
  </div>

  <div class="pass">
    <div class="pass-header">
      <div>
        <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 0.08em; opacity: 0.85;">
          CivicSpaces Approved Reservation
        </div>
        <div style="font-size: 18px; font-weight: 700;">Venue Entry Pass</div>
      </div>
      <div style="font-family: monospace; font-size: 14px; font-weight: 700; background: rgba(255,255,255,0.15); padding: 4px 10px; border-radius: 6px;">
        ${escapeHtml(pass.referenceNumber)}
      </div>
    </div>

    <div class="pass-body">
      <div>
        <span class="label">Booking Status</span>
        <span class="value" style="color: #1A3B2B;">APPROVED (Confirmed)</span>

        <span class="label">Event</span>
        <span class="value">${escapeHtml(pass.eventName)}</span>

        <span class="label">Hall Name</span>
        <span class="value">${escapeHtml(pass.venue)}</span>

        <span class="label">Event Date</span>
        <span class="value">${escapeHtml(pass.eventDate)}</span>

        <span class="label">Approved Time</span>
        <span class="value" style="margin-bottom: 0;">${escapeHtml(pass.approvedTime)}</span>
      </div>

      <div class="qr-box">
        ${qrSvg}
        <div style="font-size: 10px; color: #615B52; margin-top: 6px; font-family: monospace;">
          ${escapeHtml(pass.referenceNumber)}
        </div>
      </div>
    </div>

    <div class="pass-footer">
      Present this pass to facility staff upon arrival for QR verification. This QR code contains only your booking reference, venue, date, and approved time.
    </div>
  </div>
</body>
</html>`;
}
