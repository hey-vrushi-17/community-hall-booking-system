import { Metadata } from 'next';
import { connection } from 'next/server';
import { redirect } from 'next/navigation';
import { Users } from 'lucide-react';
import { requireAdminOnly } from '@/lib/auth/admin-auth';
import {
  getPermissionAuditHistory,
  getStaffScheduleView,
  listUsersAndStaff,
} from '@/lib/services/staff-service';
import { getAllHallsAdmin } from '@/lib/services/hall-service';
import { StaffManagementClient } from '@/components/admin/staff-management-client';

export const metadata: Metadata = {
  title: 'Staff & Role Management | CivicSpaces Admin',
  description: 'Manage user roles, hall assignments for staff, staff schedules, and permission audit history.',
};

export const instant = false;

export default async function AdminStaffPage() {
  await connection();
  const session = await requireAdminOnly();
  if (!session.isAuthenticated || !session.user) {
    redirect('/admin/check-in');
  }

  const [users, halls, schedule, auditEvents] = await Promise.all([
    listUsersAndStaff(),
    getAllHallsAdmin(true),
    getStaffScheduleView({ actorUser: session.user }),
    getPermissionAuditHistory(),
  ]);

  return (
    <div className="space-y-6">
      <div className="border-b border-[#E5DFD5] pb-5">
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#EBF3EE] text-[#1A3B2B] text-xs font-semibold mb-2">
          <Users className="w-3.5 h-3.5" />
          <span>Access Control &amp; Scheduling</span>
        </div>
        <h1 className="text-2xl font-bold text-[#1C1917] tracking-tight">
          Role-Based Staff Management
        </h1>
        <p className="text-sm text-[#615B52] mt-1">
          Assign Customer, Hall Staff, and Administrator roles, scope Hall Staff to specific venues, inspect staff schedules, and audit permission changes.
        </p>
      </div>

      <StaffManagementClient
        initialUsers={users}
        halls={halls}
        initialSchedule={schedule}
        initialAuditEvents={auditEvents}
        currentAdminEmail={session.user.email}
      />
    </div>
  );
}
