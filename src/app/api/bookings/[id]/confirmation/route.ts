import { NextRequest, NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/auth/admin-auth';
import { bookingStore, getBookingById } from '@/lib/services/booking-store';
import { getHallById } from '@/lib/services/hall-service';
import { getPaymentForBooking } from '@/lib/services/payment-store';
import {
  buildBookingConfirmationData,
  generateConfirmationPdfBuffer,
  generatePrintableConfirmationHtml,
} from '@/lib/services/booking-confirmation-pdf';
import { isSupabaseConfigured, rethrowNextControlFlowError } from '@/lib/supabase/config';
import { createClient } from '@/lib/supabase/server';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const { searchParams } = new URL(request.url);
    const format = searchParams.get('format') === 'html' ? 'html' : 'pdf';

    // 1. Authenticate caller (must be signed-in owner or Administrator)
    const adminSession = await getAdminSession();
    const isAdmin = adminSession.isAuthenticated && adminSession.user?.role === 'ADMIN';

    let userId: string | null = null;
    let userEmail: string | null = null;
    if (!isAdmin) {
      if (!isSupabaseConfigured()) {
        return NextResponse.json(
          { error: 'Authentication is required to access private booking documents.' },
          { status: 401 }
        );
      }
      const supabase = await createClient();
      const { data: authData } = supabase
        ? await supabase.auth.getUser()
        : { data: { user: null } };
      if (!authData?.user) {
        return NextResponse.json(
          { error: 'Please sign in to access booking confirmation documents.' },
          { status: 401 }
        );
      }
      userId = authData.user.id;
      userEmail = authData.user.email || null;
    }

    // 2. Fetch current database state
    const booking = await getBookingById(id);
    if (!booking) {
      return NextResponse.json({ error: 'Booking not found.' }, { status: 404 });
    }

    // 3. Verify ownership or Administrator permission
    const isOwner =
      Boolean(userId && booking.userId && booking.userId === userId) ||
      Boolean(
        userEmail &&
          booking.requesterEmail &&
          userEmail.toLowerCase() === booking.requesterEmail.toLowerCase()
      );

    if (!isAdmin && !isOwner) {
      return NextResponse.json(
        { error: 'Forbidden: You do not have permission to access this booking document.' },
        { status: 403 }
      );
    }

    // 4. Customer confirmation documents require APPROVED status; Administrators may download any booking record
    if (!isAdmin && booking.status !== 'APPROVED') {
      return NextResponse.json(
        {
          error: `Booking confirmation PDF is available only for APPROVED reservations (current status: ${booking.status}).`,
        },
        { status: 409 }
      );
    }

    const [hall, payment] = await Promise.all([
      getHallById(booking.hallId),
      getPaymentForBooking(booking),
    ]);

    const confirmationData = buildBookingConfirmationData(booking, hall, payment);
    const isAdminRecord = isAdmin && booking.status !== 'APPROVED';

    await bookingStore
      .recordAuditEvent({
        actorEmail: isAdmin ? adminSession.user!.email : userEmail || booking.requesterEmail,
        action: 'BOOKING_DOCUMENT_GENERATED',
        entityType: 'Booking',
        entityId: booking.id,
        summary: `Generated ${format.toUpperCase()} ${isAdminRecord ? 'booking record' : 'confirmation'} for ${booking.referenceNumber}.`,
        metadata: {
          documentType: isAdminRecord ? 'ADMIN_BOOKING_RECORD' : 'BOOKING_CONFIRMATION',
          format,
        },
      })
      .catch(() => undefined);

    if (format === 'html') {
      const pdfUrl = `/api/bookings/${encodeURIComponent(booking.id)}/confirmation?format=pdf`;
      const html = generatePrintableConfirmationHtml(confirmationData, pdfUrl, {
        isAdminRecord,
      });
      return new NextResponse(html, {
        status: 200,
        headers: {
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'no-store',
        },
      });
    }

    const pdfBytes = await generateConfirmationPdfBuffer(confirmationData, { isAdminRecord });
    const filenamePrefix = isAdminRecord ? 'Booking-Record' : 'Booking-Confirmation';

    return new NextResponse(Buffer.from(pdfBytes), {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${filenamePrefix}-${booking.referenceNumber}.pdf"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    console.error('Booking confirmation document error:', err);
    return NextResponse.json(
      { error: 'Unable to generate booking confirmation document.' },
      { status: 500 }
    );
  }
}
