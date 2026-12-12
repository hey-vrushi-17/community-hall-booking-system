import { Metadata } from 'next';
import { FileText } from 'lucide-react';
import { listDocumentTemplates } from '@/lib/services/document-template-store';
import { getAllHallsAdmin } from '@/lib/services/hall-service';
import { getAllBookings } from '@/lib/services/booking-store';
import { TemplatesManagementClient } from '@/components/admin/templates-management-client';

export const metadata: Metadata = {
  title: 'Document Templates | CivicSpaces Admin',
  description: 'Attach event rules, setup instructions, and required forms to halls or bookings.',
};

export const dynamic = 'force-dynamic';

export default async function AdminTemplatesPage() {
  const [initialTemplates, halls, bookings] = await Promise.all([
    listDocumentTemplates(),
    getAllHallsAdmin(true),
    getAllBookings(),
  ]);

  return (
    <div className="space-y-6">
      <div className="border-b border-[#E5DFD5] pb-5">
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#EBF3EE] text-[#1A3B2B] text-xs font-semibold mb-2">
          <FileText className="w-3.5 h-3.5" />
          <span>Applicant Resources</span>
        </div>
        <h1 className="text-2xl font-bold text-[#1C1917] tracking-tight">
          Application Document Templates
        </h1>
        <p className="text-sm text-[#615B52] mt-1">
          Attach standard event rules, setup instructions, and required forms to any hall or individual booking so applicants can view and download them.
        </p>
      </div>

      <TemplatesManagementClient
        initialTemplates={initialTemplates}
        halls={halls}
        bookings={bookings}
      />
    </div>
  );
}
