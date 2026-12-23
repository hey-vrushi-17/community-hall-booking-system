import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAdminOnly } from '@/lib/auth/admin-auth';
import { rethrowNextControlFlowError } from '@/lib/supabase/config';
import {
  listEventDocumentRequirements,
  saveEventDocumentRequirements,
} from '@/lib/services/document-verification-service';

const requirementSchema = z.object({
  id: z.string().optional(),
  eventType: z.string().trim().min(2),
  documentName: z.string().trim().min(2).max(120),
  description: z.string().trim().max(300).optional(),
  isRequired: z.boolean(),
});

const updateSchema = z.object({
  requirements: z.array(requirementSchema).max(50),
});

export async function GET() {
  try {
    const session = await requireAdminOnly();
    if (!session.isAuthenticated || !session.user) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 403 });
    }
    const requirements = await listEventDocumentRequirements();
    return NextResponse.json({ requirements }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    return NextResponse.json(
      { error: 'Failed to load document requirements.' },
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
        { error: parsed.error.issues[0]?.message || 'Invalid document requirements.' },
        { status: 422 }
      );
    }

    const requirements = await saveEventDocumentRequirements(
      parsed.data.requirements,
      session.user.email
    );
    return NextResponse.json({ success: true, requirements });
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    return NextResponse.json(
      { error: 'Failed to save document requirements.' },
      { status: 500 }
    );
  }
}
