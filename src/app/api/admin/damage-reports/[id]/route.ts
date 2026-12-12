import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getAdminSession } from '@/lib/auth/admin-auth';
import { updateDamageReport } from '@/lib/services/damage-report-store';

const updateSchema = z.object({
  status: z.enum(['NO_DAMAGE', 'UNDER_REVIEW', 'PENALTY_ASSESSED']),
  damageDescription: z
    .string()
    .trim()
    .min(3, 'Please provide an inspection or damage description')
    .max(2000),
  repairCost: z.coerce.number().min(0, 'Repair cost cannot be negative'),
  inspectionDate: z.string().optional(),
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
    .optional(),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getAdminSession();
  if (!session.isAuthenticated || !session.user) {
    return NextResponse.json(
      { error: 'Unauthorized: Administrator permissions required.' },
      { status: 403 }
    );
  }

  const { id } = await context.params;
  const body = await request.json().catch(() => ({}));
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message || 'Invalid update data.',
        issues: parsed.error.issues,
      },
      { status: 422 }
    );
  }

  const result = await updateDamageReport({
    id,
    ...parsed.data,
    actorId: session.user.id,
    actorEmail: session.user.email,
  });

  if (!result.success || !result.report) {
    return NextResponse.json(
      { error: result.error || 'Failed to update damage report.' },
      { status: result.statusCode || 400 }
    );
  }

  return NextResponse.json({
    success: true,
    report: result.report,
    message: `Inspection report updated (${result.report.status}).`,
  });
}
