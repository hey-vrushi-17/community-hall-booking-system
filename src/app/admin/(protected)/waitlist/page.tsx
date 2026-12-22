import { Metadata } from 'next';
import { connection } from 'next/server';
import { BellRing } from 'lucide-react';
import { getAllWaitlistEntries } from '@/lib/services/waitlist-store';
import { AdminWaitlistClient } from '@/components/admin/admin-waitlist-client';

export const metadata: Metadata = {
  title: 'Waitlist Management | CivicSpaces Admin',
  description: 'Manage waitlisted hall requests, check slot openings, and notify eligible customers.',
};

export const instant = false;

export default async function AdminWaitlistPage() {
  await connection();
  const initialEntries = await getAllWaitlistEntries();

  return (
    <div className="space-y-6">
      <div className="border-b border-[#E5DFD5] pb-4">
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#FAEEE8] text-[#C85A32] text-xs font-semibold mb-2">
          <BellRing className="w-3.5 h-3.5" />
          <span>Queue Management</span>
        </div>
        <h1 className="text-2xl font-bold text-[#1C1917] tracking-tight">
          Hall Booking Waitlist
        </h1>
        <p className="text-sm text-[#615B52] mt-1">
          Review customers waiting for unavailable slots. Waitlisted requests never auto-confirm—eligible users receive a timed claim window and must pass a fresh availability check before submitting a PENDING booking request.
        </p>
      </div>

      <AdminWaitlistClient initialEntries={initialEntries} />
    </div>
  );
}
