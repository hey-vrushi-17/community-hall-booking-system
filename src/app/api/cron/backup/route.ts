import { NextRequest, NextResponse } from 'next/server';
import { createBackupSnapshot } from '@/lib/services/backup-service';
import { rethrowNextControlFlowError } from '@/lib/supabase/config';

export async function GET(request: NextRequest) {
  try {
    const cronSecret = process.env.CRON_SECRET?.trim();
    const authHeader = request.headers.get('authorization')?.trim() || '';
    const customHeader = request.headers.get('x-cron-secret')?.trim() || '';

    if (cronSecret) {
      const bearerMatches = authHeader === `Bearer ${cronSecret}`;
      const headerMatches = customHeader === cronSecret;
      if (!bearerMatches && !headerMatches) {
        return NextResponse.json({ error: 'Unauthorized cron trigger.' }, { status: 401 });
      }
    } else if (process.env.NODE_ENV === 'production') {
      return NextResponse.json(
        { error: 'CRON_SECRET environment variable is not configured.' },
        { status: 503 }
      );
    }

    const snapshot = await createBackupSnapshot({
      triggerType: 'SCHEDULED',
      actorEmail: 'system-cron@civicspaces.local',
    });

    return NextResponse.json({
      success: true,
      snapshotCode: snapshot.snapshotCode,
      recordCounts: snapshot.recordCounts,
      checksumSha256: snapshot.checksumSha256,
      createdAt: snapshot.createdAt,
    });
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    console.error('Scheduled backup error:', err);
    return NextResponse.json({ error: 'Scheduled backup failed.' }, { status: 500 });
  }
}
