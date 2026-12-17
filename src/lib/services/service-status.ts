import { checkSupabaseHealth } from '@/lib/services/hall-service';
import { bookingStore } from '@/lib/services/booking-store';
import { isSupabaseConfigured, rethrowNextControlFlowError } from '@/lib/supabase/config';
import { createPublicClient } from '@/lib/supabase/server';

export type ServiceHealthLevel = 'OPERATIONAL' | 'DEGRADED' | 'OUTAGE';

export interface ServiceStatusItem {
  id: 'booking' | 'availability' | 'payment' | 'email';
  name: string;
  status: ServiceHealthLevel;
  summary: string;
  impactNotice?: string | null;
}

export interface SystemServiceStatusReport {
  overallStatus: ServiceHealthLevel;
  hasDelayRisk: boolean;
  delayNotice: string | null;
  checkedAt: string;
  services: ServiceStatusItem[];
}

export interface ServiceEnvOverrides {
  supabaseConfigured?: boolean;
  supabaseSchemaReady?: boolean;
  stripeSecretConfigured?: boolean;
  stripeWebhookConfigured?: boolean;
  emailProviderConfigured?: boolean;
  recentEmailFailuresCount?: number;
}

export function buildServiceStatusReportFromSignals(signals: {
  dbMode:
    | 'LIVE_SUPABASE'
    | 'SUPABASE_SCHEMA_PENDING'
    | 'SUPABASE_UNREACHABLE'
    | 'DEVELOPMENT_SAMPLE_STORE';
  availabilityQueryOk: boolean;
  stripeSecretConfigured: boolean;
  stripeWebhookConfigured: boolean;
  emailProviderConfigured: boolean;
  recentEmailFailuresCount: number;
  checkedAt?: string;
}): SystemServiceStatusReport {
  const checkedAt = signals.checkedAt || new Date().toISOString();
  const services: ServiceStatusItem[] = [];

  // 1. Booking Service
  if (signals.dbMode === 'LIVE_SUPABASE') {
    services.push({
      id: 'booking',
      name: 'Booking Intake & Review',
      status: 'OPERATIONAL',
      summary: 'Booking submissions, status tracking, and staff review queues are operating normally.',
      impactNotice: null,
    });
  } else if (signals.dbMode === 'DEVELOPMENT_SAMPLE_STORE') {
    services.push({
      id: 'booking',
      name: 'Booking Intake & Review',
      status: 'DEGRADED',
      summary: 'Running in local preview mode (in-memory store; live database not connected).',
      impactNotice:
        'Requests submitted in preview mode are stored temporarily in memory and will not persist across server restarts.',
    });
  } else {
    services.push({
      id: 'booking',
      name: 'Booking Intake & Review',
      status: 'OUTAGE',
      summary: 'Primary booking database is unreachable or schema migrations are pending.',
      impactNotice:
        'New booking requests and status updates may fail or be delayed until database connectivity is restored.',
    });
  }

  // 2. Availability Service
  if (signals.dbMode === 'LIVE_SUPABASE' && signals.availabilityQueryOk) {
    services.push({
      id: 'availability',
      name: 'Slot Availability Engine',
      status: 'OPERATIONAL',
      summary: 'Real-time hall schedules, conflict checks, and maintenance blocks are up to date.',
      impactNotice: null,
    });
  } else if (signals.dbMode === 'DEVELOPMENT_SAMPLE_STORE') {
    services.push({
      id: 'availability',
      name: 'Slot Availability Engine',
      status: 'DEGRADED',
      summary: 'Evaluating against local sample schedule data.',
      impactNotice:
        'Availability reflects local preview data rather than live municipal hall reservations.',
    });
  } else {
    services.push({
      id: 'availability',
      name: 'Slot Availability Engine',
      status: 'OUTAGE',
      summary: 'Unable to query live booking and maintenance schedules.',
      impactNotice:
        'Slot availability checks may be delayed or temporarily unavailable when submitting requests.',
    });
  }

  // 3. Payment Service
  if (signals.stripeSecretConfigured && signals.dbMode === 'LIVE_SUPABASE') {
    if (signals.stripeWebhookConfigured) {
      services.push({
        id: 'payment',
        name: 'Online Payments & Deposits',
        status: 'OPERATIONAL',
        summary: 'Stripe checkout and automated payment confirmation webhooks are operational.',
        impactNotice: null,
      });
    } else {
      services.push({
        id: 'payment',
        name: 'Online Payments & Deposits',
        status: 'DEGRADED',
        summary: 'Checkout is active, but webhook verification secret is not configured.',
        impactNotice:
          'Online payment status updates may be delayed; use manual verification or contact staff if your receipt does not update.',
      });
    }
  } else {
    services.push({
      id: 'payment',
      name: 'Online Payments & Deposits',
      status: 'DEGRADED',
      summary: 'Online card checkout is not configured on this server.',
      impactNotice:
        'Online payments are unavailable; approved bookings can still be settled via municipal office / manual payment methods.',
    });
  }

  // 4. Email Service
  if (signals.emailProviderConfigured && signals.recentEmailFailuresCount === 0) {
    services.push({
      id: 'email',
      name: 'Email Notifications & Receipts',
      status: 'OPERATIONAL',
      summary: 'Confirmation, approval, and receipt emails are dispatching normally.',
      impactNotice: null,
    });
  } else if (signals.emailProviderConfigured && signals.recentEmailFailuresCount > 0) {
    services.push({
      id: 'email',
      name: 'Email Notifications & Receipts',
      status: 'DEGRADED',
      summary: `${signals.recentEmailFailuresCount} recent email delivery failure(s) detected in the last 24 hours.`,
      impactNotice:
        'Email notifications may be delayed or undelivered. Please check your booking status directly on Track Request or My Requests.',
    });
  } else {
    services.push({
      id: 'email',
      name: 'Email Notifications & Receipts',
      status: 'DEGRADED',
      summary: 'Outbound email provider is not configured on this server.',
      impactNotice:
        'Confirmation and approval emails will not be delivered automatically. Save your reference number and check Track Request or My Requests for updates.',
    });
  }

  const hasOutage = services.some((s) => s.status === 'OUTAGE');
  const hasDegraded = services.some((s) => s.status === 'DEGRADED');
  const overallStatus: ServiceHealthLevel = hasOutage
    ? 'OUTAGE'
    : hasDegraded
    ? 'DEGRADED'
    : 'OPERATIONAL';

  const affectedNames = services
    .filter((s) => s.status !== 'OPERATIONAL')
    .map((s) => s.name);

  const hasDelayRisk = overallStatus !== 'OPERATIONAL';
  const delayNotice = hasDelayRisk
    ? `Service Notice: ${affectedNames.join(', ')} ${
        affectedNames.length === 1 ? 'is' : 'are'
      } currently experiencing ${
        hasOutage ? 'an outage' : 'degraded performance'
      }. This could delay booking requests, payment confirmations, or email notifications. You can always verify live booking status using your reference number on Track Request.`
    : null;

  return {
    overallStatus,
    hasDelayRisk,
    delayNotice,
    checkedAt,
    services,
  };
}

export async function getSystemServiceStatus(): Promise<SystemServiceStatusReport> {
  const dbHealth = await checkSupabaseHealth();

  let availabilityQueryOk = dbHealth.mode !== 'SUPABASE_SCHEMA_PENDING';
  if (dbHealth.mode === 'LIVE_SUPABASE' && isSupabaseConfigured()) {
    try {
      const supabase = createPublicClient();
      if (supabase) {
        const { error } = await supabase
          .from('maintenance_windows')
          .select('id')
          .limit(1);
        availabilityQueryOk = !error;
      }
    } catch (err) {
      rethrowNextControlFlowError(err);
      availabilityQueryOk = false;
    }
  }

  const stripeSecretConfigured = Boolean(process.env.STRIPE_SECRET_KEY?.trim());
  const stripeWebhookConfigured = Boolean(process.env.STRIPE_WEBHOOK_SECRET?.trim());
  const emailProviderConfigured = Boolean(
    process.env.RESEND_API_KEY?.trim() ||
      (process.env.SMTP_HOST?.trim() &&
        process.env.SMTP_USER?.trim() &&
        process.env.SMTP_PASS)
  );

  let recentEmailFailuresCount = 0;
  try {
    const cutoff = Date.now() - 24 * 60 * 60 * 1000;
    const events = await bookingStore.getAuditEvents({ action: 'EMAIL_DELIVERY_FAILED' });
    recentEmailFailuresCount = events.filter(
      (e) => new Date(e.timestamp).getTime() >= cutoff
    ).length;
  } catch {
    recentEmailFailuresCount = 0;
  }

  return buildServiceStatusReportFromSignals({
    dbMode: dbHealth.mode,
    availabilityQueryOk,
    stripeSecretConfigured,
    stripeWebhookConfigured,
    emailProviderConfigured,
    recentEmailFailuresCount,
  });
}
