import { NextRequest, NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/auth/admin-auth';
import { rethrowNextControlFlowError } from '@/lib/supabase/config';
import { processDueEventReminders } from '@/lib/services/reminder-service';

export async function GET(request: NextRequest) {
  try {
    const cronSecret = process.env.CRON_SECRET?.trim();
    const authHeader = request.headers.get('authorization')?.trim() || '';
    const customHeader = request.headers.get('x-cron-secret')?.trim() || '';
    const adminSession = await getAdminSession();

    const isCronAuthorized = Boolean(
      cronSecret && (authHeader === `Bearer ${cronSecret}` || customHeader === cronSecret)
    );

    if (!adminSession.isAuthenticated && !isCronAuthorized) {
      if (cronSecret || process.env.NODE_ENV === 'production') {
        return NextResponse.json({ error: 'Unauthorized reminder trigger.' }, { status: 401 });
      }
    }

    const result = await processDueEventReminders();
    return NextResponse.json(
      { success: true, ...result },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    console.error('Event reminders cron error:', err);
    return NextResponse.json(
      { error: 'Failed to process event reminders.' },
      { status: 500 }
    );
  }
}
