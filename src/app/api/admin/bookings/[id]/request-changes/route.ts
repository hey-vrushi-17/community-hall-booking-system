import { NextRequest, NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/auth/admin-auth';
import { requestBookingChanges, getBookingById } from '@/lib/services/booking-store';
import { sendBookingNotificationEmail } from '@/lib/services/email-service';
import { notifyCustomerBookingChangedByAdmin } from '@/lib/services/in-app-notification-service';

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getAdminSession();
    if (!session.isAuthenticated || !session.user) {
      return NextResponse.json(
        { error: 'Unauthorized: Administrator permissions required.' },
        { status: 403 }
      );
    }

    const { id } = await context.params;
    const body = await request.json().catch(() => ({}));
    const decisionNotes = typeof body.decisionNotes === 'string' ? body.decisionNotes.trim() : '';

    if (decisionNotes.length < 3) {
      return NextResponse.json(
        { error: 'Please specify the requested changes (at least 3 characters).' },
        { status: 422 }
      );
    }

    const booking = await getBookingById(id);
    if (!booking) {
      return NextResponse.json(
        { error: `Booking request with ID "${id}" was not found.` },
        { status: 404 }
      );
    }

    const result = await requestBookingChanges(
      id,
      session.user.email,
      decisionNotes,
      session.user.id
    );

    if (!result.success || !result.booking) {
      return NextResponse.json(
        { error: result.error || 'Failed to record change request.' },
        { status: 400 }
      );
    }

    await notifyCustomerBookingChangedByAdmin(
      result.booking,
      `changes-${Date.now()}`,
      `Administrator requested changes: ${decisionNotes}`
    ).catch(() => undefined);

    const emailResult = await sendBookingNotificationEmail(
      'CHANGES_REQUESTED',
      result.booking,
      decisionNotes
    );

    return NextResponse.json({
      success: true,
      booking: result.booking,
      emailNotification: emailResult,
      message: `Change request sent for booking ${booking.referenceNumber}.`,
    });
  } catch (err: unknown) {
    console.error('Admin request-changes error:', err);
    return NextResponse.json(
      { error: 'An unexpected server error occurred while requesting changes.' },
      { status: 500 }
    );
  }
}
