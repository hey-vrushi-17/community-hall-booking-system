import nodemailer from 'nodemailer';
import { isSupabaseConfigured, rethrowNextControlFlowError } from '@/lib/supabase/config';
import { createAdminClient } from '@/lib/supabase/server';

export interface OutboxDispatchParams {
  eventKey: string;
  eventType: string;
  bookingId?: string | null;
  to: string;
  replyTo?: string | null;
  subject: string;
  text: string;
  html: string;
  attachments?: Array<{
    filename: string;
    contentBuffer: Buffer;
    contentType?: string;
  }>;
}

export interface OutboxDispatchResult {
  sent: boolean;
  deduplicated?: boolean;
  provider?: 'resend' | 'smtp';
  reason?: string;
}

interface OutboxRecord {
  id: string;
  eventKey: string;
  eventType: string;
  bookingId: string | null;
  recipientEmail: string;
  replyToEmail: string | null;
  subject: string;
  status: 'PENDING' | 'SENT' | 'FAILED';
  attempts: number;
  provider: 'resend' | 'smtp' | null;
  lastError: string | null;
  sentAt: string | null;
}

const runtimeOutbox = new Map<string, OutboxRecord>();

export function getOutboxRecordForTests(eventKey: string): OutboxRecord | undefined {
  return runtimeOutbox.get(eventKey);
}

function isMissingOutboxTableError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === '42P01' ||
    error.code === 'PGRST205' ||
    Boolean(error.message?.includes('notification_outbox'))
  );
}

async function sendViaConfiguredProvider(params: {
  to: string;
  replyTo?: string | null;
  subject: string;
  text: string;
  html: string;
  attachments?: Array<{
    filename: string;
    contentBuffer: Buffer;
    contentType?: string;
  }>;
}): Promise<{ sent: boolean; provider?: 'resend' | 'smtp'; reason?: string }> {
  const fromAddress =
    process.env.EMAIL_FROM?.trim() ||
    process.env.SMTP_USER?.trim() ||
    'CivicSpaces <noreply@civicspaces.local>';

  const resendApiKey = process.env.RESEND_API_KEY?.trim();
  if (resendApiKey) {
    try {
      const payload: Record<string, unknown> = {
        from: fromAddress,
        to: [params.to],
        subject: params.subject,
        text: params.text,
        html: params.html,
      };
      if (params.replyTo?.trim()) {
        payload.reply_to = params.replyTo.trim();
      }
      if (params.attachments && params.attachments.length > 0) {
        payload.attachments = params.attachments.map((att) => ({
          filename: att.filename,
          content: att.contentBuffer.toString('base64'),
        }));
      }

      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        console.error(`[NotificationOutbox] Resend delivery failed with HTTP ${res.status}`);
        return { sent: false, provider: 'resend', reason: `HTTP_${res.status}` };
      }
      return { sent: true, provider: 'resend' };
    } catch {
      console.error('[NotificationOutbox] Resend delivery network error');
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
        to: params.to,
        replyTo: params.replyTo?.trim() || undefined,
        subject: params.subject,
        text: params.text,
        html: params.html,
        attachments: params.attachments?.map((att) => ({
          filename: att.filename,
          content: att.contentBuffer,
          contentType: att.contentType || 'application/octet-stream',
        })),
      });
      return { sent: true, provider: 'smtp' };
    } catch {
      console.error('[NotificationOutbox] SMTP delivery failed');
      return { sent: false, provider: 'smtp', reason: 'SMTP_SEND_FAILED' };
    }
  }

  return { sent: false, reason: 'EMAIL_NOT_CONFIGURED' };
}

/**
 * Delivers an email idempotently using an outbox keyed by `eventKey`.
 * If `eventKey` was already marked SENT, skips duplicate dispatch.
 * Failed deliveries are recorded as FAILED so retries can re-attempt safely.
 */
export async function deliverWithOutbox(
  params: OutboxDispatchParams
): Promise<OutboxDispatchResult> {
  if (!params.to?.trim()) {
    return { sent: false, reason: 'MISSING_RECIPIENT_EMAIL' };
  }

  const nowIso = new Date().toISOString();
  let useDbOutbox = false;
  let existingAttempts = 0;

  if (isSupabaseConfigured()) {
    try {
      const adminClient = createAdminClient();
      if (adminClient) {
        const { data: existing, error: lookupError } = await adminClient
          .from('notification_outbox')
          .select('id, status, attempts, provider')
          .eq('event_key', params.eventKey)
          .maybeSingle();

        if (!lookupError) {
          useDbOutbox = true;
          if (existing?.status === 'SENT') {
            return {
              sent: true,
              deduplicated: true,
              provider: (existing.provider as 'resend' | 'smtp' | null) || undefined,
            };
          }
          existingAttempts = Number(existing?.attempts || 0);

          await adminClient.from('notification_outbox').upsert(
            {
              id: existing?.id || `outbox-${Date.now().toString(36)}-${Math.floor(1000 + Math.random() * 9000)}`,
              event_key: params.eventKey,
              event_type: params.eventType,
              booking_id: params.bookingId || null,
              recipient_email: params.to.trim(),
              reply_to_email: params.replyTo?.trim() || null,
              subject: params.subject,
              status: 'PENDING',
              attempts: existingAttempts,
              updated_at: nowIso,
            },
            { onConflict: 'event_key' }
          );
        } else if (!isMissingOutboxTableError(lookupError)) {
          console.error('[NotificationOutbox] Lookup error:', lookupError.code || 'DB_ERROR');
        }
      }
    } catch (err) {
      rethrowNextControlFlowError(err);
    }
  }

  if (!useDbOutbox) {
    const existingMem = runtimeOutbox.get(params.eventKey);
    if (existingMem?.status === 'SENT') {
      return {
        sent: true,
        deduplicated: true,
        provider: existingMem.provider || undefined,
      };
    }
    existingAttempts = existingMem?.attempts || 0;
  }

  const delivery = await sendViaConfiguredProvider({
    to: params.to.trim(),
    replyTo: params.replyTo,
    subject: params.subject,
    text: params.text,
    html: params.html,
    attachments: params.attachments,
  });

  const finishedIso = new Date().toISOString();
  const nextStatus: 'SENT' | 'FAILED' = delivery.sent ? 'SENT' : 'FAILED';
  const nextAttempts = existingAttempts + 1;

  if (useDbOutbox) {
    try {
      const adminClient = createAdminClient();
      if (adminClient) {
        await adminClient
          .from('notification_outbox')
          .update({
            status: nextStatus,
            attempts: nextAttempts,
            provider: delivery.provider || null,
            last_error: delivery.sent ? null : delivery.reason || 'DELIVERY_FAILED',
            sent_at: delivery.sent ? finishedIso : null,
            updated_at: finishedIso,
          })
          .eq('event_key', params.eventKey);
      }
    } catch (err) {
      rethrowNextControlFlowError(err);
    }
  } else {
    runtimeOutbox.set(params.eventKey, {
      id: `outbox-${params.eventKey}`,
      eventKey: params.eventKey,
      eventType: params.eventType,
      bookingId: params.bookingId || null,
      recipientEmail: params.to.trim(),
      replyToEmail: params.replyTo?.trim() || null,
      subject: params.subject,
      status: nextStatus,
      attempts: nextAttempts,
      provider: delivery.provider || null,
      lastError: delivery.sent ? null : delivery.reason || 'DELIVERY_FAILED',
      sentAt: delivery.sent ? finishedIso : null,
    });
  }

  return delivery;
}
