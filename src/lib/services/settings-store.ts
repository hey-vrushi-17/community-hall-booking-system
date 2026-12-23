import { AuditEvent, SystemSettings } from '@/types';
import { createAdminClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { bookingStore } from '@/lib/services/booking-store';

export const DEFAULT_SYSTEM_SETTINGS: SystemSettings = {
  defaultOpeningHour: '08:00',
  defaultClosingHour: '22:00',
  maxAdvanceBookingDays: 180,
  cancellationWindowHours: 48,
  changeRequestDeadlineHours: 24,
  depositPercentage: 25,
  minimumDepositInr: 500,
  waitlistClaimWindowHours: 4,
  sendConfirmationEmails: true,
  sendApprovalEmails: true,
  sendMaintenanceImpactEmails: true,
  sendFeedbackInvitations: true,
  sendEventReminders: true,
  eventReminderLeadHours: 24,
  defaultSetupBufferMinutes: 0,
  defaultCleaningBufferMinutes: 0,
  generalPolicyNotes:
    'All bookings enter pending administrative review. Approved slots are held until payment or cancellation confirmation.',
  updatedBy: 'system',
  updatedAt: new Date(0).toISOString(),
};

function isMissingTableError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === '42P01' ||
    error.code === 'PGRST205' ||
    Boolean(error.message?.includes('system_settings'))
  );
}

export async function getSystemSettings(): Promise<SystemSettings> {
  if (isSupabaseConfigured()) {
    const adminClient = createAdminClient();
    if (adminClient) {
      const { data, error } = await adminClient
        .from('system_settings')
        .select('settings, updated_by, updated_at')
        .eq('id', 'default')
        .maybeSingle();
      if (!error && data?.settings) {
        return {
          ...DEFAULT_SYSTEM_SETTINGS,
          ...(data.settings as Partial<SystemSettings>),
          updatedBy: data.updated_by || undefined,
          updatedAt: data.updated_at || new Date().toISOString(),
        };
      }
      if (error && !isMissingTableError(error)) {
        console.error('Get settings error:', error);
      }
    }
  }

  const events = await bookingStore.getAuditEvents();
  const latest = events
    .filter((ev) => ev.entityType === 'Settings' && ev.action === 'SETTINGS_UPDATED')
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())[0];

  if (latest?.metadata?.settings) {
    return {
      ...DEFAULT_SYSTEM_SETTINGS,
      ...(latest.metadata.settings as Partial<SystemSettings>),
    };
  }

  return DEFAULT_SYSTEM_SETTINGS;
}

export async function getSettingsAuditHistory(): Promise<AuditEvent[]> {
  const events = await bookingStore.getAuditEvents();
  return events
    .filter((ev) => ev.entityType === 'Settings')
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
    .slice(0, 20);
}

export async function updateSystemSettings(
  updates: Omit<SystemSettings, 'updatedBy' | 'updatedAt'>,
  actorEmail: string
): Promise<SystemSettings> {
  const previous = await getSystemSettings();
  const nowIso = new Date().toISOString();

  const nextSettings: SystemSettings = {
    ...updates,
    updatedBy: actorEmail,
    updatedAt: nowIso,
  };

  if (isSupabaseConfigured()) {
    const adminClient = createAdminClient();
    if (adminClient) {
      const { error } = await adminClient.from('system_settings').upsert(
        {
          id: 'default',
          settings: nextSettings,
          updated_by: actorEmail,
          updated_at: nowIso,
        },
        { onConflict: 'id' }
      );
      if (error && !isMissingTableError(error)) {
        console.error('Update settings error:', error);
      }
    }
  }

  const changedFields: string[] = [];
  (Object.keys(updates) as Array<keyof typeof updates>).forEach((k) => {
    if (previous[k] !== updates[k]) {
      changedFields.push(`${String(k)}: ${String(previous[k])} → ${String(updates[k])}`);
    }
  });

  await bookingStore.recordAuditEvent({
    actorEmail,
    action: 'SETTINGS_UPDATED',
    entityType: 'Settings',
    entityId: 'default',
    summary:
      changedFields.length > 0
        ? `Updated configuration settings (${changedFields.slice(0, 4).join(', ')}${
            changedFields.length > 4 ? `, +${changedFields.length - 4} more` : ''
          })`
        : 'Saved configuration settings',
    metadata: {
      settings: nextSettings,
      changedFields,
    },
  });

  return nextSettings;
}
