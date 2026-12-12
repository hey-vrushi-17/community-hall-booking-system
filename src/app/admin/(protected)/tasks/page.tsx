import { Metadata } from 'next';
import { ListChecks } from 'lucide-react';
import { listStaffTasks } from '@/lib/services/staff-task-store';
import { getAllHallsAdmin } from '@/lib/services/hall-service';
import { getAllBookings } from '@/lib/services/booking-store';
import { StaffTasksClient } from '@/components/admin/staff-tasks-client';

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

  return (
    <div className="space-y-6">
      <div className="border-b border-[#E5DFD5] pb-5">
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#EBF3EE] text-[#1A3B2B] text-xs font-semibold mb-2">
          <ListChecks className="w-3.5 h-3.5" />
          <span>Operations Workflow</span>
        </div>
        <h1 className="text-2xl font-bold text-[#1C1917] tracking-tight">
          Staff Task Assignment
        </h1>
        <p className="text-sm text-[#615B52] mt-1">
          Assign inspections, setup, cleaning, and maintenance tasks to staff and track owners, due dates, notes, and completion status.
        </p>
      </div>

      <StaffTasksClient initialTasks={initialTasks} halls={halls} bookings={bookings} />
    </div>
  );
}
