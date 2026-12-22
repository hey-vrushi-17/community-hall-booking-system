import { NextResponse } from 'next/server';
import { isSupabaseConfigured, rethrowNextControlFlowError } from '@/lib/supabase/config';
import { createClient } from '@/lib/supabase/server';
import { getAllBookings, getAuditEvents } from '@/lib/services/booking-store';

export interface DigitalDocumentHistoryItem {
  id: string;
  bookingId: string;
  referenceNumber: string;
  hallName: string;
  documentType: 'CONFIRMATION_PDF' | 'PRINTABLE_CONFIRMATION' | 'RECEIPT_PDF' | 'QR_PASS';
  title: string;
  status: string;
  issuedAt: string;
  downloadUrl: string;
  printableUrl?: string;
}

export async function GET() {
  try {
    if (!isSupabaseConfigured()) {
      return NextResponse.json({ documents: [], generatedEvents: [] });
    }

    const supabase = await createClient();
    const { data: authData } = supabase
      ? await supabase.auth.getUser()
      : { data: { user: null } };

    if (!authData?.user) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    }

    const allBookings = await getAllBookings();
    const userEmail = authData.user.email?.toLowerCase();
    const bookings = allBookings.filter(
      (b) =>
        (b.userId && b.userId === authData.user.id) ||
        (userEmail && b.requesterEmail.toLowerCase() === userEmail)
    );
    const approved = bookings.filter((b) => b.status === 'APPROVED');
    const bookingIds = new Set(bookings.map((b) => b.id));

    const documents: DigitalDocumentHistoryItem[] = [];
    for (const b of approved) {
      const encodedId = encodeURIComponent(b.id);
      documents.push({
        id: `doc-conf-${b.id}`,
        bookingId: b.id,
        referenceNumber: b.referenceNumber,
        hallName: b.hallName || 'Community Hall',
        documentType: 'CONFIRMATION_PDF',
        title: `Booking Confirmation PDF (${b.referenceNumber})`,
        status: b.status,
        issuedAt: b.updatedAt || b.createdAt,
        downloadUrl: `/api/bookings/${encodedId}/confirmation?format=pdf`,
        printableUrl: `/api/bookings/${encodedId}/confirmation?format=html`,
      });
      documents.push({
        id: `doc-receipt-${b.id}`,
        bookingId: b.id,
        referenceNumber: b.referenceNumber,
        hallName: b.hallName || 'Community Hall',
        documentType: 'RECEIPT_PDF',
        title: `Payment & Fee Receipt PDF (${b.referenceNumber})`,
        status: b.status,
        issuedAt: b.updatedAt || b.createdAt,
        downloadUrl: `/api/bookings/${encodedId}/receipt?format=pdf`,
        printableUrl: `/api/bookings/${encodedId}/receipt?format=html`,
      });
      documents.push({
        id: `doc-pass-${b.id}`,
        bookingId: b.id,
        referenceNumber: b.referenceNumber,
        hallName: b.hallName || 'Community Hall',
        documentType: 'QR_PASS',
        title: `Printable QR Booking Pass (${b.referenceNumber})`,
        status: b.status,
        issuedAt: b.updatedAt || b.createdAt,
        downloadUrl: `/api/bookings/${encodedId}/pass?format=svg`,
        printableUrl: `/api/bookings/${encodedId}/pass?format=html`,
      });
    }

    const allEvents = await getAuditEvents().catch(() => []);
    const generatedEvents = allEvents
      .filter((ev) => ev.action === 'BOOKING_DOCUMENT_GENERATED' && bookingIds.has(ev.entityId))
      .slice(0, 20);

    return NextResponse.json(
      { documents, generatedEvents },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    return NextResponse.json(
      { error: 'Unable to load digital document history.' },
      { status: 500 }
    );
  }
}
