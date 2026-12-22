import { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Settings } from 'lucide-react';
import { requireAdminOnly } from '@/lib/auth/admin-auth';
import { getSettingsAuditHistory, getSystemSettings } from '@/lib/services/settings-store';
import { SettingsManagementClient } from '@/components/admin/settings-management-client';

export const metadata: Metadata = {
  title: 'Configuration Settings | CivicSpaces Admin',
  description: 'Manage operating hours, cancellation windows, deposit rules, notification preferences, and policies.',
};

export const instant = false;

export default async function AdminSettingsPage() {
  const session = await requireAdminOnly();
  if (!session.isAuthenticated || !session.user) {
    redirect('/admin/calendar');
  }
  const [initialSettings, initialHistory] = await Promise.all([
    getSystemSettings(),
    getSettingsAuditHistory(),
  ]);

  return (
    <div className="space-y-6">
      <div className="border-b border-[#E5DFD5] pb-5">
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#EBF3EE] text-[#1A3B2B] text-xs font-semibold mb-2">
          <Settings className="w-3.5 h-3.5" />
          <span>System Governance</span>
        </div>
        <h1 className="text-2xl font-bold text-[#1C1917] tracking-tight">
          Configuration Settings
        </h1>
        <p className="text-sm text-[#615B52] mt-1">
          Manage default operating hours, cancellation windows, deposit rules, notification preferences, and facility policies. All updates are logged in the audit history.
        </p>
      </div>

      <SettingsManagementClient
        initialSettings={initialSettings}
        initialHistory={initialHistory}
      />
    </div>
  );
}
