import { Metadata } from 'next';
import { canAccessHall, getAdminSession } from '@/lib/auth/admin-auth';
import { getAllBookings, getAllMaintenance } from '@/lib/services/booking-store';
import { getAllHallsAdmin } from '@/lib/services/hall-service';
import { getAllDamageReports } from '@/lib/services/damage-report-store';
import { listStaffTasks } from '@/lib/services/staff-task-store';
import { redactBookingCustomerContact } from '@/lib/services/staff-service';
import { AdminCalendarClient } from '@/components/admin/admin-calendar-client';

export const metadata: Metadata = {
  title: 'Master Facility Calendar | CivicSpaces Administration',
  description: 'Master calendar showing confirmed events and scheduled maintenance.',
};

export const instant = false;

export default async function AdminCalendarPage() {
  const session = await getAdminSession();
  const [allBookings, allMaintenance, allHalls, allDamageReports, allInspectionTasks] =
    await Promise.all([
      getAllBookings(),
      getAllMaintenance(),
      getAllHallsAdmin(true),
      getAllDamageReports(),
      listStaffTasks({ category: 'INSPECTION' }),
    ]);

  const isStaff = session.user?.role === 'STAFF';
  const bookings = isStaff
    ? allBookings
        .filter((b) => canAccessHall(session.user, b.hallId))
        .map(redactBookingCustomerContact)
    : allBookings;
  const maintenance = isStaff
    ? allMaintenance.filter((m) => canAccessHall(session.user, m.hallId))
    : allMaintenance;
  const halls = isStaff
    ? allHalls.filter((h) => canAccessHall(session.user, h.id))
    : allHalls;
  const damageReports = isStaff
    ? allDamageReports.filter((d) => canAccessHall(session.user, d.hallId))
    : allDamageReports;
  const inspectionTasks = isStaff
    ? allInspectionTasks.filter((t) => Boolean(t.hallId && canAccessHall(session.user, t.hallId)))
    : allInspectionTasks;

  return (
    <div className="space-y-6">
      <div className="border-b border-[#E5DFD5] pb-4">
        <h1 className="text-2xl sm:text-3xl font-bold text-[#1C1917] tracking-tight">
          Master Facility Calendar
        </h1>
        <p className="text-xs sm:text-sm text-[#615B52] mt-1">
          Review approved bookings, pending requests, maintenance closures, and scheduled inspections across all facilities.
        </p>
      </div>

      <AdminCalendarClient
        bookings={bookings}
        maintenance={maintenance}
        halls={halls}
        damageReports={damageReports}
        inspectionTasks={inspectionTasks}
      />
    </div>
  );
}
