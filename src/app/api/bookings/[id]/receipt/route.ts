import { NextRequest, NextResponse } from 'next/server';
import { getBookingById } from '@/lib/services/booking-store';
import { getHallById } from '@/lib/services/hall-service';
import { getPaymentForBooking } from '@/lib/services/payment-store';
import { getAdminSession } from '@/lib/auth/admin-auth';
import { createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured, rethrowNextControlFlowError } from '@/lib/supabase/config';
import {
  buildBookingReceiptData,
  generatePrintableReceiptHtml,
  generateReceiptPdfBuffer,
  verifyReceiptToken,
} from '@/lib/services/receipt-service';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const { searchParams } = new URL(request.url);
    const token = searchParams.get('token')?.trim() || '';
    const format = searchParams.get('format') === 'pdf' ? 'pdf' : 'html';

    const booking = await getBookingById(id);
    if (!booking) {
      return NextResponse.json({ error: 'Booking not found.' }, { status: 404 });
    }

    let isAuthorized = false;
    if (token && verifyReceiptToken(token, booking.id, booking.requesterEmail)) {
      isAuthorized = true;
    } else {
      const adminSession = await getAdminSession();
      if (adminSession.isAuthenticated) {
        isAuthorized = true;
      } else if (isSupabaseConfigured()) {
        const supabase = await createClient();
        const { data: authData } = supabase
          ? await supabase.auth.getUser()
          : { data: { user: null } };
        const user = authData?.user;
        if (
          user &&
          ((booking.userId && user.id === booking.userId) ||
            (user.email && user.email.toLowerCase() === booking.requesterEmail.toLowerCase()))
        ) {
          isAuthorized = true;
        }
      }
    }

    if (!isAuthorized) {
      return NextResponse.json(
        { error: 'Forbidden: Valid receipt token or authorized account required.' },
        { status: 403 }
      );
    }

    const hall = await getHallById(booking.hallId);
    const payment = await getPaymentForBooking(booking, hall);
    const receipt = buildBookingReceiptData(booking, hall, payment);

    if (format === 'pdf') {
      const pdfBytes = await generateReceiptPdfBuffer(receipt);
      return new NextResponse(Buffer.from(pdfBytes), {
        status: 200,
        headers: {
          'Content-Type': 'application/pdf',
          'Content-Disposition': `attachment; filename="Receipt-${booking.referenceNumber}.pdf"`,
          'Cache-Control': 'no-store',
        },
      });
    }

    const pdfUrl = token
      ? `/api/bookings/${encodeURIComponent(booking.id)}/receipt?token=${encodeURIComponent(token)}&format=pdf`
      : `/api/bookings/${encodeURIComponent(booking.id)}/receipt?format=pdf`;
    const html = generatePrintableReceiptHtml(receipt, pdfUrl);

    return new NextResponse(html, {
      status: 200,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
      },
    });
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    console.error('Receipt generation error:', err);
    return NextResponse.json({ error: 'Unable to generate booking receipt.' }, { status: 500 });
  }
}
