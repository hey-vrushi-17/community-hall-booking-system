import { NextRequest, NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/auth/admin-auth';
import { confirmBookingCancellation, getBookingById } from '@/lib/services/booking-store';
import { sendBookingNotificationEmail } from '@/lib/services/email-service';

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
    const decisionNotes =
      typeof body.decisionNotes === 'string' && body.decisionNotes.trim().length >= 3
        ? body.decisionNotes.trim()
        : 'Cancellation confirmed by staff; time slot released.';

    const booking = await getBookingById(id);
    if (!booking) {
      return NextResponse.json(
        { error: `Booking request with ID "${id}" was not found.` },
        { status: 404 }
      );
    }

    const result = await confirmBookingCancellation(
      id,
      session.user.email,
      decisionNotes,
      session.user.id
    );

    if (!result.success || !result.booking) {
      return NextResponse.json(
        { error: result.error || 'Failed to confirm cancellation.' },
        { status: 400 }
      );
    }

    const emailResult = await sendBookingNotificationEmail(
      'DECLINED',
      result.booking,
      `Cancellation confirmed: ${decisionNotes}`
    );

    return NextResponse.json({
      success: true,
      booking: result.booking,
      emailNotification: emailResult,
      message: `Cancellation confirmed for ${booking.referenceNumber}. The time slot is now released.`,
    });
  } catch (err: unknown) {
    console.error('Admin confirm-cancel error:', err);
    return NextResponse.json(
      { error: 'An unexpected server error occurred while confirming cancellation.' },
      { status: 500 }
    );
  }
}
