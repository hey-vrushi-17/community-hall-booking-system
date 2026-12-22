import { NextRequest, NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/auth/admin-auth';
import { approveBookingAmendment } from '@/lib/services/amendment-store';
import { rethrowNextControlFlowError } from '@/lib/supabase/config';
import { notifyCustomerBookingChangedByAdmin } from '@/lib/services/in-app-notification-service';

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
        : undefined;

    const result = await approveBookingAmendment({
      amendmentId: id,
      actorEmail: session.user.email,
      actorId: session.user.id,
      decisionNotes,
    });

    if (!result.success) {
      return NextResponse.json(
        { error: result.error || 'Unable to approve booking amendment.' },
        { status: result.statusCode || 400 }
      );
    }

    if (result.booking && result.amendment) {
      await notifyCustomerBookingChangedByAdmin(
        result.booking,
        `amendment-${result.amendment.id}`,
        `Schedule/setup amendment (${result.amendment.amendmentReference}) was approved and applied.`
      ).catch(() => undefined);
    }

    return NextResponse.json({
      success: true,
      amendment: result.amendment,
      booking: result.booking,
      message: `Amendment ${result.amendment?.amendmentReference} approved and applied to booking ${result.booking?.referenceNumber}.`,
    });
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    return NextResponse.json(
      { error: 'Unexpected error while approving booking amendment.' },
      { status: 500 }
    );
  }
}
