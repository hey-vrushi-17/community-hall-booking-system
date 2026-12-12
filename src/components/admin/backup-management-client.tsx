'use client';

import * as React from 'react';
import {
  Download,
  DatabaseBackup,
  RefreshCw,
  Upload,
  ShieldCheck,
  FileSpreadsheet,
  FileJson,
  Clock,
  CheckCircle2,
  BookOpen,
} from 'lucide-react';
import { BackupSnapshotPayload, BackupSnapshotRecord, BookingStatus } from '@/types';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert } from '@/components/ui/alert';

interface BackupManagementClientProps {
  initialSnapshots: BackupSnapshotRecord[];
}

export function BackupManagementClient({ initialSnapshots }: BackupManagementClientProps) {
  const [snapshots, setSnapshots] = React.useState<BackupSnapshotRecord[]>(initialSnapshots);
  const [bookingStatusFilter, setBookingStatusFilter] = React.useState<BookingStatus | 'ALL'>('ALL');
  const [includePii, setIncludePii] = React.useState(false);

  const [creatingBackup, setCreatingBackup] = React.useState(false);
  const [restoringId, setRestoringId] = React.useState<string | null>(null);
  const [uploadedPayload, setUploadedPayload] = React.useState<BackupSnapshotPayload | null>(null);
  const [uploadedFileName, setUploadedFileName] = React.useState<string>('');
  const [banner, setBanner] = React.useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const handleCreateBackup = async () => {
    setCreatingBackup(true);
    setBanner(null);
    try {
      const res = await fetch('/api/admin/backups', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'CREATE' }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBanner({ type: 'error', text: data?.error || 'Failed to create backup snapshot.' });
        return;
      }
      setSnapshots((prev) => [data.snapshot, ...prev]);
      setBanner({
        type: 'success',
        text: `Backup snapshot ${data.snapshot.snapshotCode} created successfully.`,
      });
    } catch {
      setBanner({ type: 'error', text: 'Network error creating backup snapshot.' });
    } finally {
      setCreatingBackup(false);
    }
  };

  const handleRestore = async (opts: {
    snapshotId?: string;
    payload?: BackupSnapshotPayload;
    dryRun: boolean;
  }) => {
    setRestoringId(opts.snapshotId || 'upload');
    setBanner(null);
    try {
      const res = await fetch('/api/admin/backups', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'RESTORE',
          snapshotId: opts.snapshotId,
          payload: opts.payload,
          dryRun: opts.dryRun,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBanner({ type: 'error', text: data?.error || 'Restore operation failed.' });
        return;
      }
      const c = data.restoredCounts;
      const warn = data.warnings?.length ? ` Warnings: ${data.warnings.join('; ')}` : '';
      setBanner({
        type: 'success',
        text: opts.dryRun
          ? `Dry-Run Verified: ${c.halls} halls, ${c.bookings} bookings, ${c.maintenance} maintenance windows ready to restore.${warn}`
          : `Restore Completed: ${c.halls} halls, ${c.bookings} bookings, ${c.maintenance} maintenance windows restored.${warn}`,
      });
    } catch {
      setBanner({ type: 'error', text: 'Network error during restore.' });
    } finally {
      setRestoringId(null);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as BackupSnapshotPayload;
      setUploadedPayload(parsed);
      setUploadedFileName(file.name);
      setBanner(null);
    } catch {
      setUploadedPayload(null);
      setUploadedFileName('');
      setBanner({ type: 'error', text: 'Invalid JSON backup file.' });
    }
  };

  return (
    <div className="space-y-6">
      {banner && (
        <Alert variant={banner.type === 'success' ? 'success' : 'error'}>
          {banner.text}
        </Alert>
      )}

      {/* Controlled Data Exports */}
      <section className="civic-card p-5 bg-white border border-[#E5DFD5] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#E5DFD5] pb-3">
          <div>
            <h2 className="text-base font-bold text-[#1C1917] flex items-center gap-2">
              <FileSpreadsheet className="w-4 h-4 text-[#1A3B2B]" />
              <span>Controlled Data Exports</span>
            </h2>
            <p className="text-xs text-[#615B52]">
              All exports require admin authentication and are logged to the immutable audit trail.
            </p>
          </div>
          <Badge variant="success" className="text-[10px] self-start sm:self-auto">
            Audited Access
          </Badge>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-4 rounded-md border border-[#E5DFD5] bg-[#FBF9F5] space-y-3">
            <h3 className="text-sm font-bold text-[#1C1917]">Community Halls Directory</h3>
            <p className="text-xs text-[#615B52]">
              Export all active and archived halls, capacities, hourly rates, hours, and amenities.
            </p>
            <div className="flex flex-wrap gap-2">
              <a href="/api/admin/exports?dataset=halls&format=csv">
                <Button type="button" variant="outline" size="sm" className="text-xs gap-1.5 bg-white">
                  <Download className="w-3.5 h-3.5" />
                  Export CSV
                </Button>
              </a>
              <a href="/api/admin/exports?dataset=halls&format=json">
                <Button type="button" variant="outline" size="sm" className="text-xs gap-1.5 bg-white">
                  <FileJson className="w-3.5 h-3.5" />
                  Export JSON
                </Button>
              </a>
            </div>
          </div>

          <div className="p-4 rounded-md border border-[#E5DFD5] bg-[#FBF9F5] space-y-3">
            <h3 className="text-sm font-bold text-[#1C1917]">Booking Records</h3>
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <select
                aria-label="Booking status filter"
                value={bookingStatusFilter}
                onChange={(e) => setBookingStatusFilter(e.target.value as BookingStatus | 'ALL')}
                className="h-8 px-2 rounded border border-[#D8CBB8] bg-white text-xs"
              >
                <option value="ALL">All Statuses</option>
                <option value="PENDING">Pending Only</option>
                <option value="APPROVED">Approved Only</option>
                <option value="REJECTED">Rejected Only</option>
                <option value="CANCELLED">Cancelled Only</option>
              </select>
              <label className="inline-flex items-center gap-1.5 cursor-pointer text-[#47433E]">
                <input
                  type="checkbox"
                  checked={includePii}
                  onChange={(e) => setIncludePii(e.target.checked)}
                  className="accent-[#1A3B2B]"
                />
                <span>Include unmasked email/phone PII</span>
              </label>
            </div>
            <div className="flex flex-wrap gap-2">
              <a
                href={`/api/admin/exports?dataset=bookings&format=csv&status=${encodeURIComponent(
                  bookingStatusFilter
                )}&includePii=${includePii}`}
              >
                <Button type="button" variant="outline" size="sm" className="text-xs gap-1.5 bg-white">
                  <Download className="w-3.5 h-3.5" />
                  Export CSV
                </Button>
              </a>
              <a
                href={`/api/admin/exports?dataset=bookings&format=json&status=${encodeURIComponent(
                  bookingStatusFilter
                )}&includePii=${includePii}`}
              >
                <Button type="button" variant="outline" size="sm" className="text-xs gap-1.5 bg-white">
                  <FileJson className="w-3.5 h-3.5" />
                  Export JSON
                </Button>
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Scheduled & Manual Backups */}
      <section className="civic-card p-5 bg-white border border-[#E5DFD5] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E5DFD5] pb-3">
          <div>
            <h2 className="text-base font-bold text-[#1C1917] flex items-center gap-2">
              <DatabaseBackup className="w-4 h-4 text-[#1A3B2B]" />
              <span>Scheduled &amp; Manual Backup Snapshots</span>
            </h2>
            <p className="text-xs text-[#615B52] flex items-center gap-1.5 mt-0.5">
              <Clock className="w-3.5 h-3.5 text-[#C85A32]" />
              <span>
                Scheduled daily backup via <code className="font-mono">/api/cron/backup</code> at 02:00 UTC (`0 2 * * *`).
              </span>
            </p>
          </div>
          <Button
            type="button"
            disabled={creatingBackup}
            onClick={handleCreateBackup}
            className="bg-[#1A3B2B] hover:bg-[#132B20] text-white text-xs gap-1.5 shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${creatingBackup ? 'animate-spin' : ''}`} />
            {creatingBackup ? 'Creating Snapshot...' : 'Create Backup Snapshot Now'}
          </Button>
        </div>

        {snapshots.length === 0 ? (
          <p className="text-xs text-[#615B52] py-6 text-center">
            No backup snapshots recorded yet. Click &ldquo;Create Backup Snapshot Now&rdquo; to generate the first verified snapshot.
          </p>
        ) : (
          <div className="divide-y divide-[#E5DFD5]">
            {snapshots.map((snap) => (
              <div
                key={snap.id}
                className="py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-bold text-[#1A3B2B]">{snap.snapshotCode}</span>
                    <Badge variant={snap.triggerType === 'SCHEDULED' ? 'success' : 'default'} className="text-[10px]">
                      {snap.triggerType}
                    </Badge>
                    <span className="text-[#615B52]">
                      {new Date(snap.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <p className="text-[#47433E]">
                    {snap.recordCounts.halls} halls &bull; {snap.recordCounts.bookings} bookings &bull;{' '}
                    {snap.recordCounts.maintenance} maintenance &bull; {(snap.sizeBytes / 1024).toFixed(1)} KB
                  </p>
                  <p className="font-mono text-[10px] text-[#8A8275]">
                    SHA-256: {snap.checksumSha256}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <a href={`/api/admin/backups?id=${encodeURIComponent(snap.id)}&download=1`}>
                    <Button type="button" variant="outline" size="sm" className="text-xs gap-1">
                      <Download className="w-3.5 h-3.5" />
                      Download JSON
                    </Button>
                  </a>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={restoringId === snap.id}
                    onClick={() => handleRestore({ snapshotId: snap.id, dryRun: true })}
                    className="text-xs"
                  >
                    Dry-Run Restore
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    disabled={restoringId === snap.id}
                    onClick={() => handleRestore({ snapshotId: snap.id, dryRun: false })}
                    className="text-xs bg-[#C85A32] hover:bg-[#A63F1B] text-white"
                  >
                    Restore
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Restore from File & Documented Runbook */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="civic-card p-5 bg-white border border-[#E5DFD5] space-y-3">
          <h2 className="text-base font-bold text-[#1C1917] flex items-center gap-2">
            <Upload className="w-4 h-4 text-[#1A3B2B]" />
            <span>Restore from Backup File</span>
          </h2>
          <p className="text-xs text-[#615B52]">
            Upload a previously downloaded <code className="font-mono">BKP-*.json</code> snapshot file. Always run a dry-run verification before executing restore.
          </p>
          <input
            type="file"
            accept="application/json,.json"
            onChange={handleFileChange}
            className="block w-full text-xs text-[#47433E] file:mr-3 file:py-1.5 file:px-3 file:rounded file:border file:border-[#D8CBB8] file:bg-[#FBF9F5] file:text-xs file:font-semibold"
          />
          {uploadedPayload && (
            <div className="p-3 rounded bg-[#FBF9F5] border border-[#E5DFD5] text-xs space-y-2">
              <div className="flex items-center gap-1.5 font-semibold text-[#1A3B2B]">
                <CheckCircle2 className="w-4 h-4" />
                <span>Loaded {uploadedFileName}</span>
              </div>
              <p className="text-[#615B52]">
                {uploadedPayload.halls?.length || 0} halls, {uploadedPayload.bookings?.length || 0} bookings,{' '}
                {uploadedPayload.maintenance?.length || 0} maintenance windows.
              </p>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={restoringId === 'upload'}
                  onClick={() => handleRestore({ payload: uploadedPayload, dryRun: true })}
                  className="text-xs"
                >
                  Dry-Run Verify
                </Button>
                <Button
                  type="button"
                  size="sm"
                  disabled={restoringId === 'upload'}
                  onClick={() => handleRestore({ payload: uploadedPayload, dryRun: false })}
                  className="text-xs bg-[#C85A32] hover:bg-[#A63F1B] text-white"
                >
                  Execute Restore
                </Button>
              </div>
            </div>
          )}
        </section>

        <section className="civic-card p-5 bg-white border border-[#E5DFD5] space-y-3">
          <h2 className="text-base font-bold text-[#1C1917] flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-[#1A3B2B]" />
            <span>Documented Restore Process</span>
          </h2>
          <ol className="list-decimal pl-4 space-y-1.5 text-xs text-[#47433E] leading-relaxed">
            <li>
              <strong>Verify Integrity:</strong> Check the SHA-256 checksum and run <em>Dry-Run Restore</em> to confirm record counts before writing.
            </li>
            <li>
              <strong>Application Restore:</strong> Use <em>Restore</em> above to upsert <code className="font-mono">halls</code>, <code className="font-mono">bookings</code>, and <code className="font-mono">maintenance_windows</code> by primary key.
            </li>
            <li>
              <strong>Database-Level Recovery:</strong> For full schema/auth recovery, use Supabase Point-in-Time Recovery (PITR) or <code className="font-mono">pg_restore</code> as documented in <code className="font-mono">docs/BACKUP_AND_RESTORE.md</code>.
            </li>
            <li>
              <strong>Cron Security:</strong> Configure <code className="font-mono">CRON_SECRET</code> in Vercel environment variables to protect <code className="font-mono">/api/cron/backup</code>.
            </li>
          </ol>
          <div className="p-2.5 rounded bg-[#EBF3EE] border border-[#CDE3D5] text-[11px] text-[#1A3B2B] flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>Full runbook stored in repository at <code>docs/BACKUP_AND_RESTORE.md</code>.</span>
          </div>
        </section>
      </div>
    </div>
  );
}
