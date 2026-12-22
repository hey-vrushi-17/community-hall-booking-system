import { Metadata } from 'next';
import { connection } from 'next/server';
import { redirect } from 'next/navigation';
import { requireAdminOnly } from '@/lib/auth/admin-auth';
import { getAdminDashboardSummary, getAllBookings, getAuditEvents } from '@/lib/services/booking-store';
import { getAdminAnalyticsReport } from '@/lib/services/admin-analytics-service';
import { listApprovedBookingsWithCheckIn } from '@/lib/services/checkin-store';
import { getAllWaitlistEntries } from '@/lib/services/waitlist-store';
import { listHallInventory } from '@/lib/services/inventory-store';
import { getAppTodayDateString, getDatePartInAppTz } from '@/lib/utils/timezone';
import { DatabaseSetupError, getAllHallsAdmin } from '@/lib/services/hall-service';
import { AdminDashboardClient } from '@/components/admin/admin-dashboard-client';
import { AlertTriangle } from 'lucide-react';
import { rethrowNextControlFlowError } from '@/lib/supabase/config';

export const metadata: Metadata = {
  title: 'Administrative Dashboard | CivicSpaces',
  description: 'Overview of community hall reservations, utilization, maintenance, and audit activity.',
};

export const instant = false;

export default async function AdminDashboardPage() {
  await connection();
  const adminSession = await requireAdminOnly();
  if (!adminSession.isAuthenticated || !adminSession.user) {
    redirect('/admin/calendar');
  }
  let summary = null;
  let halls = null;
  let recentAudit = null;
  let analyticsReport = null;
  let recentCheckIns = null;
  let todaysSchedule = null;
  let upcomingEventsCount = 0;
  let todaysCheckInsCount = 0;
  let waitlistSummary = { waitingCount: 0, notifiedCount: 0 };
  let inventoryIssues: Awaited<ReturnType<typeof listHallInventory>> = [];
  let dbError: string | null = null;

  try {
    const [s, h, a, r, c, approvedBookings, waitlistEntries, inventoryItems] = await Promise.all([
      getAdminDashboardSummary(),
      getAllHallsAdmin(true),
      getAuditEvents(),
      getAdminAnalyticsReport(),
      listApprovedBookingsWithCheckIn(),
      getAllBookings('APPROVED'),
      getAllWaitlistEntries().catch(() => []),
      listHallInventory().catch(() => []),
    ]);
    summary = s;
    halls = h;
    recentAudit = a;
    analyticsReport = r;

    const todayStr = getAppTodayDateString();
    upcomingEventsCount = approvedBookings.filter(
      (b) => getDatePartInAppTz(b.endTime) >= todayStr
    ).length;
    todaysSchedule = approvedBookings
      .filter((b) => getDatePartInAppTz(b.startTime) === todayStr)
      .sort((x, y) => new Date(x.startTime).getTime() - new Date(y.startTime).getTime());

    todaysCheckInsCount = c.filter(
      (item) => item.checkIn.checkedInAt && getDatePartInAppTz(item.checkIn.checkedInAt) === todayStr
    ).length;

    waitlistSummary = {
      waitingCount: waitlistEntries.filter((w) => w.status === 'WAITING').length,
      notifiedCount: waitlistEntries.filter((w) => w.status === 'NOTIFIED').length,
    };

    inventoryIssues = inventoryItems
      .filter(
        (item) =>
          item.damagedQuantity > 0 ||
          item.missingQuantity > 0 ||
          item.condition === 'NEEDS_REPAIR' ||
          item.condition === 'OUT_OF_SERVICE'
      )
      .slice(0, 6);

    recentCheckIns = c
      .map((item) => item.checkIn)
      .filter((rec) => rec.checkedInAt || rec.checkedOutAt || rec.status !== 'NOT_CHECKED_IN')
      .sort(
        (x, y) =>
          new Date(y.checkedOutAt || y.checkedInAt || y.updatedAt).getTime() -
          new Date(x.checkedOutAt || x.checkedInAt || x.updatedAt).getTime()
      )
      .slice(0, 8);
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    dbError =
      err instanceof DatabaseSetupError
        ? err.message
        : 'Unable to load administrative overview from the database.';
  }

  if (dbError || !summary || !halls || !recentAudit || !analyticsReport) {
    return (
      <div className="civic-card p-10 bg-white border border-[#FECDCA] text-center space-y-3">
        <AlertTriangle className="w-10 h-10 text-[#B42318] mx-auto" />
        <h1 className="text-lg font-bold text-[#1C1917]">Database Unavailable</h1>
        <p className="text-xs text-[#615B52] max-w-lg mx-auto">{dbError}</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="border-b border-[#E5DFD5] pb-4">
        <h1 className="text-2xl sm:text-3xl font-bold text-[#1C1917] tracking-tight">
          Facilities Management Overview
        </h1>
        <p className="text-xs sm:text-sm text-[#615B52] mt-1">
          Review pending booking requests, track hall capacity utilization, inspect scheduled maintenance, and monitor recent audit activity.
        </p>
      </div>

      <AdminDashboardClient
        summary={summary}
        halls={halls}
        recentAuditEvents={recentAudit.slice(0, 6)}
        initialAnalyticsReport={analyticsReport}
        recentCheckIns={recentCheckIns || []}
        todaysSchedule={todaysSchedule || []}
        upcomingEventsCount={upcomingEventsCount}
        todaysCheckInsCount={todaysCheckInsCount}
        waitlistSummary={waitlistSummary}
        inventoryIssues={inventoryIssues}
      />
    </div>
  );
}
