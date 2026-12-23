import { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { canAccessHall, getAdminSession } from '@/lib/auth/admin-auth';
import { getAllBookings } from '@/lib/services/booking-store';
import { getAllHallsAdmin } from '@/lib/services/hall-service';
import { getAllRecurringSeries } from '@/lib/services/recurring-booking-store';
import { listAllMultiBookingGroups } from '@/lib/services/multi-booking-store';
import { getAllBookingAmendments } from '@/lib/services/amendment-store';
import {
  getBookingChangeHistory,
  listCancellationRequests,
} from '@/lib/services/cancellation-request-store';
import { listPendingReviewsForReviewer } from '@/lib/services/approval-workflow-service';
import { redactBookingCustomerContact } from '@/lib/services/staff-service';
import { RequestQueueClient } from '@/components/admin/request-queue-client';

export const metadata: Metadata = {
  title: 'Booking Request Queue | CivicSpaces Administration',
  description: 'Review, approve, and decline community hall reservation requests.',
};

export const instant = false;

export default async function AdminQueuePage() {
  const session = await getAdminSession();
  if (!session.isAuthenticated || !session.user) {
    redirect('/admin/login');
  }

  const isStaff = session.user.role === 'STAFF';
  const [
    rawBookings,
    rawHalls,
    recurringSeries,
    multiGroups,
    amendments,
    cancellationRequests,
    changeHistory,
    myPendingReviews,
  ] = await Promise.all([
    getAllBookings(),
    getAllHallsAdmin(true),
    getAllRecurringSeries(),
    listAllMultiBookingGroups(),
    getAllBookingAmendments(),
    listCancellationRequests(),
    getBookingChangeHistory(),
    listPendingReviewsForReviewer(session.user),
  ]);

  const bookings = isStaff
    ? rawBookings
        .filter((b) => canAccessHall(session.user, b.hallId))
        .map(redactBookingCustomerContact)
    : rawBookings;
  const halls = isStaff
    ? rawHalls.filter((h) => canAccessHall(session.user, h.id))
    : rawHalls;
  const assignedReviewBookingIds = myPendingReviews.map((item) => item.booking.id);

  return (
    <div className="space-y-6">
      <div className="border-b border-[#E5DFD5] pb-4">
        <h1 className="text-2xl sm:text-3xl font-bold text-[#1C1917] tracking-tight">
          Booking Request Queue
        </h1>
        <p className="text-xs sm:text-sm text-[#615B52] mt-1">
          Evaluate submitted citizen reservations, verify facility capacity compliance, and issue administrative approval decisions.
        </p>
      </div>

      <RequestQueueClient
        initialBookings={bookings}
        halls={halls}
        initialRecurringSeries={isStaff ? [] : recurringSeries}
        initialMultiGroups={isStaff ? [] : multiGroups}
        initialAmendments={isStaff ? [] : amendments}
        initialCancellationRequests={isStaff ? [] : cancellationRequests}
        initialChangeHistory={isStaff ? [] : changeHistory}
        assignedReviewBookingIds={assignedReviewBookingIds}
      />
    </div>
  );
}
