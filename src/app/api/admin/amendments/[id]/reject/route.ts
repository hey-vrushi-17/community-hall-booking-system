import { NextRequest, NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/auth/admin-auth';
import { rejectBookingAmendment } from '@/lib/services/amendment-store';
import { getBookingById } from '@/lib/services/booking-store';
import { notifyCustomerBookingChangedByAdmin } from '@/lib/services/in-app-notification-service';
import { rethrowNextControlFlowError } from '@/lib/supabase/config';

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getAdminSession();
    if (!session.isAuthenticated || !session.user) {
      return NextResponse.json(
        { error: 'Unauthorized: Administrator or Staff permissions required.' },
        { status: 403 }
      );
    }

    const { id } = await context.params;
    const body = await request.json().catch(() => ({}));
    const decisionNotes =
      typeof body.decisionNotes === 'string' && body.decisionNotes.trim()
        ? body.decisionNotes.trim()
        : 'Amendment request declined by municipal facility administrator.';

    const result = await rejectBookingAmendment({
      amendmentId: id,
      actorEmail: session.user.email,
      actorId: session.user.id,
      decisionNotes,
    });

    if (!result.success) {
      return NextResponse.json(
        { error: result.error || 'Unable to decline booking amendment.' },
        { status: result.statusCode || 400 }
      );
    }

    if (result.amendment) {
      const booking = await getBookingById(result.amendment.bookingId);
      if (booking) {
        await notifyCustomerBookingChangedByAdmin(
          booking,
          `amendment-rejected-${result.amendment.id}`,
          `Reschedule/amendment request (${result.amendment.amendmentReference}) was declined. ${decisionNotes}`
        ).catch(() => undefined);
      }
    }

    return NextResponse.json({
      success: true,
      amendment: result.amendment,
      message: `Amendment ${result.amendment?.amendmentReference} declined. Original booking remains unchanged.`,
    });
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    return NextResponse.json(
      { error: 'Unexpected error while declining booking amendment.' },
      { status: 500 }
    );
  }
}
