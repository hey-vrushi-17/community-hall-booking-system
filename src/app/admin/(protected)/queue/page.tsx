import { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { requireAdminOnly } from '@/lib/auth/admin-auth';
import { getAllBookings } from '@/lib/services/booking-store';
import { getAllHallsAdmin } from '@/lib/services/hall-service';
import { getAllRecurringSeries } from '@/lib/services/recurring-booking-store';
import { getAllBookingAmendments } from '@/lib/services/amendment-store';
import {
  getBookingChangeHistory,
  listCancellationRequests,
} from '@/lib/services/cancellation-request-store';
import { RequestQueueClient } from '@/components/admin/request-queue-client';

export const metadata: Metadata = {
  title: 'Booking Request Queue | CivicSpaces Administration',
  description: 'Review, approve, and decline community hall reservation requests.',
};

export const instant = false;

export default async function AdminQueuePage() {
  const session = await requireAdminOnly();
  if (!session.isAuthenticated || !session.user) {
    redirect('/admin/calendar');
  }
  const [bookings, halls, recurringSeries, amendments, cancellationRequests, changeHistory] =
    await Promise.all([
      getAllBookings(),
      getAllHallsAdmin(true),
      getAllRecurringSeries(),
      getAllBookingAmendments(),
      listCancellationRequests(),
      getBookingChangeHistory(),
    ]);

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
        initialRecurringSeries={recurringSeries}
        initialAmendments={amendments}
        initialCancellationRequests={cancellationRequests}
        initialChangeHistory={changeHistory}
      />
    </div>
  );
}
