import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAdminOnly } from '@/lib/auth/admin-auth';
import { rethrowNextControlFlowError } from '@/lib/supabase/config';
import {
  getSettingsAuditHistory,
  getSystemSettings,
  updateSystemSettings,
} from '@/lib/services/settings-store';

const settingsSchema = z
  .object({
    defaultOpeningHour: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/),
    defaultClosingHour: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/),
    maxAdvanceBookingDays: z.coerce.number().int().min(7).max(730),
    cancellationWindowHours: z.coerce.number().int().min(0).max(720),
    changeRequestDeadlineHours: z.coerce.number().int().min(0).max(720),
    depositPercentage: z.coerce.number().min(0).max(100),
    minimumDepositInr: z.coerce.number().min(0).max(100000),
    waitlistClaimWindowHours: z.coerce.number().int().min(1).max(72),
    sendConfirmationEmails: z.boolean(),
    sendApprovalEmails: z.boolean(),
    sendMaintenanceImpactEmails: z.boolean(),
    sendFeedbackInvitations: z.boolean(),
    sendEventReminders: z.boolean().optional().default(true),
    eventReminderLeadHours: z.coerce.number().int().min(1).max(168).optional().default(24),
    defaultSetupBufferMinutes: z.coerce.number().int().min(0).max(240).optional().default(0),
    defaultCleaningBufferMinutes: z.coerce.number().int().min(0).max(240).optional().default(0),
    generalPolicyNotes: z.string().trim().max(2000),
  })
  .refine((d) => d.defaultClosingHour > d.defaultOpeningHour, {
    message: 'Default closing hour must be after opening hour.',
    path: ['defaultClosingHour'],
  });

export async function GET() {
  try {
    const session = await requireAdminOnly();
    if (!session.isAuthenticated || !session.user) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 403 });
    }

    const [settings, history] = await Promise.all([
      getSystemSettings(),
      getSettingsAuditHistory(),
    ]);

    return NextResponse.json({ settings, history }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    return NextResponse.json({ error: 'Failed to load settings.' }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const session = await requireAdminOnly();
    if (!session.isAuthenticated || !session.user) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 403 });
    }

    const body = await request.json().catch(() => ({}));
    const parsed = settingsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid configuration settings.' },
        { status: 422 }
      );
    }

    const settings = await updateSystemSettings(parsed.data, session.user.email);
    const history = await getSettingsAuditHistory();

    return NextResponse.json({ success: true, settings, history });
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    return NextResponse.json({ error: 'Failed to save configuration settings.' }, { status: 500 });
  }
}
