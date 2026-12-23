import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAdminOnly } from '@/lib/auth/admin-auth';
import { rethrowNextControlFlowError } from '@/lib/supabase/config';
import {
  listApprovalWorkflowStages,
  saveApprovalWorkflowStages,
} from '@/lib/services/approval-workflow-service';

const stageSchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(300).optional(),
  allowedRoles: z.array(z.enum(['ADMIN', 'STAFF'])).min(1),
  reviewerEmails: z.array(z.string().trim().email()).optional().default([]),
});

const updateSchema = z.object({
  stages: z.array(stageSchema).min(1, 'At least one approval stage is required.').max(10),
});

export async function GET() {
  try {
    const session = await requireAdminOnly();
    if (!session.isAuthenticated || !session.user) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 403 });
    }
    const stages = await listApprovalWorkflowStages();
    return NextResponse.json({ stages }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    return NextResponse.json(
      { error: 'Failed to load approval workflow stages.' },
      { status: 500 }
    );
  }
}

export async function PUT(request: NextRequest) {
  try {
    const session = await requireAdminOnly();
    if (!session.isAuthenticated || !session.user) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 403 });
    }

    const body = await request.json().catch(() => ({}));
    const parsed = updateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid workflow stages.' },
        { status: 422 }
      );
    }

    const stages = await saveApprovalWorkflowStages(
      parsed.data.stages,
      session.user.email
    );
    return NextResponse.json({ success: true, stages });
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    return NextResponse.json(
      { error: 'Failed to save approval workflow stages.' },
      { status: 500 }
    );
  }
}
