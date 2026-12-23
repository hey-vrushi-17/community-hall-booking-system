import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAdminOnly } from '@/lib/auth/admin-auth';
import { rethrowNextControlFlowError } from '@/lib/supabase/config';
import {
  createPlanningTemplate,
  deletePlanningTemplate,
  listPlanningTemplates,
} from '@/lib/services/event-planning-store';

const createSchema = z.object({
  eventType: z.string().trim().min(2).max(80).default('DEFAULT'),
  title: z.string().trim().min(2).max(160),
  category: z.enum([
    'SEATING',
    'CATERING',
    'DECORATION',
    'EQUIPMENT',
    'FACILITY_PREP',
    'OTHER',
  ]),
  daysBeforeEvent: z.coerce.number().int().min(0).max(90).default(3),
  isStaffPrep: z.boolean().optional().default(false),
});

export async function GET() {
  try {
    const session = await requireAdminOnly();
    if (!session.isAuthenticated || !session.user) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 403 });
    }
    const templates = await listPlanningTemplates();
    return NextResponse.json({ templates }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    return NextResponse.json({ error: 'Failed to load planning templates.' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await requireAdminOnly();
    if (!session.isAuthenticated || !session.user) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 403 });
    }
    const body = await request.json().catch(() => ({}));
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid template data.' },
        { status: 422 }
      );
    }

    const template = await createPlanningTemplate(parsed.data, session.user.email);
    const templates = await listPlanningTemplates();
    return NextResponse.json({ success: true, template, templates }, { status: 201 });
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    return NextResponse.json({ error: 'Failed to create planning template.' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const session = await requireAdminOnly();
    if (!session.isAuthenticated || !session.user) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 403 });
    }
    const body = await request.json().catch(() => ({}));
    const id = typeof body.id === 'string' ? body.id.trim() : '';
    if (!id) {
      return NextResponse.json({ error: 'Template id is required.' }, { status: 422 });
    }
    await deletePlanningTemplate(id, session.user.email);
    const templates = await listPlanningTemplates();
    return NextResponse.json({ success: true, templates });
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    return NextResponse.json({ error: 'Failed to delete planning template.' }, { status: 500 });
  }
}
