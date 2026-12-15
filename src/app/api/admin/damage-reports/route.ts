import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getAdminSession } from '@/lib/auth/admin-auth';
import { getAllBookings, getBookingById } from '@/lib/services/booking-store';
import {
  createDamageReport,
  getAllDamageReports,
  getDamageReportAuditHistory,
} from '@/lib/services/damage-report-store';
import { sendDamageReportNotificationEmail } from '@/lib/services/email-service';
import { INSPECTION_POLICY } from '@/lib/config/site-config';

const createDamageReportSchema = z.object({
  bookingId: z.string().min(1, 'Please select a booking'),
  inspectionStage: z.enum(['PRE_EVENT', 'POST_EVENT']).optional().default('POST_EVENT'),
  inspectionDate: z.string().min(1, 'Inspection date is required'),
  status: z.enum(['NO_DAMAGE', 'UNDER_REVIEW', 'PENALTY_ASSESSED']),
  cleanlinessRating: z.enum(['GOOD', 'FAIR', 'NEEDS_CLEANING']).optional().default('GOOD'),
  equipmentCondition: z.enum(['INTACT', 'MINOR_WEAR', 'DAMAGED']).optional().default('INTACT'),
  inspectionChecklist: z
    .array(
      z.object({
        id: z.string().min(1),
        label: z.string().min(1).max(200),
        checked: z.boolean(),
      })
    )
    .max(20)
    .optional()
    .default([]),
  beforeConditionNotes: z.string().trim().max(2000).optional(),
  beforeEvidence: z
    .array(
      z.object({
        id: z.string().min(1),
        name: z.string().min(1).max(160),
        path: z.string().startsWith('inspections/'),
        size: z.number().positive().max(5 * 1024 * 1024),
        mimeType: z.enum(['application/pdf', 'image/jpeg', 'image/png', 'image/webp']),
      })
    )
    .max(5)
    .optional()
    .default([]),
  damageDescription: z
    .string()
    .trim()
    .min(3, 'Please provide an inspection or damage description')
    .max(2000),
  repairCost: z.coerce.number().min(0, 'Repair cost cannot be negative').default(0),
  penaltyAmount: z.coerce.number().min(0).optional(),
  evidence: z
    .array(
      z.object({
        id: z.string().min(1),
        name: z.string().min(1).max(160),
        path: z.string().startsWith('inspections/'),
        size: z.number().positive().max(5 * 1024 * 1024),
        mimeType: z.enum(['application/pdf', 'image/jpeg', 'image/png', 'image/webp']),
      })
    )
    .max(5)
    .optional()
    .default([]),
});

export async function GET() {
  const session = await getAdminSession();
  if (!session.isAuthenticated || !session.user) {
    return NextResponse.json(
      { error: 'Unauthorized: Administrator permissions required.' },
      { status: 403 }
    );
  }

  const [reports, allBookings, auditHistory] = await Promise.all([
    getAllDamageReports(),
    getAllBookings('APPROVED'),
    getDamageReportAuditHistory(),
  ]);

  const nowMs = Date.now();
  const endedBookings = allBookings.filter((b) => new Date(b.endTime).getTime() <= nowMs);

  return NextResponse.json(
    {
      reports,
      approvedBookings: allBookings,
      endedBookings,
      auditHistory,
      policy: INSPECTION_POLICY,
    },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}

export async function POST(request: NextRequest) {
  const session = await getAdminSession();
  if (!session.isAuthenticated || !session.user) {
    return NextResponse.json(
      { error: 'Unauthorized: Administrator permissions required.' },
      { status: 403 }
    );
  }

  const body = await request.json().catch(() => ({}));
  const parsed = createDamageReportSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message || 'Invalid damage report data.',
        issues: parsed.error.issues,
      },
      { status: 422 }
    );
  }

  const result = await createDamageReport({
    ...parsed.data,
    inspectorId: session.user.id,
    inspectorEmail: session.user.email,
  });

  if (!result.success || !result.report) {
    return NextResponse.json(
      { error: result.error || 'Failed to create damage report.' },
      { status: result.statusCode || 400 }
    );
  }

  if (result.report.status !== 'NO_DAMAGE' || result.report.repairCost > 0) {
    const booking = await getBookingById(result.report.bookingId);
    if (booking) {
      await sendDamageReportNotificationEmail({ booking, report: result.report });
    }
  }

  return NextResponse.json(
    {
      success: true,
      report: result.report,
      message: `Inspection report created for ${result.report.bookingReference}.`,
    },
    { status: 201 }
  );
}
