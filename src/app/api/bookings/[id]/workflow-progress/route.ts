import { NextRequest, NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/auth/admin-auth';
import { createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured, rethrowNextControlFlowError } from '@/lib/supabase/config';
import { getBookingById } from '@/lib/services/booking-store';
import { getBookingApprovalProgress } from '@/lib/services/approval-workflow-service';

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const booking = await getBookingById(id);
    if (!booking) {
      return NextResponse.json({ error: 'Booking not found.' }, { status: 404 });
    }

    let isAdminOrStaff = false;
    let isOwner = false;

    const adminSession = await getAdminSession();
    if (adminSession.isAuthenticated) {
      isAdminOrStaff = true;
    } else if (isSupabaseConfigured()) {
      const supabase = await createClient();
      const { data: authData } = supabase
        ? await supabase.auth.getUser()
        : { data: { user: null } };
      const user = authData?.user;
      if (
        user &&
        ((booking.userId && user.id === booking.userId) ||
          (user.email &&
            user.email.toLowerCase() === booking.requesterEmail.toLowerCase()))
      ) {
        isOwner = true;
      }
    }

    if (!isAdminOrStaff && !isOwner) {
      return NextResponse.json({ error: 'Forbidden.' }, { status: 403 });
    }

    const progress = await getBookingApprovalProgress(booking);
    const sanitizedProgress = isAdminOrStaff
      ? progress
      : {
          ...progress,
          steps: progress.steps.map((s) => ({
            ...s,
            reviewerId: null,
            reviewerEmail: s.reviewerEmail ? 'Authorized Reviewer' : null,
          })),
        };

    return NextResponse.json(
      { progress: sanitizedProgress },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    return NextResponse.json(
      { error: 'Failed to load approval progress.' },
      { status: 500 }
    );
  }
}
