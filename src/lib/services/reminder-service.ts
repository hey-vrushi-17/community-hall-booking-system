import nodemailer from 'nodemailer';
import { Booking, Hall, VenueAccessInstructions } from '@/types';
import { SITE_CONFIG } from '@/lib/config/site-config';
import { isSupabaseConfigured, rethrowNextControlFlowError } from '@/lib/supabase/config';
import { createAdminClient } from '@/lib/supabase/server';
import { bookingStore, getAllBookings } from '@/lib/services/booking-store';
import { getHallById } from '@/lib/services/hall-service';
import { getSystemSettings } from '@/lib/services/settings-store';
import { getVenueAccessForHall } from '@/lib/services/venue-access-service';
import { normalizeLanguage } from '@/lib/i18n/notices';
import { formatDateInAppTz, formatTimeInAppTz, getTimezoneLabel } from '@/lib/utils/timezone';
import { EmailDispatchResult } from '@/lib/services/email-service';
import { notifyEventReminder } from '@/lib/services/in-app-notification-service';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const runtimeReminderSentSet = new Map<string, string>();
const runtimeReminderPrefs = new Map<
  string,
  { reminderEnabled: boolean; reminderLeadHours: number | null; preferredLanguage: 'en' | 'hi' | 'mr' | 'kn' }
>();

export function getEffectiveReminderPrefs(booking: Booking): {
  reminderEnabled: boolean;
  reminderLeadHours: number | null;
  preferredLanguage: 'en' | 'hi' | 'mr' | 'kn';
} {
  const override = runtimeReminderPrefs.get(booking.id);
  return {
    reminderEnabled: override?.reminderEnabled ?? booking.reminderEnabled !== false,
    reminderLeadHours: override?.reminderLeadHours ?? booking.reminderLeadHours ?? null,
    preferredLanguage: override?.preferredLanguage ?? normalizeLanguage(booking.preferredLanguage),
  };
}

export async function updateBookingNotificationPreferences(
  booking: Booking,
  prefs: {
    reminderEnabled?: boolean;
    reminderLeadHours?: number | null;
    preferredLanguage?: 'en' | 'hi' | 'mr' | 'kn';
  },
  actorEmail?: string
): Promise<{
  reminderEnabled: boolean;
  reminderLeadHours: number | null;
  preferredLanguage: 'en' | 'hi' | 'mr' | 'kn';
}> {
  const current = getEffectiveReminderPrefs(booking);
  const next = {
    reminderEnabled:
      typeof prefs.reminderEnabled === 'boolean' ? prefs.reminderEnabled : current.reminderEnabled,
    reminderLeadHours:
      prefs.reminderLeadHours !== undefined ? prefs.reminderLeadHours : current.reminderLeadHours,
    preferredLanguage:
      prefs.preferredLanguage !== undefined
        ? normalizeLanguage(prefs.preferredLanguage)
        : current.preferredLanguage,
  };

  booking.reminderEnabled = next.reminderEnabled;
  booking.reminderLeadHours = next.reminderLeadHours;
  booking.preferredLanguage = next.preferredLanguage;
  runtimeReminderPrefs.set(booking.id, next);

  if (isSupabaseConfigured()) {
    try {
      const adminClient = createAdminClient();
      if (adminClient) {
        await adminClient
          .from('bookings')
          .update({
            reminder_enabled: next.reminderEnabled,
            reminder_lead_hours: next.reminderLeadHours,
            preferred_language: next.preferredLanguage,
            updated_at: new Date().toISOString(),
          })
          .eq('id', booking.id);
      }
    } catch (err) {
      rethrowNextControlFlowError(err);
    }
  }

  try {
    await bookingStore.recordAuditEvent({
      actorEmail: actorEmail || booking.requesterEmail,
      action: 'BOOKING_NOTIFICATION_PREFERENCES_UPDATED',
      entityType: 'Booking',
      entityId: booking.id,
      summary: `Updated notification preferences for ${booking.referenceNumber} (reminders=${next.reminderEnabled}, lead=${next.reminderLeadHours ?? 'default'}h, lang=${next.preferredLanguage})`,
    });
  } catch {
    // Non-blocking audit
  }

  return next;
}

export function buildEventReminderEmailContent(
  booking: Booking,
  hall: Hall | null,
  access: VenueAccessInstructions
): { subject: string; text: string; html: string } {
  const lang = normalizeLanguage(booking.preferredLanguage);
  const tzLabel = getTimezoneLabel();
  const hallName = hall?.name || booking.hallName || 'Community Hall';
  const hallAddress = hall?.address || 'Municipal Civic Facility';
  const eventDate = formatDateInAppTz(booking.startTime);
  const timeRange = `${formatTimeInAppTz(booking.startTime)} – ${formatTimeInAppTz(
    booking.endTime
  )} (${tzLabel})`;
  const setupOpensStr = formatTimeInAppTz(
    new Date(
      new Date(booking.startTime).getTime() - access.setupMinutesBefore * 60 * 1000
    ).toISOString()
  );

  const equipmentSummary =
    booking.equipmentRequests && booking.equipmentRequests.some((e) => e.quantity > 0)
      ? booking.equipmentRequests
          .filter((e) => e.quantity > 0)
          .map((e) => `${e.id} × ${e.quantity}`)
          .join(', ')
      : 'Standard hall fixtures';

  const setupSummary = `Layout: ${booking.roomLayout || 'Standard'} | Setup: ${
    booking.setupMinutes ?? 30
  } mins before | Cleanup: ${booking.cleanupMinutes ?? 30} mins after | Equipment: ${equipmentSummary}${
    booking.specialRequests ? ` | Notes: ${booking.specialRequests}` : ''
  }`;

  const base =
    process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/$/, '') || 'http://localhost:3000';
  const supportUrl = `${base}/support?bookingRef=${encodeURIComponent(booking.referenceNumber)}`;

  const subject =
    lang === 'kn'
      ? `ಮುಂಬರುವ ಕಾರ್ಯಕ್ರಮದ ಜ್ಞಾಪನೆ — ${booking.referenceNumber} (${hallName})`
      : `Upcoming Event Reminder — ${booking.referenceNumber} (${hallName})`;

  const heading =
    lang === 'kn'
      ? 'ನಿಮ್ಮ ಅನುಮೋದಿತ ಕಾರ್ಯಕ್ರಮದ ಜ್ಞಾಪನೆ'
      : 'Reminder: Your Approved Event Is Coming Up';

  const text = [
    `${lang === 'kn' ? 'ನಮಸ್ಕಾರ' : 'Hello'} ${booking.requesterName},`,
    '',
    heading,
    '',
    `Booking Reference: ${booking.referenceNumber}`,
    `Venue: ${hallName}`,
    `Hall Address: ${hallAddress}`,
    `Event Date: ${eventDate}`,
    `Booking Time: ${timeRange} (Setup access opens at ${setupOpensStr} ${tzLabel})`,
    '',
    'Access Instructions:',
    `- Arrival: ${access.arrivalDetails}`,
    `- Entry: ${access.entryInstructions}`,
    `- On-Duty Staff Contact: ${access.staffContactName} (${access.staffContactRole}) • ${access.staffContactPhone} • ${access.staffContactEmail}`,
    '',
    'Setup Requirements:',
    `- ${setupSummary}`,
    '',
    'Support Contact:',
    `- ${SITE_CONFIG.supportOffice}`,
    `- Email: ${SITE_CONFIG.supportEmail} | Phone: ${SITE_CONFIG.supportPhone}`,
    `- Support Portal: ${supportUrl}`,
  ].join('\n');

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 620px; margin: 0 auto; color: #1C1917; background: #FBF9F5; padding: 24px; border: 1px solid #E5DFD5; border-radius: 12px;">
      <div style="margin-bottom: 12px;">
        <span style="display: inline-block; padding: 4px 10px; border-radius: 999px; background: #1A3B2B; color: #FFFFFF; font-size: 11px; font-weight: bold;">
          EVENT REMINDER
        </span>
      </div>
      <h2 style="margin: 0 0 10px; font-size: 19px; color: #1C1917;">${escapeHtml(heading)}</h2>
      <p style="margin: 0 0 16px; font-size: 13px; color: #4D4841;">
        ${lang === 'kn' ? 'ನಮಸ್ಕಾರ' : 'Hello'} ${escapeHtml(booking.requesterName)}, your approved reservation at <strong>${escapeHtml(hallName)}</strong> is approaching.
      </p>

      <div style="background: #FFFFFF; border: 1px solid #E5DFD5; border-radius: 8px; padding: 14px; margin-bottom: 14px; font-size: 13px;">
        <p style="margin: 0 0 6px;"><strong>Booking Reference:</strong> <code>${escapeHtml(booking.referenceNumber)}</code></p>
        <p style="margin: 0 0 6px;"><strong>Hall Address:</strong> ${escapeHtml(hallAddress)}</p>
        <p style="margin: 0 0 6px;"><strong>Booking Time:</strong> ${escapeHtml(eventDate)} • ${escapeHtml(timeRange)}</p>
        <p style="margin: 0;"><strong>Setup Access Opens:</strong> ${escapeHtml(setupOpensStr)} (${escapeHtml(tzLabel)})</p>
      </div>

      <div style="background: #EBF3EE; border: 1px solid #C6DFCE; border-radius: 8px; padding: 14px; margin-bottom: 14px; font-size: 12px;">
        <div style="font-weight: bold; color: #1A3B2B; margin-bottom: 6px;">Access Instructions</div>
        <p style="margin: 0 0 6px;"><strong>Arrival:</strong> ${escapeHtml(access.arrivalDetails)}</p>
        <p style="margin: 0 0 6px;"><strong>Entry:</strong> ${escapeHtml(access.entryInstructions)}</p>
        <p style="margin: 0;"><strong>Facility Staff:</strong> ${escapeHtml(access.staffContactName)} (${escapeHtml(access.staffContactRole)}) • ${escapeHtml(access.staffContactPhone)} • ${escapeHtml(access.staffContactEmail)}</p>
      </div>

      <div style="background: #FFFFFF; border: 1px solid #E5DFD5; border-radius: 8px; padding: 14px; margin-bottom: 14px; font-size: 12px;">
        <div style="font-weight: bold; color: #1C1917; margin-bottom: 4px;">Setup Requirements</div>
        <p style="margin: 0; color: #4D4841;">${escapeHtml(setupSummary)}</p>
      </div>

      <div style="font-size: 12px; color: #4D4841;">
        <strong>Support Contact:</strong> ${escapeHtml(SITE_CONFIG.supportEmail)} • ${escapeHtml(SITE_CONFIG.supportPhone)} •
        <a href="${escapeHtml(supportUrl)}" style="color: #1A3B2B; font-weight: bold;">Open Support Form</a>
      </div>
    </div>
  `.trim();

  return { subject, text, html };
}

async function dispatchReminderEmail(
  to: string,
  subject: string,
  text: string,
  html: string
): Promise<EmailDispatchResult> {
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
        body: JSON.stringify({ from: fromAddress, to: [to], subject, text, html }),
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
      await transporter.sendMail({ from: fromAddress, to, subject, text, html });
      return { sent: true, provider: 'smtp' };
    } catch {
      return { sent: false, provider: 'smtp', reason: 'SMTP_SEND_FAILED' };
    }
  }

  return { sent: false, reason: 'EMAIL_NOT_CONFIGURED' };
}

export async function processDueEventReminders(nowDate: Date = new Date()): Promise<{
  skipped?: boolean;
  reason?: string;
  evaluatedCount: number;
  sentCount: number;
  processedBookingIds: string[];
}> {
  const settings = await getSystemSettings();
  if (settings.sendEventReminders === false) {
    return {
      skipped: true,
      reason: 'DISABLED_IN_SETTINGS',
      evaluatedCount: 0,
      sentCount: 0,
      processedBookingIds: [],
    };
  }

  const defaultLeadHours = settings.eventReminderLeadHours || 24;
  const approvedBookings = await getAllBookings('APPROVED');
  const nowMs = nowDate.getTime();
  const processedBookingIds: string[] = [];
  let sentCount = 0;

  for (const booking of approvedBookings) {
    const prefs = getEffectiveReminderPrefs(booking);
    if (!prefs.reminderEnabled) continue;
    if (booking.reminderSentAt || runtimeReminderSentSet.has(booking.id)) continue;

    const startMs = new Date(booking.startTime).getTime();
    const hoursUntilStart = (startMs - nowMs) / (1000 * 60 * 60);
    const leadHours = prefs.reminderLeadHours ?? defaultLeadHours;

    if (hoursUntilStart <= 0 || hoursUntilStart > leadHours) {
      continue;
    }

    const hall = await getHallById(booking.hallId);
    const effectiveHall: Hall = hall || {
      id: booking.hallId,
      slug: booking.hallId,
      name: booking.hallName || 'Community Hall',
      tagline: '',
      description: '',
      hourlyRate: 0,
      capacity: 0,
      location: '',
      address: 'Municipal Civic Facility',
      neighborhood: 'Civic Center',
      amenities: [],
      images: [],
      featured: false,
      isActive: true,
      rulesAndPolicies: [],
      operatingHours: { open: '08:00', close: '22:00', days: 'Monday through Sunday' },
    };
    const access = await getVenueAccessForHall(effectiveHall);
    const { subject, text, html } = buildEventReminderEmailContent(booking, hall, access);
    const emailResult = await dispatchReminderEmail(
      booking.requesterEmail,
      subject,
      text,
      html
    );

    const nowIso = nowDate.toISOString();
    booking.reminderSentAt = nowIso;
    runtimeReminderSentSet.set(booking.id, nowIso);
    processedBookingIds.push(booking.id);
    if (emailResult.sent) sentCount++;

    try {
      await notifyEventReminder(booking, leadHours);
    } catch {
      // Non-blocking in-app notification
    }

    if (isSupabaseConfigured()) {
      try {
        const adminClient = createAdminClient();
        if (adminClient) {
          await adminClient
            .from('bookings')
            .update({ reminder_sent_at: nowIso })
            .eq('id', booking.id);
        }
      } catch {
        // Non-blocking
      }
    }

    try {
      await bookingStore.recordAuditEvent({
        actorEmail: 'system-reminders@civicspaces.local',
        action: emailResult.sent ? 'EVENT_REMINDER_SENT' : 'EVENT_REMINDER_QUEUED',
        entityType: 'Booking',
        entityId: booking.id,
        summary: `Event reminder processed for ${booking.referenceNumber} (${leadHours}h lead window)`,
        metadata: {
          sent: emailResult.sent,
          reason: emailResult.reason || null,
          leadHours,
        },
      });
    } catch {
      // Non-blocking
    }
  }

  return {
    evaluatedCount: approvedBookings.length,
    sentCount,
    processedBookingIds,
  };
}
