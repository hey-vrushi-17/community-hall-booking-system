import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { Booking, BookingPaymentRecord, Hall } from '@/types';
import { calculateBookingFeeSummary } from '@/lib/config/compliance-config';
import { formatDateInAppTz, formatTimeInAppTz, getTimezoneLabel } from '@/lib/utils/timezone';

export interface BookingConfirmationDocumentData {
  bookingId: string;
  referenceNumber: string;
  bookingStatus: Booking['status'];
  hallName: string;
  hallAddress: string;
  eventName: string;
  eventType: string;
  expectedAttendees: number;
  eventDate: string;
  eventTimeRange: string;
  timezoneLabel: string;
  durationHours: number;
  requesterName: string;
  organization: string | null;
  hasPricing: boolean;
  hourlyRate: number;
  baseRentalFee: number;
  setupEquipmentFee: number;
  securityDeposit: number;
  totalAmount: number;
  amountPaid: number;
  balanceDue: number;
  paymentStatusLabel: string;
  issuedAt: string;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizePdfText(value: string): string {
  return value.replace(/[^\x20-\x7E]/g, ' ').replace(/\s+/g, ' ').trim();
}

/**
 * Builds structured confirmation/record data strictly from current database records.
 */
export function buildBookingConfirmationData(
  booking: Booking,
  hall?: Hall | null,
  payment?: BookingPaymentRecord | null
): BookingConfirmationDocumentData {
  const startMs = new Date(booking.startTime).getTime();
  const endMs = new Date(booking.endTime).getTime();
  const durationHours = Math.max(
    0.5,
    Math.round(((endMs - startMs) / (1000 * 60 * 60)) * 100) / 100
  );

  const hourlyRate = hall?.hourlyRate ?? 0;
  const startHHMM = formatTimeInAppTz(booking.startTime);
  const endHHMM = formatTimeInAppTz(booking.endTime);
  const feeSummary = calculateBookingFeeSummary(hourlyRate, startHHMM, endHHMM);

  const baseRentalFee =
    feeSummary?.baseRentalFee ?? Math.round(hourlyRate * durationHours);
  const setupEquipmentFee = 0;
  const securityDeposit =
    feeSummary?.securityDeposit ??
    (hourlyRate > 0 ? Math.max(500, Math.round(baseRentalFee * 0.25)) : 0);
  const totalAmount =
    payment?.totalAmount ??
    baseRentalFee + setupEquipmentFee + securityDeposit;
  const amountPaid = payment?.amountPaid ?? 0;
  const balanceDue = payment ? payment.balanceDue : Math.max(0, totalAmount - amountPaid);

  const hasPricing = hourlyRate > 0 || baseRentalFee > 0 || setupEquipmentFee > 0 || totalAmount > 0;

  const paymentStatusLabel = payment
    ? payment.paymentStatus === 'PAID'
      ? `Paid in Full (Rs. ${amountPaid.toLocaleString('en-IN')})`
      : payment.paymentStatus === 'DEPOSIT_PAID'
      ? `Deposit Paid (Rs. ${amountPaid.toLocaleString('en-IN')})`
      : payment.paymentStatus === 'REFUNDED'
      ? 'Refunded in Full'
      : payment.paymentStatus === 'PARTIALLY_REFUNDED'
      ? 'Partially Refunded'
      : `Balance Due: Rs. ${balanceDue.toLocaleString('en-IN')}`
    : booking.status === 'APPROVED'
    ? 'Confirmed — Standard Payment Terms Apply'
    : `Status: ${booking.status}`;

  return {
    bookingId: booking.id,
    referenceNumber: booking.referenceNumber,
    bookingStatus: booking.status,
    hallName: hall?.name || booking.hallName || 'Community Hall',
    hallAddress: hall?.address || hall?.location || 'Municipal Civic Facility',
    eventName: booking.eventName,
    eventType: booking.eventType,
    expectedAttendees: booking.expectedAttendees,
    eventDate: formatDateInAppTz(booking.startTime),
    eventTimeRange: `${startHHMM} - ${endHHMM}`,
    timezoneLabel: getTimezoneLabel(),
    durationHours,
    requesterName: booking.requesterName,
    organization: null,
    hasPricing,
    hourlyRate,
    baseRentalFee,
    setupEquipmentFee,
    securityDeposit,
    totalAmount,
    amountPaid,
    balanceDue,
    paymentStatusLabel,
    issuedAt: new Date().toISOString(),
  };
}

/**
 * Generates a branded PDF booking confirmation (or admin record) using pdf-lib.
 */
export async function generateConfirmationPdfBuffer(
  data: BookingConfirmationDocumentData,
  options?: { isAdminRecord?: boolean }
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([595.28, 841.89]); // A4
  const { width, height } = page.getSize();

  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  // CivicSpaces Brand Colors
  const forestGreen = rgb(0.102, 0.231, 0.169); // #1A3B2B
  const navyAccent = rgb(0.094, 0.157, 0.243); // #18283E
  const terracotta = rgb(0.784, 0.353, 0.196); // #C85A32
  const warmCream = rgb(0.984, 0.976, 0.961); // #FBF9F5
  const borderGray = rgb(0.898, 0.875, 0.835); // #E5DFD5
  const textDark = rgb(0.11, 0.098, 0.09); // #1C1917
  const textMuted = rgb(0.38, 0.357, 0.322); // #615B52

  // Header Banner
  page.drawRectangle({
    x: 0,
    y: height - 108,
    width,
    height: 108,
    color: forestGreen,
  });

  page.drawRectangle({
    x: 0,
    y: height - 112,
    width,
    height: 4,
    color: terracotta,
  });

  page.drawText('CIVICSPACES MUNICIPAL FACILITIES', {
    x: 44,
    y: height - 42,
    size: 10,
    font: fontBold,
    color: rgb(0.82, 0.89, 0.84),
  });

  const docTitle = options?.isAdminRecord
    ? 'OFFICIAL BOOKING RECORD'
    : 'BOOKING CONFIRMATION';

  page.drawText(docTitle, {
    x: 44,
    y: height - 68,
    size: 20,
    font: fontBold,
    color: rgb(1, 1, 1),
  });

  page.drawText(`Reference: ${sanitizePdfText(data.referenceNumber)}`, {
    x: 44,
    y: height - 90,
    size: 10.5,
    font: fontRegular,
    color: rgb(0.92, 0.95, 0.93),
  });

  // Status Pill on right of header
  page.drawRectangle({
    x: width - 164,
    y: height - 76,
    width: 120,
    height: 26,
    color: rgb(1, 1, 1),
  });
  page.drawText(`STATUS: ${sanitizePdfText(data.bookingStatus)}`, {
    x: width - 154,
    y: height - 66,
    size: 9.5,
    font: fontBold,
    color: forestGreen,
  });

  let y = height - 146;

  const drawSectionHeader = (title: string) => {
    page.drawText(title, {
      x: 44,
      y,
      size: 11,
      font: fontBold,
      color: navyAccent,
    });
    y -= 8;
    page.drawLine({
      start: { x: 44, y },
      end: { x: width - 44, y },
      thickness: 1,
      color: borderGray,
    });
    y -= 18;
  };

  const drawRow = (label: string, value: string, boldValue = false) => {
    page.drawText(sanitizePdfText(label), {
      x: 44,
      y,
      size: 10,
      font: fontRegular,
      color: textMuted,
    });
    page.drawText(sanitizePdfText(value).slice(0, 68), {
      x: 195,
      y,
      size: 10,
      font: boldValue ? fontBold : fontRegular,
      color: textDark,
    });
    y -= 20;
  };

  drawSectionHeader('RESERVATION SUMMARY');
  drawRow('Booking Reference', data.referenceNumber, true);
  drawRow('Booking Status', data.bookingStatus, true);
  drawRow('Community Hall', data.hallName, true);
  drawRow('Venue Address', data.hallAddress);
  drawRow('Event Name', data.eventName);
  drawRow('Event Type', data.eventType);
  drawRow('Event Date', data.eventDate, true);
  drawRow('Event Time', `${data.eventTimeRange} (${data.timezoneLabel})`, true);
  drawRow('Duration', `${data.durationHours} hour(s)`);
  drawRow('Expected Attendance', `${data.expectedAttendees} guests`);
  drawRow(
    'Organizer',
    data.organization ? `${data.requesterName} (${data.organization})` : data.requesterName
  );

  y -= 10;

  if (data.hasPricing) {
    drawSectionHeader('PRICE BREAKDOWN');
    page.drawRectangle({
      x: 44,
      y: y - 118,
      width: width - 88,
      height: 128,
      color: warmCream,
      borderColor: borderGray,
      borderWidth: 1,
    });

    y -= 6;
    const drawPriceLine = (label: string, amount: number, emphasize = false) => {
      page.drawText(sanitizePdfText(label), {
        x: 56,
        y,
        size: emphasize ? 10.5 : 10,
        font: emphasize ? fontBold : fontRegular,
        color: emphasize ? textDark : textMuted,
      });
      page.drawText(`Rs. ${amount.toLocaleString('en-IN')}`, {
        x: width - 150,
        y,
        size: emphasize ? 10.5 : 10,
        font: emphasize ? fontBold : fontRegular,
        color: emphasize ? forestGreen : textDark,
      });
      y -= 20;
    };

    drawPriceLine(`Hall Rental (${data.durationHours} hrs @ Rs. ${data.hourlyRate}/hr)`, data.baseRentalFee);
    if (data.setupEquipmentFee > 0) {
      drawPriceLine('Setup & Equipment Charges', data.setupEquipmentFee);
    }
    drawPriceLine('Refundable Security Deposit', data.securityDeposit);
    drawPriceLine('Total Estimated / Assessed Amount', data.totalAmount, true);
    drawPriceLine('Amount Paid', data.amountPaid);
    drawPriceLine('Remaining Balance', data.balanceDue, true);

    y -= 14;
    drawRow('Payment Status', data.paymentStatusLabel, true);
  }

  // Footer
  page.drawLine({
    start: { x: 44, y: 68 },
    end: { x: width - 44, y: 68 },
    thickness: 1,
    color: borderGray,
  });
  page.drawText(
    `Generated on ${new Date(data.issuedAt).toUTCString()} from live CivicSpaces database records.`,
    {
      x: 44,
      y: 50,
      size: 8.5,
      font: fontRegular,
      color: textMuted,
    }
  );
  page.drawText('Present your booking reference or QR pass at venue check-in.', {
    x: 44,
    y: 36,
    size: 8.5,
    font: fontRegular,
    color: textMuted,
  });

  return pdfDoc.save();
}

/**
 * Generates a printable HTML confirmation layout matching CivicSpaces brand colors.
 */
export function generatePrintableConfirmationHtml(
  data: BookingConfirmationDocumentData,
  pdfDownloadUrl: string,
  options?: { isAdminRecord?: boolean }
): string {
  const title = options?.isAdminRecord
    ? `Booking Record — ${data.referenceNumber}`
    : `Booking Confirmation — ${data.referenceNumber}`;

  const pricingHtml = data.hasPricing
    ? `
      <section class="card">
        <h2>Price Breakdown</h2>
        <table>
          <tbody>
            <tr>
              <td>Hall Rental (${data.durationHours} hrs @ Rs. ${data.hourlyRate.toLocaleString('en-IN')}/hr)</td>
              <td class="num">Rs. ${data.baseRentalFee.toLocaleString('en-IN')}</td>
            </tr>
            ${
              data.setupEquipmentFee > 0
                ? `<tr><td>Setup &amp; Equipment Charges</td><td class="num">Rs. ${data.setupEquipmentFee.toLocaleString('en-IN')}</td></tr>`
                : ''
            }
            <tr>
              <td>Refundable Security Deposit</td>
              <td class="num">Rs. ${data.securityDeposit.toLocaleString('en-IN')}</td>
            </tr>
            <tr class="total">
              <td>Total Amount</td>
              <td class="num">Rs. ${data.totalAmount.toLocaleString('en-IN')}</td>
            </tr>
            <tr>
              <td>Amount Paid</td>
              <td class="num">Rs. ${data.amountPaid.toLocaleString('en-IN')}</td>
            </tr>
            <tr class="total">
              <td>Balance Due</td>
              <td class="num">Rs. ${data.balanceDue.toLocaleString('en-IN')}</td>
            </tr>
          </tbody>
        </table>
        <p class="meta"><strong>Payment Status:</strong> ${escapeHtml(data.paymentStatusLabel)}</p>
      </section>
    `
    : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(title)}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #FBF9F5; color: #1C1917; margin: 0; padding: 24px; }
    .toolbar { max-width: 760px; margin: 0 auto 16px; display: flex; gap: 10px; justify-content: flex-end; }
    .btn { padding: 9px 14px; border-radius: 6px; font-size: 13px; font-weight: 600; text-decoration: none; cursor: pointer; border: 1px solid #D8CBB8; background: #fff; color: #1C1917; }
    .btn-primary { background: #1A3B2B; color: #fff; border-color: #1A3B2B; }
    .sheet { max-width: 760px; margin: 0 auto; background: #fff; border: 1px solid #E5DFD5; border-radius: 10px; overflow: hidden; }
    .banner { background: #1A3B2B; color: #fff; padding: 24px 28px; border-bottom: 4px solid #C85A32; display: flex; justify-content: space-between; align-items: center; gap: 16px; flex-wrap: wrap; }
    .banner small { display: block; text-transform: uppercase; letter-spacing: 0.08em; font-size: 11px; color: #D4E4DA; margin-bottom: 4px; }
    .banner h1 { margin: 0; font-size: 22px; }
    .status-pill { background: #fff; color: #1A3B2B; font-weight: 700; font-size: 12px; padding: 6px 12px; border-radius: 6px; }
    .content { padding: 24px 28px; display: grid; gap: 18px; }
    .card { border: 1px solid #E5DFD5; border-radius: 8px; padding: 16px 18px; background: #FBF9F5; }
    .card h2 { margin: 0 0 12px; font-size: 13px; text-transform: uppercase; letter-spacing: 0.05em; color: #18283E; border-bottom: 1px solid #E5DFD5; padding-bottom: 8px; }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px; font-size: 13px; }
    .label { display: block; font-size: 11px; color: #615B52; text-transform: uppercase; margin-bottom: 2px; }
    .val { font-weight: 600; color: #1C1917; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; }
    td { padding: 7px 0; border-bottom: 1px solid #E5DFD5; }
    td.num { text-align: right; font-variant-numeric: tabular-nums; }
    tr.total td { font-weight: 700; color: #1A3B2B; }
    .meta { margin: 12px 0 0; font-size: 12px; color: #47433E; }
    .footer { padding: 14px 28px; background: #FBF9F5; border-top: 1px solid #E5DFD5; font-size: 11px; color: #615B52; }
    @media print {
      body { background: #fff; padding: 0; }
      .toolbar { display: none; }
      .sheet { border: none; }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <a class="btn" href="${escapeHtml(pdfDownloadUrl)}">Download PDF</a>
    <button class="btn btn-primary" onclick="window.print()">Print Confirmation</button>
  </div>
  <main class="sheet">
    <header class="banner">
      <div>
        <small>CivicSpaces Municipal Facilities</small>
        <h1>${options?.isAdminRecord ? 'Official Booking Record' : 'Booking Confirmation'}</h1>
      </div>
      <div class="status-pill">${escapeHtml(data.bookingStatus)}</div>
    </header>
    <div class="content">
      <section class="card">
        <h2>Reservation Details</h2>
        <div class="grid">
          <div><span class="label">Booking Reference</span><span class="val">${escapeHtml(data.referenceNumber)}</span></div>
          <div><span class="label">Community Hall</span><span class="val">${escapeHtml(data.hallName)}</span></div>
          <div><span class="label">Event Date</span><span class="val">${escapeHtml(data.eventDate)}</span></div>
          <div><span class="label">Approved Time (${escapeHtml(data.timezoneLabel)})</span><span class="val">${escapeHtml(data.eventTimeRange)}</span></div>
          <div><span class="label">Event</span><span class="val">${escapeHtml(data.eventName)} (${escapeHtml(data.eventType)})</span></div>
          <div><span class="label">Expected Guests</span><span class="val">${data.expectedAttendees}</span></div>
          <div><span class="label">Venue Address</span><span class="val">${escapeHtml(data.hallAddress)}</span></div>
          <div><span class="label">Organizer</span><span class="val">${escapeHtml(data.organization ? `${data.requesterName} (${data.organization})` : data.requesterName)}</span></div>
        </div>
      </section>
      ${pricingHtml}
    </div>
    <footer class="footer">
      Generated on ${escapeHtml(new Date(data.issuedAt).toUTCString())} from live CivicSpaces database records.
    </footer>
  </main>
</body>
</html>`;
}
