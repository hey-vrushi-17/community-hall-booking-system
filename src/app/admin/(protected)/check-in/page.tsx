import { Metadata } from 'next';
import { connection } from 'next/server';
import { QrCode } from 'lucide-react';
import { canAccessHall, getAdminSession } from '@/lib/auth/admin-auth';
import { listApprovedBookingsWithCheckIn } from '@/lib/services/checkin-store';
import { redactBookingCustomerContact } from '@/lib/services/staff-service';
import { CheckInConsole } from '@/components/admin/check-in-console';

export const metadata: Metadata = {
  title: 'Check-In & Event Completion | CivicSpaces Admin',
  description: 'Verify booking references or QR codes, check in guests, and record post-event hall inspections.',
};

export const instant = false;

export default async function AdminCheckInPage({
  searchParams,
}: {
  searchParams?: Promise<{ q?: string }>;
}) {
  await connection();
  const resolvedParams = searchParams ? await searchParams : undefined;
  const initialQuery = resolvedParams?.q?.trim() || undefined;
  const session = await getAdminSession();
  const allItems = await listApprovedBookingsWithCheckIn();
  const initialItems =
    session.user?.role === 'STAFF'
      ? allItems
          .filter((item) => canAccessHall(session.user, item.booking.hallId))
          .map((item) => ({
            booking: redactBookingCustomerContact(item.booking),
            checkIn: { ...item.checkIn, requesterEmail: 'Protected' },
          }))
      : allItems;

  return (
    <div className="space-y-6">
      <div className="border-b border-[#E5DFD5] pb-5">
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#EBF3EE] text-[#1A3B2B] text-xs font-semibold mb-2">
          <QrCode className="w-3.5 h-3.5" />
          <span>Event Operations</span>
        </div>
        <h1 className="text-2xl font-bold text-[#1C1917] tracking-tight">
          Check-In &amp; Event Completion
        </h1>
        <p className="text-sm text-[#615B52] mt-1">
          Verify reservations by booking reference or QR code, mark halls inspected after events, and track follow-up tasks.
        </p>
      </div>

      <CheckInConsole initialItems={initialItems} initialQuery={initialQuery} />
    </div>
  );
}
