import { Metadata } from 'next';
import { ListChecks } from 'lucide-react';
import { listStaffTasks } from '@/lib/services/staff-task-store';
import { getAllHallsAdmin } from '@/lib/services/hall-service';
import { getAllBookings } from '@/lib/services/booking-store';
import { StaffTasksClient } from '@/components/admin/staff-tasks-client';
import { OperationalChecklistPanel } from '@/components/admin/operational-checklist-panel';

export const metadata: Metadata = {
  title: 'Staff Task Assignment | CivicSpaces Admin',
  description: 'Assign inspections, setup, cleaning, and maintenance tasks to staff and track completion.',
};

export const dynamic = 'force-dynamic';

export default async function AdminTasksPage() {
  const [initialTasks, halls, bookings] = await Promise.all([
    listStaffTasks(),
    getAllHallsAdmin(true),
    getAllBookings(),
  ]);
  const approvedBookings = bookings.filter((b) => b.status === 'APPROVED');

  return (
    <div className="space-y-8">
      <div className="border-b border-[#E5DFD5] pb-5">
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#EBF3EE] text-[#1A3B2B] text-xs font-semibold mb-2">
          <ListChecks className="w-3.5 h-3.5" />
          <span>Operations Workflow</span>
        </div>
        <h1 className="text-2xl font-bold text-[#1C1917] tracking-tight">
          Staff Task Assignment &amp; Operational Checklists
        </h1>
        <p className="text-sm text-[#615B52] mt-1">
          Manage event checklists (opening, closing, cleaning, safety, equipment return) and assign ad-hoc staff tasks.
        </p>
      </div>

      <section className="civic-card p-5 bg-white border border-[#E5DFD5] space-y-4">
        <div className="border-b border-[#E5DFD5] pb-3">
          <h2 className="text-base font-bold text-[#1C1917]">
            Approved Event Operational Checklists
          </h2>
          <p className="text-xs text-[#615B52]">
            Mark opening, safety, cleaning, equipment return, and closing tasks complete or log issues linked to the booking.
          </p>
        </div>
        <OperationalChecklistPanel approvedBookings={approvedBookings} />
      </section>

      <StaffTasksClient initialTasks={initialTasks} halls={halls} bookings={bookings} />
    </div>
  );
}
