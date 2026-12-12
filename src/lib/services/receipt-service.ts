import { createHmac, timingSafeEqual } from 'node:crypto';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { Booking, BookingPaymentRecord, Hall } from '@/types';
import { calculateBookingFeeSummary } from '@/lib/config/compliance-config';
import { formatDateInAppTz, formatTimeInAppTz, getTimezoneLabel } from '@/lib/utils/timezone';

export interface BookingReceiptData {
  bookingId: string;
  referenceNumber: string;
  hallName: string;
  hallAddress: string;
  eventName: string;
  eventDate: string;
  eventTimeRange: string;
  durationHours: number;
  customerName: string;
  customerOrganization: string | null;
  hourlyRate: number;
  baseRentalFee: number;
  securityDeposit: number;
  totalAmount: number;
  paymentStatus: string;
  paymentMethod: string;
  amountPaid: number;
  refundedAmount: number;
  balanceDue: number;
  issuedAt: string;
  bookingStatus: Booking['status'];
}

function getReceiptSecret(): string {
  return (
    process.env.ADMIN_SESSION_SECRET?.trim() ||
    process.env.SUPABASE_SECRET_KEY?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    'civic-spaces-dev-only-receipt-secret'
  );
}

export function signReceiptToken(bookingId: string, requesterEmail: string): string {
  const exp = Date.now() + 1000 * 60 * 60 * 24 * 30; // 30 days
  const payload = Buffer.from(
    JSON.stringify({
      bookingId,
      emailHash: createHmac('sha256', getReceiptSecret())
        .update(requesterEmail.trim().toLowerCase())
        .digest('hex')
        .slice(0, 16),
      exp,
    }),
    'utf8'
  ).toString('base64url');
  const sig = createHmac('sha256', getReceiptSecret()).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifyReceiptToken(
  token: string,
  expectedBookingId: string,
  expectedEmail: string
): boolean {
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  if (!payload || !sig) return false;

  const expectedSig = createHmac('sha256', getReceiptSecret()).update(payload).digest('base64url');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !timingSafeEqual(sigBuf, expectedBuf)) {
    return false;
  }

  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      bookingId?: string;
      emailHash?: string;
      exp?: number;
    };
    if (!parsed.exp || Date.now() > parsed.exp) return false;
    if (parsed.bookingId !== expectedBookingId) return false;
    const expectedHash = createHmac('sha256', getReceiptSecret())
      .update(expectedEmail.trim().toLowerCase())
      .digest('hex')
      .slice(0, 16);
    return parsed.emailHash === expectedHash;
  } catch {
    return false;
  }
}

export function getSecureReceiptUrl(booking: Booking, format: 'pdf' | 'html' = 'html'): string {
  const siteBase =
    process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/$/, '') || 'http://localhost:3000';
  const token = signReceiptToken(booking.id, booking.requesterEmail);
  return `${siteBase}/api/bookings/${encodeURIComponent(booking.id)}/receipt?token=${encodeURIComponent(token)}&format=${format}`;
}

export function buildBookingReceiptData(
  booking: Booking,
  hall?: Hall | null,
  payment?: BookingPaymentRecord | null
): BookingReceiptData {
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

  const baseRentalFee = feeSummary?.baseRentalFee ?? Math.round(hourlyRate * durationHours);
  const securityDeposit =
    feeSummary?.securityDeposit ??
    (hourlyRate > 0 ? Math.max(500, Math.round(baseRentalFee * 0.25)) : 0);
  const totalAmount = payment?.totalAmount ?? baseRentalFee + securityDeposit;
  const amountPaid = payment?.amountPaid ?? 0;
  const refundedAmount = payment?.refundedAmount ?? 0;
  const balanceDue = payment ? payment.balanceDue : totalAmount;

  const paymentStatus = payment
    ? payment.paymentStatus === 'PAID'
      ? `Paid in Full (Rs. ${amountPaid.toLocaleString('en-IN')})`
      : payment.paymentStatus === 'DEPOSIT_PAID'
      ? `Deposit Paid (Rs. ${amountPaid.toLocaleString('en-IN')}; Balance Due: Rs. ${balanceDue.toLocaleString('en-IN')})`
      : payment.paymentStatus === 'PARTIALLY_REFUNDED'
      ? `Partially Refunded (Refunded: Rs. ${refundedAmount.toLocaleString('en-IN')})`
      : payment.paymentStatus === 'REFUNDED'
      ? `Refunded in Full (Rs. ${refundedAmount.toLocaleString('en-IN')})`
      : booking.status === 'APPROVED'
      ? `Unpaid — Balance Due: Rs. ${balanceDue.toLocaleString('en-IN')}`
      : 'Pending Review — No Payment Charged Yet'
    : booking.status === 'APPROVED'
    ? 'Confirmed — Payable at Municipal Desk / Online'
    : booking.status === 'PENDING'
    ? 'Pending Review — No Payment Charged Yet'
    : booking.status === 'CANCELLED'
    ? 'Cancelled — No Charge Due'
    : 'Declined — No Charge Due';

  const paymentMethod =
    payment?.paymentMethod || 'Stripe Online Payment / Municipal Portal Invoice';

  return {
    bookingId: booking.id,
    referenceNumber: booking.referenceNumber,
    hallName: hall?.name || booking.hallName || 'Community Hall',
    hallAddress: hall?.address || 'Municipal Community Hall Premises',
    eventName: booking.eventName,
    eventDate: formatDateInAppTz(booking.startTime, {
      weekday: 'short',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    }),
    eventTimeRange: `${startHHMM} – ${endHHMM} (${getTimezoneLabel()})`,
    durationHours,
    customerName: booking.requesterName,
    customerOrganization: booking.requesterOrg || null,
    hourlyRate,
    baseRentalFee,
    securityDeposit,
    totalAmount,
    amountPaid,
    refundedAmount,
    balanceDue,
    paymentStatus,
    paymentMethod,
    issuedAt: formatDateInAppTz(new Date().toISOString(), {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    }),
    bookingStatus: booking.status,
  };
}

export async function generateReceiptPdfBuffer(receipt: BookingReceiptData): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([595, 842]); // A4
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const dark = rgb(0.11, 0.1, 0.09);
  const muted = rgb(0.38, 0.36, 0.32);
  const primary = rgb(0.1, 0.23, 0.17);
  const border = rgb(0.9, 0.87, 0.84);

  let y = 785;
  const left = 50;
  const right = 545;

  // Header Banner
  page.drawText('CivicSpaces — Book My Hall', {
    x: left,
    y,
    size: 18,
    font: fontBold,
    color: primary,
  });
  page.drawText('OFFICIAL BOOKING RECEIPT', {
    x: 385,
    y: y + 2,
    size: 11,
    font: fontBold,
    color: dark,
  });

  y -= 18;
  page.drawText(`Issued: ${receipt.issuedAt}   |   Reference: ${receipt.referenceNumber}`, {
    x: left,
    y,
    size: 10,
    font: fontRegular,
    color: muted,
  });

  y -= 14;
  page.drawLine({ start: { x: left, y }, end: { x: right, y }, thickness: 1, color: border });

  const drawField = (label: string, value: string) => {
    y -= 20;
    page.drawText(label, { x: left, y, size: 10, font: fontBold, color: muted });
    page.drawText(value.slice(0, 82), { x: 185, y, size: 10, font: fontRegular, color: dark });
  };

  y -= 10;
  page.drawText('Booking & Venue Details', { x: left, y, size: 12, font: fontBold, color: primary });
  drawField('Booking Reference:', receipt.referenceNumber);
  drawField('Booking Status:', receipt.bookingStatus);
  drawField('Customer Name:', receipt.customerName + (receipt.customerOrganization ? ` (${receipt.customerOrganization})` : ''));
  drawField('Hall Name:', receipt.hallName);
  drawField('Hall Address:', receipt.hallAddress);
  drawField('Event Name:', receipt.eventName);
  drawField('Event Date:', receipt.eventDate);
  drawField('Event Time:', receipt.eventTimeRange);
  drawField('Duration:', `${receipt.durationHours} hour(s)`);

  y -= 22;
  page.drawLine({ start: { x: left, y }, end: { x: right, y }, thickness: 1, color: border });

  y -= 24;
  page.drawText('Itemized Charges', { x: left, y, size: 12, font: fontBold, color: primary });

  const drawLineItem = (desc: string, amount: string, bold = false) => {
    y -= 22;
    page.drawText(desc, { x: left, y, size: 10, font: bold ? fontBold : fontRegular, color: dark });
    page.drawText(amount, { x: 455, y, size: 10, font: bold ? fontBold : fontRegular, color: dark });
  };

  drawLineItem(
    `Base Venue Rental (${receipt.durationHours}h x Rs. ${receipt.hourlyRate.toLocaleString('en-IN')}/hr)`,
    `Rs. ${receipt.baseRentalFee.toLocaleString('en-IN')}`
  );
  drawLineItem(
    'Refundable Security Deposit (25%, min Rs. 500)',
    `Rs. ${receipt.securityDeposit.toLocaleString('en-IN')}`
  );

  y -= 12;
  page.drawLine({ start: { x: left, y }, end: { x: right, y }, thickness: 1, color: border });
  drawLineItem('Total Amount', `Rs. ${receipt.totalAmount.toLocaleString('en-IN')}`, true);

  y -= 24;
  page.drawLine({ start: { x: left, y }, end: { x: right, y }, thickness: 1, color: border });

  y -= 24;
  page.drawText('Payment Information', { x: left, y, size: 12, font: fontBold, color: primary });
  drawField('Payment Status:', receipt.paymentStatus);
  drawField('Payment Method:', receipt.paymentMethod);

  y -= 40;
  page.drawText(
    'This receipt is generated by CivicSpaces Municipal Facilities Division. Keep your reference number for venue check-in.',
    { x: left, y, size: 8.5, font: fontRegular, color: muted }
  );

  return pdfDoc.save();
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function generatePrintableReceiptHtml(
  receipt: BookingReceiptData,
  pdfDownloadUrl: string
): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Booking Receipt — ${escapeHtml(receipt.referenceNumber)}</title>
  <style>
    body { font-family: Arial, sans-serif; background: #FBF9F5; color: #1C1917; margin: 0; padding: 24px; }
    .card { max-width: 720px; margin: 0 auto; background: #FFF; border: 1px solid #E5DFD5; border-radius: 12px; padding: 32px; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 1px solid #E5DFD5; padding-bottom: 16px; margin-bottom: 20px; }
    .brand { font-size: 20px; font-weight: bold; color: #1A3B2B; }
    .ref { font-family: monospace; font-size: 14px; font-weight: bold; background: #F3EFE8; padding: 4px 8px; border-radius: 4px; }
    table { width: 100%; border-collapse: collapse; margin: 16px 0; font-size: 13px; }
    th, td { text-align: left; padding: 8px 6px; border-bottom: 1px solid #E5DFD5; }
    .right { text-align: right; }
    .total { font-size: 15px; font-weight: bold; color: #1A3B2B; }
    .actions { display: flex; gap: 10px; margin-top: 24px; }
    .btn { display: inline-block; padding: 9px 16px; border-radius: 6px; font-size: 13px; font-weight: bold; text-decoration: none; cursor: pointer; border: 1px solid #1A3B2B; }
    .btn-primary { background: #1A3B2B; color: #FFF; }
    .btn-outline { background: #FFF; color: #1A3B2B; }
    @media print { .actions { display: none; } body { background: #FFF; padding: 0; } .card { border: none; } }
  </style>
</head>
<body>
  <div class="card">
    <div class="header">
      <div>
        <div class="brand">CivicSpaces — Book My Hall</div>
        <div style="font-size:12px;color:#615B52;margin-top:4px;">Official Booking Receipt • Issued ${escapeHtml(receipt.issuedAt)}</div>
      </div>
      <div class="ref">${escapeHtml(receipt.referenceNumber)}</div>
    </div>

    <table>
      <tbody>
        <tr><th>Customer Name</th><td>${escapeHtml(receipt.customerName)}${receipt.customerOrganization ? ` (${escapeHtml(receipt.customerOrganization)})` : ''}</td></tr>
        <tr><th>Booking Status</th><td><strong>${escapeHtml(receipt.bookingStatus)}</strong></td></tr>
        <tr><th>Hall Name</th><td>${escapeHtml(receipt.hallName)}</td></tr>
        <tr><th>Hall Address</th><td>${escapeHtml(receipt.hallAddress)}</td></tr>
        <tr><th>Event Name</th><td>${escapeHtml(receipt.eventName)}</td></tr>
        <tr><th>Event Date &amp; Time</th><td>${escapeHtml(receipt.eventDate)} • ${escapeHtml(receipt.eventTimeRange)}</td></tr>
        <tr><th>Duration</th><td>${receipt.durationHours} hour(s)</td></tr>
      </tbody>
    </table>

    <h3 style="font-size:14px;margin:20px 0 6px;color:#1A3B2B;">Itemized Charges</h3>
    <table>
      <tbody>
        <tr>
          <td>Base Venue Rental (${receipt.durationHours}h × ₹${receipt.hourlyRate.toLocaleString('en-IN')}/hr)</td>
          <td class="right">₹${receipt.baseRentalFee.toLocaleString('en-IN')}</td>
        </tr>
        <tr>
          <td>Refundable Security Deposit (25%, min ₹500)</td>
          <td class="right">₹${receipt.securityDeposit.toLocaleString('en-IN')}</td>
        </tr>
        <tr class="total">
          <td>Total Amount</td>
          <td class="right">₹${receipt.totalAmount.toLocaleString('en-IN')}</td>
        </tr>
      </tbody>
    </table>

    <table>
      <tbody>
        <tr><th>Payment Status</th><td>${escapeHtml(receipt.paymentStatus)}</td></tr>
        <tr><th>Payment Method</th><td>${escapeHtml(receipt.paymentMethod)}</td></tr>
      </tbody>
    </table>

    <div class="actions">
      <button type="button" class="btn btn-primary" onclick="window.print()">Print Receipt</button>
      <a href="${escapeHtml(pdfDownloadUrl)}" class="btn btn-outline">Download PDF Receipt</a>
    </div>
  </div>
</body>
</html>`;
}
