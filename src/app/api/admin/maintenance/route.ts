import { NextRequest, NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/auth/admin-auth';
import {
  getAllMaintenance,
  createMaintenanceWindow,
  bookingStore,
} from '@/lib/services/booking-store';
import { maintenanceFormSchema } from '@/lib/validation/booking-schema';
import { sendMaintenanceImpactEmail } from '@/lib/services/email-service';
import { notifyAdminsMaintenanceConflict } from '@/lib/services/in-app-notification-service';

export async function GET() {
  const session = await getAdminSession();
  if (!session.isAuthenticated || !session.user) {
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 403 });
  }

  const maintenance = await getAllMaintenance();
  return NextResponse.json({ maintenance });
}

export async function POST(request: NextRequest) {
  try {
    const session = await getAdminSession();
    if (!session.isAuthenticated || !session.user) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 403 });
    }

    const body = await request.json();
    const parsed = maintenanceFormSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message || 'Invalid maintenance schedule details.',
          issues: parsed.error.issues,
        },
        { status: 422 }
      );
    }

    const allowOverlapWithApproved = Boolean(body?.allowOverlapWithApproved);
    const result = await createMaintenanceWindow(
      {
        ...parsed.data,
        allowOverlapWithApproved,
      },
      {
        id: session.user.id,
        email: session.user.email,
      }
    );

    if (!result.success) {
      return NextResponse.json(
        {
          error: result.error || 'Failed to schedule maintenance.',
          conflicts: result.conflicts,
        },
        { status: 409 }
      );
    }

    const affectedBookings = result.conflicts || result.affectedBookings || [];
    let notifiedCount = 0;
    let failedEmailCount = 0;

    if (result.maintenance && affectedBookings.length > 0) {
      await notifyAdminsMaintenanceConflict(result.maintenance, affectedBookings).catch(
        () => undefined
      );
      for (const booking of affectedBookings) {
        const emailResult = await sendMaintenanceImpactEmail({
          booking,
          maintenance: result.maintenance,
        });
        if (emailResult.sent) {
          notifiedCount += 1;
        } else {
          failedEmailCount += 1;
        }
      }

      await bookingStore.recordAuditEvent({
        actorId: session.user.id,
        actorEmail: session.user.email,
        action: 'MAINTENANCE_AFFECTED_USERS_NOTIFIED',
        entityType: 'MaintenanceWindow',
        entityId: result.maintenance.id,
        summary: `Maintenance "${result.maintenance.title}" overlapped ${affectedBookings.length} approved booking(s): ${notifiedCount} notified, ${failedEmailCount} failed`,
        metadata: {
          affectedReferences: affectedBookings.map((b) => b.referenceNumber),
          notifiedCount,
          failedEmailCount,
        },
      });
    }

    return NextResponse.json(
      {
        success: true,
        maintenance: result.maintenance,
        affectedBookings,
        notifiedCount,
        failedEmailCount,
        message:
          affectedBookings.length > 0
            ? `Maintenance scheduled. ${notifiedCount} affected booking holder(s) notified${
                failedEmailCount > 0 ? ` (${failedEmailCount} email delivery failed)` : ''
              }.`
            : 'Maintenance window scheduled successfully. Public calendar updated.',
      },
      { status: 201 }
    );
  } catch (err) {
    console.error('Schedule maintenance error:', err);
    return NextResponse.json({ error: 'Failed to schedule maintenance.' }, { status: 500 });
  }
}
