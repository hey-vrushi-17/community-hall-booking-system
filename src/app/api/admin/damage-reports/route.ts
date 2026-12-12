import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getAdminSession } from '@/lib/auth/admin-auth';
import { getAllBookings } from '@/lib/services/booking-store';
import {
  createDamageReport,
  getAllDamageReports,
  getDamageReportAuditHistory,
} from '@/lib/services/damage-report-store';

const createDamageReportSchema = z.object({
  bookingId: z.string().min(1, 'Please select a completed booking'),
  inspectionDate: z.string().min(1, 'Inspection date is required'),
  status: z.enum(['NO_DAMAGE', 'UNDER_REVIEW', 'PENALTY_ASSESSED']),
  damageDescription: z
    .string()
    .trim()
    .min(3, 'Please provide an inspection or damage description')
    .max(2000),
  repairCost: z.coerce.number().min(0, 'Repair cost cannot be negative').default(0),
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
      endedBookings,
      auditHistory,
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

  return NextResponse.json(
    {
      success: true,
      report: result.report,
      message: `Inspection report created for ${result.report.bookingReference}.`,
    },
    { status: 201 }
  );
}
