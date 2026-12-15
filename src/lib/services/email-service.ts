import nodemailer from 'nodemailer';
import {
  Booking,
  BookingPaymentRecord,
  DamageReport,
  Hall,
  SupportTicket,
  WaitlistEntry,
} from '@/types';
import { formatDateInAppTz, formatTimeInAppTz, getTimezoneLabel } from '@/lib/utils/timezone';
import {
  buildBookingReceiptData,
  generateReceiptPdfBuffer,
  getSecureReceiptUrl,
} from '@/lib/services/receipt-service';
import { getVenueAccessForHall } from '@/lib/services/venue-access-service';
import { AppLanguage } from '@/lib/i18n/language-context';
import {
  getBookingEmailCopy,
  normalizeLanguage,
  PAYMENT_INSTRUCTIONS,
} from '@/lib/i18n/notices';
import { deliverWithOutbox } from '@/lib/services/notification-outbox';

export type BookingEmailEvent =
  | 'SUBMITTED'
  | 'APPROVED'
  | 'DECLINED'
  | 'CHANGES_REQUESTED';

export interface EmailDispatchResult {
  sent: boolean;
  provider?: 'resend' | 'smtp';
  reason?: string;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getStatusPageUrl(referenceNumber: string): string {
  const base =
    process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/$/, '') ||
    'http://localhost:3000';
  return `${base}/track?ref=${encodeURIComponent(referenceNumber)}`;
}

export function buildBookingEmailContent(
  event: BookingEmailEvent,
  booking: Booking,
  decisionNotes?: string,
  language?: AppLanguage
): { subject: string; text: string; html: string } {
  const lang = normalizeLanguage(language || booking.preferredLanguage);
  const statusUrl = getStatusPageUrl(booking.referenceNumber);
  const dateStr = formatDateInAppTz(booking.startTime);
  const timeRange = `${formatTimeInAppTz(booking.startTime)} – ${formatTimeInAppTz(booking.endTime)} (${getTimezoneLabel()})`;
  const noteText = decisionNotes?.trim() || booking.decisionNotes?.trim() || '';

  const badgeColors: Record<BookingEmailEvent, string> = {
    SUBMITTED: '#B45309',
    APPROVED: '#1A3B2B',
    DECLINED: '#B42318',
    CHANGES_REQUESTED: '#C85A32',
  };

  const copy = getBookingEmailCopy(event, lang);
  const badgeColor = badgeColors[event];
  const subject = `${copy.subjectPrefix} — ${booking.referenceNumber} (${booking.hallName})`;

  const textLines = [
    `${copy.helloLabel} ${booking.requesterName},`,
    '',
    copy.intro,
    '',
    `${copy.refLabel}: ${booking.referenceNumber}`,
    `${copy.venueLabel}: ${booking.hallName}`,
    `${copy.eventLabel}: ${booking.eventName}`,
    `${copy.dateLabel}: ${dateStr}`,
    `${copy.timeLabel}: ${timeRange}`,
    ...(noteText ? ['', `${copy.staffNotesLabel}: ${noteText}`] : []),
    '',
    `${copy.viewStatusLabel}: ${statusUrl}`,
    '',
    copy.footerLabel,
  ];

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #1C1917; background: #FBF9F5; padding: 24px; border: 1px solid #E5DFD5; border-radius: 12px;">
      <div style="margin-bottom: 16px;">
        <span style="display: inline-block; padding: 4px 10px; border-radius: 999px; background: ${badgeColor}; color: #FFFFFF; font-size: 11px; font-weight: bold; letter-spacing: 0.05em;">
          ${escapeHtml(copy.badgeText)}
        </span>
      </div>
      <h2 style="margin: 0 0 12px; font-size: 20px; color: #1C1917;">${escapeHtml(copy.heading)}</h2>
      <p style="margin: 0 0 16px; font-size: 14px; line-height: 1.6; color: #4D4841;">
        ${escapeHtml(copy.helloLabel)} ${escapeHtml(booking.requesterName)},<br/><br/>
        ${escapeHtml(copy.intro)}
      </p>
      <div style="background: #FFFFFF; border: 1px solid #E5DFD5; border-radius: 8px; padding: 16px; margin-bottom: 18px; font-size: 13px;">
        <p style="margin: 0 0 6px;"><strong>${escapeHtml(copy.refLabel)}:</strong> <code style="background: #F3EFE8; padding: 2px 6px; border-radius: 4px;">${escapeHtml(booking.referenceNumber)}</code></p>
        <p style="margin: 0 0 6px;"><strong>${escapeHtml(copy.venueLabel)}:</strong> ${escapeHtml(booking.hallName || 'Community Hall')}</p>
        <p style="margin: 0 0 6px;"><strong>${escapeHtml(copy.eventLabel)}:</strong> ${escapeHtml(booking.eventName)}</p>
        <p style="margin: 0 0 6px;"><strong>${escapeHtml(copy.dateLabel)}:</strong> ${escapeHtml(dateStr)}</p>
        <p style="margin: 0;"><strong>${escapeHtml(copy.timeLabel)}:</strong> ${escapeHtml(timeRange)}</p>
        ${
          noteText
            ? `<p style="margin: 12px 0 0; padding-top: 10px; border-top: 1px solid #E5DFD5;"><strong>${escapeHtml(copy.staffNotesLabel)}:</strong><br/>${escapeHtml(noteText)}</p>`
            : ''
        }
      </div>
      <div style="margin-bottom: 20px;">
        <a href="${escapeHtml(statusUrl)}" style="display: inline-block; background: #1A3B2B; color: #FFFFFF; text-decoration: none; padding: 10px 18px; border-radius: 6px; font-size: 13px; font-weight: bold;">
          ${escapeHtml(copy.viewStatusLabel)}
        </a>
      </div>
      <p style="margin: 0; font-size: 11px; color: #8A8275;">
        ${escapeHtml(statusUrl)}
      </p>
    </div>
  `.trim();

  return {
    subject,
    text: textLines.join('\n'),
    html,
  };
}

/**
 * Sends a booking lifecycle notification email using server-side environment variables
 * (supports Resend via RESEND_API_KEY or SMTP via SMTP_HOST/SMTP_USER/SMTP_PASS).
 */
export async function sendBookingNotificationEmail(
  event: BookingEmailEvent,
  booking: Booking,
  decisionNotes?: string,
  language?: AppLanguage
): Promise<EmailDispatchResult> {
  if (!booking.requesterEmail) {
    return { sent: false, reason: 'MISSING_RECIPIENT_EMAIL' };
  }

  // Strictly enforce status invariants before dispatching approval/rejection emails
  if (event === 'APPROVED' && booking.status !== 'APPROVED') {
    return { sent: false, reason: 'BOOKING_NOT_APPROVED' };
  }
  if (event === 'DECLINED' && booking.status !== 'REJECTED') {
    return { sent: false, reason: 'BOOKING_NOT_REJECTED' };
  }

  const { subject, text, html } = buildBookingEmailContent(
    event,
    booking,
    decisionNotes,
    language
  );

  const supportReplyTo =
    process.env.SUPPORT_REPLY_TO_EMAIL?.trim() ||
    process.env.EMAIL_FROM?.trim() ||
    null;

  return deliverWithOutbox({
    eventKey: `booking:${booking.id}:${event}`,
    eventType: `BOOKING_${event}`,
    bookingId: booking.id,
    to: booking.requesterEmail,
    replyTo: supportReplyTo,
    subject,
    text,
    html,
  });
}

export async function sendAdminNewBookingNoticeEmail(
  booking: Booking,
  hall?: Hall | null
): Promise<EmailDispatchResult> {
  const adminRecipient =
    process.env.ADMIN_NOTIFICATION_EMAIL?.trim() || 'vrushijain1008@gmail.com';
  const base =
    process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/$/, '') || 'http://localhost:3000';
  const queueUrl = `${base}/admin/queue`;
  const hallName = hall?.name || booking.hallName || 'Community Hall';
  const dateStr = formatDateInAppTz(booking.startTime);
  const timeRange = `${formatTimeInAppTz(booking.startTime)} – ${formatTimeInAppTz(
    booking.endTime
  )} (${getTimezoneLabel()})`;

  const subject = `New Booking Request (${booking.referenceNumber}) — ${hallName}`;
  const text = [
    'A new community hall booking request has been submitted for review.',
    '',
    `Request Reference: ${booking.referenceNumber}`,
    `Hall: ${hallName}`,
    `Event: ${booking.eventName} (${booking.eventType})`,
    `Date: ${dateStr}`,
    `Time: ${timeRange}`,
    `Status: ${booking.status}`,
    '',
    `Next Steps: Review and approve or decline this request in the Admin Queue: ${queueUrl}`,
  ].join('\n');

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #1C1917; background: #FBF9F5; padding: 24px; border: 1px solid #E5DFD5; border-radius: 12px;">
      <div style="margin-bottom: 12px;">
        <span style="display: inline-block; padding: 4px 10px; border-radius: 999px; background: #B45309; color: #FFFFFF; font-size: 11px; font-weight: bold;">
          NEW REQUEST • ${escapeHtml(booking.status)}
        </span>
      </div>
      <h2 style="margin: 0 0 10px; font-size: 18px;">New Booking Request Received</h2>
      <div style="background: #FFFFFF; border: 1px solid #E5DFD5; border-radius: 8px; padding: 14px; margin-bottom: 16px; font-size: 13px;">
        <p style="margin: 0 0 6px;"><strong>Reference:</strong> <code>${escapeHtml(booking.referenceNumber)}</code></p>
        <p style="margin: 0 0 6px;"><strong>Hall:</strong> ${escapeHtml(hallName)}</p>
        <p style="margin: 0 0 6px;"><strong>Event:</strong> ${escapeHtml(booking.eventName)} (${escapeHtml(booking.eventType)})</p>
        <p style="margin: 0 0 6px;"><strong>Date:</strong> ${escapeHtml(dateStr)}</p>
        <p style="margin: 0 0 6px;"><strong>Time:</strong> ${escapeHtml(timeRange)}</p>
        <p style="margin: 0;"><strong>Status:</strong> ${escapeHtml(booking.status)}</p>
      </div>
      <a href="${escapeHtml(queueUrl)}" style="display: inline-block; background: #1A3B2B; color: #FFFFFF; text-decoration: none; padding: 10px 16px; border-radius: 6px; font-size: 13px; font-weight: bold;">
        Review in Admin Queue
      </a>
    </div>
  `.trim();

  return deliverWithOutbox({
    eventKey: `booking:${booking.id}:RECEIVED_ADMIN`,
    eventType: 'BOOKING_RECEIVED_ADMIN',
    bookingId: booking.id,
    to: adminRecipient,
    replyTo: booking.requesterEmail,
    subject,
    text,
    html,
  });
}

/**
 * Sends a booking receipt email with itemized charges, payment status/method,
 * secure printable receipt link, and PDF attachment.
 */
export async function sendBookingReceiptEmail(
  booking: Booking,
  hall?: Hall | null,
  decisionNotes?: string,
  payment?: BookingPaymentRecord | null,
  language?: AppLanguage
): Promise<EmailDispatchResult> {
  if (!booking.requesterEmail) {
    return { sent: false, reason: 'MISSING_RECIPIENT_EMAIL' };
  }

  const lang = normalizeLanguage(language || booking.preferredLanguage);
  const paymentCopy = PAYMENT_INSTRUCTIONS[lang];
  const receipt = buildBookingReceiptData(booking, hall, payment);
  const secureReceiptUrl = getSecureReceiptUrl(booking, 'html');
  const statusUrl = getStatusPageUrl(booking.referenceNumber);
  const pdfBuffer = Buffer.from(await generateReceiptPdfBuffer(receipt));
  const pdfFilename = `Receipt-${booking.referenceNumber}.pdf`;

  const isConfirmed = booking.status === 'APPROVED';
  const venueAccess =
    isConfirmed && hall ? await getVenueAccessForHall(hall).catch(() => null) : null;
  const setupOpensStr = venueAccess
    ? formatTimeInAppTz(
        new Date(new Date(booking.startTime).getTime() - venueAccess.setupMinutesBefore * 60 * 1000).toISOString()
      )
    : null;
  const clearByStr = venueAccess
    ? formatTimeInAppTz(
        new Date(new Date(booking.endTime).getTime() + venueAccess.teardownMinutesAfter * 60 * 1000).toISOString()
      )
    : null;
  const subject =
    lang === 'kn'
      ? isConfirmed
        ? `ಬುಕಿಂಗ್ ದೃಢೀಕರಣ ಮತ್ತು ರಶೀದಿ — ${receipt.referenceNumber} (${receipt.hallName})`
        : `ಬುಕಿಂಗ್ ವಿನಂತಿ ರಶೀದಿ — ${receipt.referenceNumber} (${receipt.hallName})`
      : isConfirmed
      ? `Booking Confirmation & Receipt — ${receipt.referenceNumber} (${receipt.hallName})`
      : `Booking Request Receipt — ${receipt.referenceNumber} (${receipt.hallName})`;

  const text = [
    `${lang === 'kn' ? 'ನಮಸ್ಕಾರ' : 'Hello'} ${receipt.customerName},`,
    '',
    lang === 'kn'
      ? isConfirmed
        ? 'ನಿಮ್ಮ ಭವನ ಬುಕಿಂಗ್ ದೃಢೀಕರಿಸಲ್ಪಟ್ಟಿದೆ. ನಿಮ್ಮ ಅಧಿಕೃತ PDF ರಶೀದಿಯನ್ನು ಲಗತ್ತಿಸಲಾಗಿದೆ.'
        : 'ನಿಮ್ಮ ಭವನ ಬುಕಿಂಗ್ ವಿನಂತಿಯನ್ನು ಸಲ್ಲಿಸಿದ್ದಕ್ಕಾಗಿ ಧನ್ಯವಾದಗಳು. ವಿವರವಾದ ರಶೀದಿಯನ್ನು ಲಗತ್ತಿಸಲಾಗಿದೆ.'
      : isConfirmed
      ? 'Your hall booking is confirmed. Your official receipt is attached as a PDF and summarized below.'
      : 'Thank you for submitting your hall booking request. Your itemized receipt is attached as a PDF and summarized below.',
    '',
    `Booking Reference: ${receipt.referenceNumber}`,
    `Customer Name: ${receipt.customerName}`,
    `Hall Name: ${receipt.hallName}`,
    `Hall Address: ${receipt.hallAddress}`,
    `Event Date: ${receipt.eventDate}`,
    `Event Time: ${receipt.eventTimeRange}`,
    `Duration: ${receipt.durationHours} hour(s)`,
    '',
    'Itemized Charges:',
    `- Base Rental (${receipt.durationHours}h x Rs. ${receipt.hourlyRate.toLocaleString('en-IN')}/hr): Rs. ${receipt.baseRentalFee.toLocaleString('en-IN')}`,
    `- ${paymentCopy.requiredDepositLabel} (25%, min Rs. 500): Rs. ${receipt.securityDeposit.toLocaleString('en-IN')}`,
    `Total Amount: Rs. ${receipt.totalAmount.toLocaleString('en-IN')}`,
    `Payment Status: ${receipt.paymentStatus}`,
    `Payment Method: ${receipt.paymentMethod}`,
    ...(isConfirmed ? ['', paymentCopy.paymentTermsSummary] : []),
    ...(isConfirmed && venueAccess
      ? [
          '',
          'Venue Access Instructions (Private to Booker):',
          `- Arrival Details: ${venueAccess.arrivalDetails}`,
          `- Entry Instructions: ${venueAccess.entryInstructions}`,
          `- Setup Window: Opens at ${setupOpensStr} (${venueAccess.setupMinutesBefore} mins prior); Premises clear by ${clearByStr} (${venueAccess.teardownMinutesAfter} mins after end)`,
          ...(venueAccess.setupNotes ? [`- Setup Notes: ${venueAccess.setupNotes}`] : []),
          `- Staff Contact: ${venueAccess.staffContactName} (${venueAccess.staffContactRole}) • ${venueAccess.staffContactPhone} • ${venueAccess.staffContactEmail}`,
        ]
      : []),
    ...(isConfirmed
      ? [
          '',
          'Next Steps:',
          '1. Save or print the attached PDF receipt for venue check-in.',
          '2. Settle any applicable rental and refundable security deposit per Payment Terms.',
          '3. Arrive at the hall on schedule with your booking reference and valid ID.',
        ]
      : []),
    ...(decisionNotes ? ['', `Staff Notes: ${decisionNotes}`] : []),
    '',
    `View / Print Receipt (Secure Link): ${secureReceiptUrl}`,
    `Track Request Status: ${statusUrl}`,
    '',
    '— CivicSpaces Municipal Facilities Division',
  ].join('\n');

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 620px; margin: 0 auto; color: #1C1917; background: #FBF9F5; padding: 24px; border: 1px solid #E5DFD5; border-radius: 12px;">
      <div style="margin-bottom: 14px;">
        <span style="display: inline-block; padding: 4px 10px; border-radius: 999px; background: ${isConfirmed ? '#1A3B2B' : '#B45309'}; color: #FFFFFF; font-size: 11px; font-weight: bold;">
          ${isConfirmed ? 'CONFIRMED BOOKING RECEIPT' : 'BOOKING REQUEST RECEIPT'}
        </span>
      </div>
      <h2 style="margin: 0 0 10px; font-size: 20px; color: #1C1917;">
        ${isConfirmed ? 'Booking Confirmed — Official Receipt' : 'Booking Request Received — Receipt'}
      </h2>
      <p style="margin: 0 0 16px; font-size: 13px; color: #4D4841; line-height: 1.5;">
        Hello ${escapeHtml(receipt.customerName)}, your PDF receipt is attached to this email.
      </p>
      <div style="background: #FFFFFF; border: 1px solid #E5DFD5; border-radius: 8px; padding: 16px; margin-bottom: 16px; font-size: 13px;">
        <p style="margin: 0 0 6px;"><strong>Booking Reference:</strong> <code>${escapeHtml(receipt.referenceNumber)}</code></p>
        <p style="margin: 0 0 6px;"><strong>Customer Name:</strong> ${escapeHtml(receipt.customerName)}</p>
        <p style="margin: 0 0 6px;"><strong>Hall Name:</strong> ${escapeHtml(receipt.hallName)}</p>
        <p style="margin: 0 0 6px;"><strong>Hall Address:</strong> ${escapeHtml(receipt.hallAddress)}</p>
        <p style="margin: 0 0 6px;"><strong>Event Date &amp; Time:</strong> ${escapeHtml(receipt.eventDate)} • ${escapeHtml(receipt.eventTimeRange)}</p>
        <p style="margin: 0;"><strong>Duration:</strong> ${receipt.durationHours} hour(s)</p>
      </div>
      <div style="background: #FFFFFF; border: 1px solid #E5DFD5; border-radius: 8px; padding: 16px; margin-bottom: 16px; font-size: 13px;">
        <div style="font-weight: bold; margin-bottom: 8px; color: #1A3B2B;">Itemized Charges</div>
        <div style="display: flex; justify-content: space-between; margin-bottom: 4px;">
          <span>Base Rental (${receipt.durationHours}h × ₹${receipt.hourlyRate.toLocaleString('en-IN')}/hr)</span>
          <strong>₹${receipt.baseRentalFee.toLocaleString('en-IN')}</strong>
        </div>
        <div style="display: flex; justify-content: space-between; margin-bottom: 8px;">
          <span>Refundable Security Deposit (25%, min ₹500)</span>
          <strong>₹${receipt.securityDeposit.toLocaleString('en-IN')}</strong>
        </div>
        <div style="display: flex; justify-content: space-between; padding-top: 8px; border-top: 1px solid #E5DFD5; font-size: 14px;">
          <strong>Total Amount</strong>
          <strong style="color: #1A3B2B;">₹${receipt.totalAmount.toLocaleString('en-IN')}</strong>
        </div>
        <p style="margin: 10px 0 4px; font-size: 12px; color: #4D4841;"><strong>Payment Status:</strong> ${escapeHtml(receipt.paymentStatus)}</p>
        <p style="margin: 0; font-size: 12px; color: #4D4841;"><strong>Payment Method:</strong> ${escapeHtml(receipt.paymentMethod)}</p>
        ${
          isConfirmed && venueAccess
            ? `<div style="margin-top: 12px; padding: 12px; border-radius: 8px; background: #EBF3EE; border: 1px solid #C6DFCE; font-size: 12px; color: #1C1917;">
                <div style="font-weight: bold; color: #1A3B2B; margin-bottom: 6px;">Venue Access Instructions (Private to Booker)</div>
                <p style="margin: 0 0 6px; color: #37332E;"><strong>Arrival Details:</strong> ${escapeHtml(venueAccess.arrivalDetails)}</p>
                <p style="margin: 0 0 6px; color: #37332E;"><strong>Entry Instructions:</strong> ${escapeHtml(venueAccess.entryInstructions)}</p>
                <p style="margin: 0 0 6px; color: #37332E;"><strong>Setup &amp; Teardown:</strong> Setup opens at ${escapeHtml(setupOpensStr || '')} (${venueAccess.setupMinutesBefore} mins prior). Clear premises by ${escapeHtml(clearByStr || '')} (${venueAccess.teardownMinutesAfter} mins after end).${venueAccess.setupNotes ? ' ' + escapeHtml(venueAccess.setupNotes) : ''}</p>
                <p style="margin: 0; color: #37332E;"><strong>Staff Contact:</strong> ${escapeHtml(venueAccess.staffContactName)} (${escapeHtml(venueAccess.staffContactRole)}) • ${escapeHtml(venueAccess.staffContactPhone)} • ${escapeHtml(venueAccess.staffContactEmail)}</p>
              </div>`
            : ''
        }
        ${
          isConfirmed
            ? `<div style="margin-top: 12px; padding-top: 10px; border-top: 1px solid #E5DFD5; font-size: 12px; color: #1C1917;"><strong>Next Steps:</strong><ol style="margin: 6px 0 0; padding-left: 18px; color: #4D4841;"><li>Save or print the attached PDF receipt for venue check-in.</li><li>Settle the rental fee and refundable deposit per Payment Terms.</li><li>Present your booking reference (${escapeHtml(receipt.referenceNumber)}) upon arrival.</li></ol></div>`
            : ''
        }
        ${decisionNotes ? `<p style="margin: 10px 0 0; font-size: 12px; color: #4D4841;"><strong>Staff Notes:</strong> ${escapeHtml(decisionNotes)}</p>` : ''}
      </div>
      <div style="display: flex; gap: 10px; flex-wrap: wrap;">
        <a href="${escapeHtml(secureReceiptUrl)}" style="display: inline-block; background: #1A3B2B; color: #FFFFFF; text-decoration: none; padding: 10px 16px; border-radius: 6px; font-size: 13px; font-weight: bold;">
          View / Print Receipt
        </a>
        <a href="${escapeHtml(statusUrl)}" style="display: inline-block; background: #FFFFFF; color: #1A3B2B; border: 1px solid #1A3B2B; text-decoration: none; padding: 10px 16px; border-radius: 6px; font-size: 13px; font-weight: bold;">
          Track Request Status
        </a>
      </div>
    </div>
  `.trim();

  const supportReplyTo =
    process.env.SUPPORT_REPLY_TO_EMAIL?.trim() ||
    process.env.EMAIL_FROM?.trim() ||
    null;

  return deliverWithOutbox({
    eventKey: `booking:${booking.id}:${isConfirmed ? 'APPROVED_CUSTOMER' : 'RECEIVED_CUSTOMER'}`,
    eventType: isConfirmed ? 'BOOKING_APPROVED_CUSTOMER' : 'BOOKING_RECEIVED_CUSTOMER',
    bookingId: booking.id,
    to: booking.requesterEmail,
    replyTo: supportReplyTo,
    subject,
    text,
    html,
    attachments: [
      {
        filename: pdfFilename,
        contentBuffer: pdfBuffer,
        contentType: 'application/pdf',
      },
    ],
  });
}

/**
 * Notifies facility staff when a visitor submits a change or cancellation request
 * from the public tracking page.
 */
export async function sendStaffModificationAlertEmail(params: {
  requestType: 'CHANGE' | 'CANCELLATION';
  booking: Booking;
  reason: string;
  requestedChanges?: string;
}): Promise<EmailDispatchResult> {
  const staffEmail =
    process.env.STAFF_NOTIFICATION_EMAIL?.trim() ||
    process.env.ADMIN_EMAIL?.trim() ||
    process.env.SMTP_USER?.trim() ||
    process.env.EMAIL_FROM?.trim();

  if (!staffEmail) {
    return { sent: false, reason: 'STAFF_EMAIL_NOT_CONFIGURED' };
  }

  const { requestType, booking, reason, requestedChanges } = params;
  const siteBase =
    process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/$/, '') || 'http://localhost:3000';
  const adminQueueUrl = `${siteBase}/admin/queue`;
  const label = requestType === 'CANCELLATION' ? 'Cancellation Request' : 'Change Request';
  const subject = `[Admin Action] Visitor ${label} — ${booking.referenceNumber} (${booking.hallName || 'Community Hall'})`;

  const text = [
    `A visitor submitted a ${label} from the tracking page.`,
    '',
    `Reference: ${booking.referenceNumber}`,
    `Current Status: ${booking.status}`,
    `Venue: ${booking.hallName || 'Community Hall'}`,
    `Event: ${booking.eventName}`,
    `Date: ${formatDateInAppTz(booking.startTime)} (${formatTimeInAppTz(booking.startTime)} – ${formatTimeInAppTz(booking.endTime)})`,
    `Requester: ${booking.requesterName} (${booking.requesterEmail})`,
    `Reason: ${reason}`,
    ...(requestedChanges ? [`Requested Changes: ${requestedChanges}`] : []),
    '',
    booking.status === 'APPROVED' && requestType === 'CANCELLATION'
      ? 'Note: The approved time slot remains BLOCKED until staff confirm the cancellation in the Admin Portal.'
      : '',
    `Review in Admin Queue: ${adminQueueUrl}`,
  ]
    .filter(Boolean)
    .join('\n');

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #1C1917; background: #FBF9F5; padding: 24px; border: 1px solid #E5DFD5; border-radius: 12px;">
      <h2 style="margin: 0 0 12px; font-size: 18px; color: #18283E;">Visitor ${escapeHtml(label)}</h2>
      <p style="font-size: 13px; color: #4D4841; line-height: 1.5;">
        <strong>Reference:</strong> ${escapeHtml(booking.referenceNumber)} (${escapeHtml(booking.status)})<br/>
        <strong>Venue:</strong> ${escapeHtml(booking.hallName || 'Community Hall')}<br/>
        <strong>Event:</strong> ${escapeHtml(booking.eventName)}<br/>
        <strong>Requester:</strong> ${escapeHtml(booking.requesterName)} (${escapeHtml(booking.requesterEmail)})<br/>
        <strong>Reason:</strong> ${escapeHtml(reason)}
        ${requestedChanges ? `<br/><strong>Requested Changes:</strong> ${escapeHtml(requestedChanges)}` : ''}
      </p>
      ${
        booking.status === 'APPROVED' && requestType === 'CANCELLATION'
          ? '<p style="font-size: 12px; color: #9A3412; background: #FAEEE8; padding: 10px; border-radius: 6px;"><strong>Slot Locked:</strong> The approved time slot will NOT be released until staff confirm the cancellation.</p>'
          : ''
      }
      <a href="${escapeHtml(adminQueueUrl)}" style="display: inline-block; margin-top: 10px; background: #18283E; color: #FFFFFF; text-decoration: none; padding: 10px 16px; border-radius: 6px; font-size: 13px; font-weight: bold;">
        Open Admin Request Queue
      </a>
    </div>
  `.trim();

  const fromAddress =
    process.env.EMAIL_FROM?.trim() ||
    process.env.SMTP_USER?.trim() ||
    'CivicSpaces <noreply@civicspaces.local>';

  const resendApiKey = process.env.RESEND_API_KEY?.trim();
  if (resendApiKey) {
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ from: fromAddress, to: [staffEmail], subject, text, html }),
      });
      return res.ok
        ? { sent: true, provider: 'resend' }
        : { sent: false, provider: 'resend', reason: `HTTP_${res.status}` };
    } catch {
      return { sent: false, provider: 'resend', reason: 'NETWORK_ERROR' };
    }
  }

  const smtpHost = process.env.SMTP_HOST?.trim();
  const smtpUser = process.env.SMTP_USER?.trim();
  const smtpPass = process.env.SMTP_PASS;
  const smtpPort = Number(process.env.SMTP_PORT || '587');
  const smtpSecure = process.env.SMTP_SECURE === 'true' || smtpPort === 465;

  if (smtpHost && smtpUser && smtpPass) {
    try {
      const transporter = nodemailer.createTransport({
        host: smtpHost,
        port: smtpPort,
        secure: smtpSecure,
        auth: { user: smtpUser, pass: smtpPass },
      });
      await transporter.sendMail({ from: fromAddress, to: staffEmail, subject, text, html });
      return { sent: true, provider: 'smtp' };
    } catch {
      return { sent: false, provider: 'smtp', reason: 'SMTP_SEND_FAILED' };
    }
  }

  return { sent: false, reason: 'EMAIL_NOT_CONFIGURED' };
}

/**
 * Notifies the booking user when staff report hall damage or assess a penalty,
 * including the repair estimate, dispute deadline, and link to /my-requests.
 */
export async function sendDamageReportNotificationEmail(params: {
  booking: Booking;
  report: DamageReport;
}): Promise<EmailDispatchResult> {
  const { booking, report } = params;
  if (!booking.requesterEmail) {
    return { sent: false, reason: 'MISSING_RECIPIENT_EMAIL' };
  }

  const siteBase =
    process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/$/, '') || 'http://localhost:3000';
  const accountUrl = `${siteBase}/my-requests`;
  const deadlineLabel = report.disputeDeadline
    ? formatDateInAppTz(report.disputeDeadline)
    : '7 days from notice';

  const subject = `Hall Inspection Notice (${report.status.replace('_', ' ')}) — ${booking.referenceNumber}`;
  const text = [
    `Hello ${booking.requesterName},`,
    '',
    `An inspection report has been recorded for your booking ${booking.referenceNumber} at ${report.hallName}.`,
    `Status: ${report.status}`,
    `Inspection Notes: ${report.damageDescription}`,
    `Repair Estimate: Rs. ${report.repairCost.toLocaleString('en-IN')}`,
    ...(report.penaltyAmount ? [`Assessed Penalty: Rs. ${report.penaltyAmount.toLocaleString('en-IN')}`] : []),
    `Dispute Deadline: ${deadlineLabel}`,
    '',
    `View details or submit a dispute in your account: ${accountUrl}`,
  ].join('\n');

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #1C1917; background: #FBF9F5; padding: 24px; border: 1px solid #E5DFD5; border-radius: 12px;">
      <h2 style="margin: 0 0 12px; font-size: 18px; color: #B42318;">Hall Inspection &amp; Damage Report Notice</h2>
      <p style="font-size: 13px; color: #4D4841; line-height: 1.5;">
        Hello ${escapeHtml(booking.requesterName)},<br/><br/>
        Staff have recorded a post-event inspection report for booking <strong>${escapeHtml(booking.referenceNumber)}</strong> at <strong>${escapeHtml(report.hallName)}</strong>.
      </p>
      <div style="background: #FFFFFF; border: 1px solid #E5DFD5; border-radius: 8px; padding: 14px; font-size: 13px; margin: 14px 0;">
        <p style="margin: 0 0 6px;"><strong>Status:</strong> ${escapeHtml(report.status)}</p>
        <p style="margin: 0 0 6px;"><strong>Findings:</strong> ${escapeHtml(report.damageDescription)}</p>
        <p style="margin: 0 0 6px;"><strong>Repair Estimate:</strong> ₹${report.repairCost.toLocaleString('en-IN')}</p>
        ${report.penaltyAmount ? `<p style="margin: 0 0 6px;"><strong>Penalty Amount:</strong> ₹${report.penaltyAmount.toLocaleString('en-IN')}</p>` : ''}
        <p style="margin: 0;"><strong>Dispute Deadline:</strong> ${escapeHtml(deadlineLabel)}</p>
      </div>
      <a href="${escapeHtml(accountUrl)}" style="display: inline-block; background: #1A3B2B; color: #FFFFFF; text-decoration: none; padding: 10px 16px; border-radius: 6px; font-size: 13px; font-weight: bold;">
        View Report or Submit Dispute
      </a>
    </div>
  `.trim();

  const fromAddress =
    process.env.EMAIL_FROM?.trim() ||
    process.env.SMTP_USER?.trim() ||
    'CivicSpaces <noreply@civicspaces.local>';

  const resendApiKey = process.env.RESEND_API_KEY?.trim();
  if (resendApiKey) {
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ from: fromAddress, to: [booking.requesterEmail], subject, text, html }),
      });
      return res.ok
        ? { sent: true, provider: 'resend' }
        : { sent: false, provider: 'resend', reason: `HTTP_${res.status}` };
    } catch {
      return { sent: false, provider: 'resend', reason: 'NETWORK_ERROR' };
    }
  }

  const smtpHost = process.env.SMTP_HOST?.trim();
  const smtpUser = process.env.SMTP_USER?.trim();
  const smtpPass = process.env.SMTP_PASS;
  const smtpPort = Number(process.env.SMTP_PORT || '587');
  const smtpSecure = process.env.SMTP_SECURE === 'true' || smtpPort === 465;

  if (smtpHost && smtpUser && smtpPass) {
    try {
      const transporter = nodemailer.createTransport({
        host: smtpHost,
        port: smtpPort,
        secure: smtpSecure,
        auth: { user: smtpUser, pass: smtpPass },
      });
      await transporter.sendMail({ from: fromAddress, to: booking.requesterEmail, subject, text, html });
      return { sent: true, provider: 'smtp' };
    } catch {
      return { sent: false, provider: 'smtp', reason: 'SMTP_SEND_FAILED' };
    }
  }

  return { sent: false, reason: 'EMAIL_NOT_CONFIGURED' };
}

/**
 * Notifies the next waitlist person when a previously blocked hall slot opens,
 * giving them a limited claim window to submit a booking request.
 */
export async function sendWaitlistSlotOpenEmail(params: {
  entry: WaitlistEntry;
  hallSlug?: string;
}): Promise<EmailDispatchResult> {
  const { entry, hallSlug } = params;
  if (!entry.requesterEmail) {
    return { sent: false, reason: 'MISSING_RECIPIENT_EMAIL' };
  }

  const siteBase =
    process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/$/, '') || 'http://localhost:3000';
  const claimUrl = hallSlug
    ? `${siteBase}/halls/${encodeURIComponent(hallSlug)}?date=${encodeURIComponent(entry.bookingDate)}`
    : `${siteBase}/request?hallId=${encodeURIComponent(entry.hallId)}&date=${encodeURIComponent(entry.bookingDate)}`;
  const expiresLabel = entry.expiresAt
    ? `${formatDateInAppTz(entry.expiresAt)} ${formatTimeInAppTz(entry.expiresAt)} (${getTimezoneLabel()})`
    : 'within 4 hours';

  const subject = `Slot Opened — ${entry.hallName} on ${entry.bookingDate} (Limited Time to Claim)`;
  const text = [
    `Hello ${entry.requesterName},`,
    '',
    `Good news! A slot you joined the waitlist for at ${entry.hallName} is now open:`,
    `Date: ${entry.bookingDate}`,
    `Requested Time: ${entry.startTime} – ${entry.endTime}`,
    `Claim Deadline: ${expiresLabel}`,
    '',
    `Submit your booking request before the deadline: ${claimUrl}`,
  ].join('\n');

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #1C1917; background: #FBF9F5; padding: 24px; border: 1px solid #E5DFD5; border-radius: 12px;">
      <h2 style="margin: 0 0 12px; font-size: 18px; color: #1A3B2B;">Waitlist Slot Now Available!</h2>
      <p style="font-size: 13px; color: #4D4841; line-height: 1.5;">
        Hello ${escapeHtml(entry.requesterName)},<br/><br/>
        A slot you waitlisted for at <strong>${escapeHtml(entry.hallName)}</strong> on <strong>${escapeHtml(entry.bookingDate)}</strong> (${escapeHtml(entry.startTime)} – ${escapeHtml(entry.endTime)}) has just opened.
      </p>
      <p style="font-size: 12px; color: #9A3412; background: #FAEEE8; padding: 10px; border-radius: 6px;">
        <strong>Limited Claim Window:</strong> Please submit your booking request before <strong>${escapeHtml(expiresLabel)}</strong>.
      </p>
      <a href="${escapeHtml(claimUrl)}" style="display: inline-block; margin-top: 10px; background: #1A3B2B; color: #FFFFFF; text-decoration: none; padding: 10px 16px; border-radius: 6px; font-size: 13px; font-weight: bold;">
        Claim Slot &amp; Submit Request
      </a>
    </div>
  `.trim();

  const fromAddress =
    process.env.EMAIL_FROM?.trim() ||
    process.env.SMTP_USER?.trim() ||
    'CivicSpaces <noreply@civicspaces.local>';

  const resendApiKey = process.env.RESEND_API_KEY?.trim();
  if (resendApiKey) {
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ from: fromAddress, to: [entry.requesterEmail], subject, text, html }),
      });
      return res.ok
        ? { sent: true, provider: 'resend' }
        : { sent: false, provider: 'resend', reason: `HTTP_${res.status}` };
    } catch {
      return { sent: false, provider: 'resend', reason: 'NETWORK_ERROR' };
    }
  }

  const smtpHost = process.env.SMTP_HOST?.trim();
  const smtpUser = process.env.SMTP_USER?.trim();
  const smtpPass = process.env.SMTP_PASS;
  const smtpPort = Number(process.env.SMTP_PORT || '587');
  const smtpSecure = process.env.SMTP_SECURE === 'true' || smtpPort === 465;

  if (smtpHost && smtpUser && smtpPass) {
    try {
      const transporter = nodemailer.createTransport({
        host: smtpHost,
        port: smtpPort,
        secure: smtpSecure,
        auth: { user: smtpUser, pass: smtpPass },
      });
      await transporter.sendMail({ from: fromAddress, to: entry.requesterEmail, subject, text, html });
      return { sent: true, provider: 'smtp' };
    } catch {
      return { sent: false, provider: 'smtp', reason: 'SMTP_SEND_FAILED' };
    }
  }

  return { sent: false, reason: 'EMAIL_NOT_CONFIGURED' };
}

export async function sendMaintenanceImpactEmail(params: {
  booking: Booking;
  maintenance: {
    title: string;
    reason: string;
    hallName?: string;
    startTime: string;
    endTime: string;
  };
}): Promise<EmailDispatchResult> {
  const { booking, maintenance } = params;
  const appUrl =
    process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/$/, '') || 'http://localhost:3000';
  const trackUrl = `${appUrl}/track?ref=${encodeURIComponent(booking.referenceNumber)}`;
  const tzLabel = getTimezoneLabel();
  const maintWindowText = `${formatDateInAppTz(maintenance.startTime)} ${formatTimeInAppTz(
    maintenance.startTime
  )} – ${formatDateInAppTz(maintenance.endTime)} ${formatTimeInAppTz(
    maintenance.endTime
  )} (${tzLabel})`;

  const subject = `Important Maintenance Notice for Booking ${booking.referenceNumber} (${maintenance.hallName || booking.hallName || 'Community Hall'})`;

  const text = [
    `Hello ${booking.requesterName},`,
    '',
    `A facility maintenance closure has been scheduled that overlaps with your approved booking (${booking.referenceNumber}) for "${booking.eventName}" at ${maintenance.hallName || booking.hallName || 'Community Hall'}.`,
    '',
    `Maintenance Work: ${maintenance.title}`,
    `Details: ${maintenance.reason}`,
    `Closure Window: ${maintWindowText}`,
    '',
    `Please review your booking status or request a reschedule/cancellation here: ${trackUrl}`,
    '',
    'CivicSpaces Facility Operations',
  ].join('\n');

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #1C1917; background: #FBF9F5; padding: 24px; border: 1px solid #E5DFD5; border-radius: 12px;">
      <h2 style="margin: 0 0 12px; font-size: 18px; color: #B42318;">Facility Maintenance Notice</h2>
      <p style="font-size: 13px; color: #4D4841; line-height: 1.5;">
        Hello ${escapeHtml(booking.requesterName)},<br/><br/>
        A maintenance closure has been scheduled that may affect your approved booking <strong>${escapeHtml(booking.referenceNumber)}</strong> (<em>${escapeHtml(booking.eventName)}</em>) at <strong>${escapeHtml(maintenance.hallName || booking.hallName || 'Community Hall')}</strong>.
      </p>
      <div style="background: #FAEEE8; border: 1px solid #F1CEBF; padding: 12px; border-radius: 8px; font-size: 13px; margin: 14px 0;">
        <strong>Work Scheduled:</strong> ${escapeHtml(maintenance.title)}<br/>
        <strong>Description:</strong> ${escapeHtml(maintenance.reason)}<br/>
        <strong>Closure Window:</strong> ${escapeHtml(maintWindowText)}
      </div>
      <a href="${escapeHtml(trackUrl)}" style="display: inline-block; margin-top: 8px; background: #1A3B2B; color: #FFFFFF; text-decoration: none; padding: 10px 16px; border-radius: 6px; font-size: 13px; font-weight: bold;">
        View Booking &amp; Reschedule Options
      </a>
    </div>
  `.trim();

  const fromAddress =
    process.env.EMAIL_FROM?.trim() ||
    process.env.SMTP_USER?.trim() ||
    'CivicSpaces <noreply@civicspaces.local>';

  const resendApiKey = process.env.RESEND_API_KEY?.trim();
  if (resendApiKey) {
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ from: fromAddress, to: [booking.requesterEmail], subject, text, html }),
      });
      return res.ok
        ? { sent: true, provider: 'resend' }
        : { sent: false, provider: 'resend', reason: `HTTP_${res.status}` };
    } catch {
      return { sent: false, provider: 'resend', reason: 'NETWORK_ERROR' };
    }
  }

  const smtpHost = process.env.SMTP_HOST?.trim();
  const smtpUser = process.env.SMTP_USER?.trim();
  const smtpPass = process.env.SMTP_PASS;
  const smtpPort = Number(process.env.SMTP_PORT || '587');
  const smtpSecure = process.env.SMTP_SECURE === 'true' || smtpPort === 465;

  if (smtpHost && smtpUser && smtpPass) {
    try {
      const transporter = nodemailer.createTransport({
        host: smtpHost,
        port: smtpPort,
        secure: smtpSecure,
        auth: { user: smtpUser, pass: smtpPass },
      });
      await transporter.sendMail({ from: fromAddress, to: booking.requesterEmail, subject, text, html });
      return { sent: true, provider: 'smtp' };
    } catch {
      return { sent: false, provider: 'smtp', reason: 'SMTP_SEND_FAILED' };
    }
  }

  return { sent: false, reason: 'EMAIL_NOT_CONFIGURED' };
}

export async function sendFeedbackInvitationEmail(params: {
  booking: Booking;
}): Promise<EmailDispatchResult> {
  const { booking } = params;
  if (!booking.requesterEmail) {
    return { sent: false, reason: 'MISSING_RECIPIENT_EMAIL' };
  }

  const siteBase =
    process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/$/, '') || 'http://localhost:3000';
  const feedbackUrl = `${siteBase}/feedback?ref=${encodeURIComponent(booking.referenceNumber)}`;

  const subject = `How was your event at ${booking.hallName || 'Community Hall'}? (${booking.referenceNumber})`;
  const text = [
    `Hello ${booking.requesterName},`,
    '',
    `Thank you for hosting "${booking.eventName}" at ${booking.hallName || 'Community Hall'} (${booking.referenceNumber}).`,
    'We would appreciate your quick rating on cleanliness, accessibility, facilities, and the booking process:',
    feedbackUrl,
    '',
    'CivicSpaces Facility Operations',
  ].join('\n');

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #1C1917; background: #FBF9F5; padding: 24px; border: 1px solid #E5DFD5; border-radius: 12px;">
      <h2 style="margin: 0 0 12px; font-size: 18px; color: #1A3B2B;">Share Your Post-Event Feedback</h2>
      <p style="font-size: 13px; color: #4D4841; line-height: 1.5;">
        Hello ${escapeHtml(booking.requesterName)},<br/><br/>
        Thank you for hosting <strong>${escapeHtml(booking.eventName)}</strong> at <strong>${escapeHtml(booking.hallName || 'Community Hall')}</strong> (Reference: <code>${escapeHtml(booking.referenceNumber)}</code>).
      </p>
      <p style="font-size: 13px; color: #4D4841; line-height: 1.5;">
        Please take a minute to rate cleanliness, accessibility, facilities, and the booking process.
      </p>
      <a href="${escapeHtml(feedbackUrl)}" style="display: inline-block; margin-top: 8px; background: #1A3B2B; color: #FFFFFF; text-decoration: none; padding: 10px 16px; border-radius: 6px; font-size: 13px; font-weight: bold;">
        Rate Your Experience
      </a>
    </div>
  `.trim();

  const fromAddress =
    process.env.EMAIL_FROM?.trim() ||
    process.env.SMTP_USER?.trim() ||
    'CivicSpaces <noreply@civicspaces.local>';

  const resendApiKey = process.env.RESEND_API_KEY?.trim();
  if (resendApiKey) {
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ from: fromAddress, to: [booking.requesterEmail], subject, text, html }),
      });
      return res.ok
        ? { sent: true, provider: 'resend' }
        : { sent: false, provider: 'resend', reason: `HTTP_${res.status}` };
    } catch {
      return { sent: false, provider: 'resend', reason: 'NETWORK_ERROR' };
    }
  }

  const smtpHost = process.env.SMTP_HOST?.trim();
  const smtpUser = process.env.SMTP_USER?.trim();
  const smtpPass = process.env.SMTP_PASS;
  const smtpPort = Number(process.env.SMTP_PORT || '587');
  const smtpSecure = process.env.SMTP_SECURE === 'true' || smtpPort === 465;

  if (smtpHost && smtpUser && smtpPass) {
    try {
      const transporter = nodemailer.createTransport({
        host: smtpHost,
        port: smtpPort,
        secure: smtpSecure,
        auth: { user: smtpUser, pass: smtpPass },
      });
      await transporter.sendMail({ from: fromAddress, to: booking.requesterEmail, subject, text, html });
      return { sent: true, provider: 'smtp' };
    } catch {
      return { sent: false, provider: 'smtp', reason: 'SMTP_SEND_FAILED' };
    }
  }

  return { sent: false, reason: 'EMAIL_NOT_CONFIGURED' };
}

export async function sendFeedbackResponseEmail(params: {
  recipientEmail: string;
  recipientName: string;
  referenceNumber: string;
  hallName: string;
  adminResponse: string;
}): Promise<EmailDispatchResult> {
  if (!params.recipientEmail) {
    return { sent: false, reason: 'MISSING_RECIPIENT_EMAIL' };
  }

  const siteBase =
    process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/$/, '') || 'http://localhost:3000';
  const feedbackUrl = `${siteBase}/feedback?ref=${encodeURIComponent(params.referenceNumber)}`;
  const subject = `Staff Response to Your Feedback (${params.referenceNumber})`;
  const text = [
    `Hello ${params.recipientName},`,
    '',
    `Facility staff have responded to your feedback for ${params.hallName} (${params.referenceNumber}):`,
    '',
    params.adminResponse,
    '',
    `View details: ${feedbackUrl}`,
  ].join('\n');

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #1C1917; background: #FBF9F5; padding: 24px; border: 1px solid #E5DFD5; border-radius: 12px;">
      <h2 style="margin: 0 0 12px; font-size: 18px; color: #1A3B2B;">Response to Your Event Feedback</h2>
      <p style="font-size: 13px; color: #4D4841; line-height: 1.5;">
        Hello ${escapeHtml(params.recipientName)},<br/><br/>
        Thank you for reviewing <strong>${escapeHtml(params.hallName)}</strong> (<code>${escapeHtml(params.referenceNumber)}</code>). Here is our team's response:
      </p>
      <div style="background: #EBF3EE; border: 1px solid #CDE3D5; padding: 12px; border-radius: 8px; font-size: 13px; margin: 14px 0; color: #1A3B2B;">
        ${escapeHtml(params.adminResponse)}
      </div>
      <a href="${escapeHtml(feedbackUrl)}" style="display: inline-block; margin-top: 8px; background: #1A3B2B; color: #FFFFFF; text-decoration: none; padding: 10px 16px; border-radius: 6px; font-size: 13px; font-weight: bold;">
        View Feedback &amp; Response
      </a>
    </div>
  `.trim();

  const fromAddress =
    process.env.EMAIL_FROM?.trim() ||
    process.env.SMTP_USER?.trim() ||
    'CivicSpaces <noreply@civicspaces.local>';

  const resendApiKey = process.env.RESEND_API_KEY?.trim();
  if (resendApiKey) {
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ from: fromAddress, to: [params.recipientEmail], subject, text, html }),
      });
      return res.ok
        ? { sent: true, provider: 'resend' }
        : { sent: false, provider: 'resend', reason: `HTTP_${res.status}` };
    } catch {
      return { sent: false, provider: 'resend', reason: 'NETWORK_ERROR' };
    }
  }

  const smtpHost = process.env.SMTP_HOST?.trim();
  const smtpUser = process.env.SMTP_USER?.trim();
  const smtpPass = process.env.SMTP_PASS;
  const smtpPort = Number(process.env.SMTP_PORT || '587');
  const smtpSecure = process.env.SMTP_SECURE === 'true' || smtpPort === 465;

  if (smtpHost && smtpUser && smtpPass) {
    try {
      const transporter = nodemailer.createTransport({
        host: smtpHost,
        port: smtpPort,
        secure: smtpSecure,
        auth: { user: smtpUser, pass: smtpPass },
      });
      await transporter.sendMail({ from: fromAddress, to: params.recipientEmail, subject, text, html });
      return { sent: true, provider: 'smtp' };
    } catch {
      return { sent: false, provider: 'smtp', reason: 'SMTP_SEND_FAILED' };
    }
  }

  return { sent: false, reason: 'EMAIL_NOT_CONFIGURED' };
}


export async function sendSupportReplyEmail(
  ticket: SupportTicket
): Promise<EmailDispatchResult> {
  if (!ticket.requesterEmail) {
    return { sent: false, reason: 'MISSING_RECIPIENT_EMAIL' };
  }

  const base =
    process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/$/, '') || 'http://localhost:3000';
  const trackUrl = `${base}/support?ref=${encodeURIComponent(ticket.ticketReference)}`;
  const subject = `Staff Reply to Your Support Request — ${ticket.ticketReference}`;

  const text = [
    `Hello ${ticket.requesterName},`,
    '',
    `Municipal facility staff have responded to your support ticket (${ticket.ticketReference}).`,
    ...(ticket.bookingReference ? [`Booking Reference: ${ticket.bookingReference}`] : []),
    `Subject: ${ticket.subject}`,
    `Status: ${ticket.status}`,
    '',
    'Staff Response:',
    ticket.staffResponse || '',
    '',
    `Track Replies: ${trackUrl}`,
    '',
    '— CivicSpaces Support Team',
  ].join('\n');

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #1C1917; background: #FBF9F5; padding: 24px; border: 1px solid #E5DFD5; border-radius: 12px;">
      <div style="margin-bottom: 12px;">
        <span style="display: inline-block; padding: 4px 10px; border-radius: 999px; background: #1A3B2B; color: #FFFFFF; font-size: 11px; font-weight: bold;">
          SUPPORT UPDATE • ${escapeHtml(ticket.status)}
        </span>
      </div>
      <h2 style="margin: 0 0 10px; font-size: 18px;">Staff Responded to ${escapeHtml(ticket.ticketReference)}</h2>
      <p style="margin: 0 0 14px; font-size: 13px; color: #4D4841;">
        Hello ${escapeHtml(ticket.requesterName)},<br/>
        Municipal facility staff have replied to your inquiry: <strong>${escapeHtml(ticket.subject)}</strong>.
      </p>
      <div style="background: #FFFFFF; border: 1px solid #E5DFD5; border-radius: 8px; padding: 14px; margin-bottom: 16px; font-size: 13px;">
        <div style="font-weight: bold; color: #1A3B2B; margin-bottom: 6px;">Staff Response</div>
        <p style="margin: 0; white-space: pre-wrap; color: #1C1917;">${escapeHtml(ticket.staffResponse || '')}</p>
      </div>
      <a href="${escapeHtml(trackUrl)}" style="display: inline-block; background: #1A3B2B; color: #FFFFFF; text-decoration: none; padding: 10px 16px; border-radius: 6px; font-size: 13px; font-weight: bold;">
        View Support Ticket
      </a>
    </div>
  `.trim();

  const fromAddress =
    process.env.EMAIL_FROM?.trim() ||
    process.env.SMTP_USER?.trim() ||
    'CivicSpaces <noreply@civicspaces.local>';

  const resendApiKey = process.env.RESEND_API_KEY?.trim();
  if (resendApiKey) {
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromAddress,
          to: [ticket.requesterEmail],
          subject,
          text,
          html,
        }),
      });
      return res.ok
        ? { sent: true, provider: 'resend' }
        : { sent: false, provider: 'resend', reason: `HTTP_${res.status}` };
    } catch {
      return { sent: false, provider: 'resend', reason: 'NETWORK_ERROR' };
    }
  }

  const smtpHost = process.env.SMTP_HOST?.trim();
  const smtpUser = process.env.SMTP_USER?.trim();
  const smtpPass = process.env.SMTP_PASS;
  const smtpPort = Number(process.env.SMTP_PORT || '587');
  const smtpSecure = process.env.SMTP_SECURE === 'true' || smtpPort === 465;

  if (smtpHost && smtpUser && smtpPass) {
    try {
      const transporter = nodemailer.createTransport({
        host: smtpHost,
        port: smtpPort,
        secure: smtpSecure,
        auth: { user: smtpUser, pass: smtpPass },
      });
      await transporter.sendMail({
        from: fromAddress,
        to: ticket.requesterEmail,
        subject,
        text,
        html,
      });
      return { sent: true, provider: 'smtp' };
    } catch {
      return { sent: false, provider: 'smtp', reason: 'SMTP_SEND_FAILED' };
    }
  }

  return { sent: false, reason: 'EMAIL_NOT_CONFIGURED' };
}
