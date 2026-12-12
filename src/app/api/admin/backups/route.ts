import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getAdminSession } from '@/lib/auth/admin-auth';
import { rethrowNextControlFlowError } from '@/lib/supabase/config';
import {
  createBackupSnapshot,
  getBackupSnapshotById,
  listBackupSnapshots,
  restoreBackupSnapshot,
} from '@/lib/services/backup-service';
import { BackupSnapshotPayload } from '@/types';

const actionSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('CREATE'),
  }),
  z.object({
    action: z.literal('RESTORE'),
    snapshotId: z.string().optional(),
    payload: z.unknown().optional(),
    dryRun: z.boolean().default(true),
  }),
]);

export async function GET(request: NextRequest) {
  try {
    const session = await getAdminSession();
    if (!session.isAuthenticated || !session.user) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 403 });
    }

    const searchParams = new URL(request.url).searchParams;
    const id = searchParams.get('id')?.trim();
    const download = searchParams.get('download') === '1';

    if (id && download) {
      const snap = await getBackupSnapshotById(id);
      if (!snap || !snap.payload) {
        return NextResponse.json({ error: 'Backup snapshot not found.' }, { status: 404 });
      }
      return new NextResponse(JSON.stringify(snap.payload, null, 2), {
        status: 200,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Content-Disposition': `attachment; filename="${snap.snapshotCode}.json"`,
          'Cache-Control': 'no-store',
        },
      });
    }

    const snapshots = await listBackupSnapshots();
    return NextResponse.json({ snapshots }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    return NextResponse.json({ error: 'Failed to load backups.' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getAdminSession();
    if (!session.isAuthenticated || !session.user) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 403 });
    }

    const body = await request.json().catch(() => ({}));
    const parsed = actionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid backup action.' }, { status: 422 });
    }

    if (parsed.data.action === 'CREATE') {
      const snapshot = await createBackupSnapshot({
        triggerType: 'MANUAL',
        actorEmail: session.user.email,
      });
      return NextResponse.json(
        { success: true, snapshot: { ...snapshot, payload: undefined } },
        { status: 201 }
      );
    }

    let targetPayload: BackupSnapshotPayload | undefined = parsed.data.payload as
      | BackupSnapshotPayload
      | undefined;
    if (!targetPayload && parsed.data.snapshotId) {
      const snap = await getBackupSnapshotById(parsed.data.snapshotId);
      targetPayload = snap?.payload;
    }

    if (!targetPayload) {
      return NextResponse.json(
        { error: 'Provide a valid backup snapshot ID or JSON payload.' },
        { status: 400 }
      );
    }

    const result = await restoreBackupSnapshot({
      payload: targetPayload,
      actorEmail: session.user.email,
      dryRun: parsed.data.dryRun,
    });

    return NextResponse.json({ success: true, ...result });
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    const message = err instanceof Error ? err.message : 'Backup operation failed.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
