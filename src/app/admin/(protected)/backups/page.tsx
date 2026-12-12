import { Metadata } from 'next';
import { DatabaseBackup } from 'lucide-react';
import { listBackupSnapshots } from '@/lib/services/backup-service';
import { BackupManagementClient } from '@/components/admin/backup-management-client';

export const metadata: Metadata = {
  title: 'Backups & Data Exports | CivicSpaces Admin',
  description: 'Controlled exports of hall and booking records, scheduled backups, and restore tools.',
};

export const dynamic = 'force-dynamic';

export default async function AdminBackupsPage() {
  const initialSnapshots = await listBackupSnapshots();

  return (
    <div className="space-y-6">
      <div className="border-b border-[#E5DFD5] pb-5">
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#EBF3EE] text-[#1A3B2B] text-xs font-semibold mb-2">
          <DatabaseBackup className="w-3.5 h-3.5" />
          <span>Data Protection</span>
        </div>
        <h1 className="text-2xl font-bold text-[#1C1917] tracking-tight">
          Data Exports, Backups &amp; Restore
        </h1>
        <p className="text-sm text-[#615B52] mt-1">
          Generate audited exports of halls and bookings, manage scheduled and manual backup snapshots, and run verified restores.
        </p>
      </div>

      <BackupManagementClient initialSnapshots={initialSnapshots} />
    </div>
  );
}
