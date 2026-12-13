import { NextRequest, NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/auth/admin-auth';
import { maintenanceFormSchema } from '@/lib/validation/booking-schema';
import { triggerEmergencyClosure } from '@/lib/services/emergency-closure-service';
import { rethrowNextControlFlowError } from '@/lib/supabase/config';

export async function POST(request: NextRequest) {
  try {
    const session = await getAdminSession();
    if (!session.isAuthenticated || !session.user) {
      return NextResponse.json(
        { error: 'Unauthorized: Administrator or Staff permissions required.' },
        { status: 403 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const parsed = maintenanceFormSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message || 'Invalid emergency closure details.',
          issues: parsed.error.issues,
        },
        { status: 422 }
      );
    }

    const result = await triggerEmergencyClosure(parsed.data, {
      id: session.user.id,
      email: session.user.email,
    });

    if (!result.success) {
      return NextResponse.json(
        { error: result.error || 'Failed to activate emergency closure.' },
        { status: 400 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        maintenance: result.maintenance,
        affectedBookings: result.affectedBookings,
        notifiedCount: result.notifiedCount,
        failedEmailCount: result.failedEmailCount,
        message:
          result.affectedBookings.length > 0
            ? `Emergency closure activated. ${result.affectedBookings.length} affected booking(s) identified; ${result.notifiedCount} user(s) notified.`
            : 'Emergency closure activated. No existing bookings were affected.',
      },
      { status: 201 }
    );
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    return NextResponse.json(
      { error: 'Unexpected error while activating emergency closure.' },
      { status: 500 }
    );
  }
}
