import { NextRequest, NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/auth/admin-auth';
import { rethrowNextControlFlowError } from '@/lib/supabase/config';
import {
  executeRetentionAction,
  listRetentionCandidates,
  RetentionActionSchema,
  RetentionPolicyInputSchema,
  updateDataRetentionPolicy,
} from '@/lib/services/data-retention-service';

export async function GET() {
  try {
    const session = await getAdminSession();
    if (!session.isAuthenticated || !session.user) {
      return NextResponse.json(
        { error: 'Unauthorized: Staff or Administrator permissions required.' },
        { status: 403 }
      );
    }

    const result = await listRetentionCandidates();
    return NextResponse.json(result, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    console.error('Retention GET error:', err);
    return NextResponse.json(
      { error: 'Failed to load data retention controls.' },
      { status: 500 }
    );
  }
}

export async function PUT(request: NextRequest) {
  try {
    const session = await getAdminSession();
    if (!session.isAuthenticated || !session.user) {
      return NextResponse.json(
        { error: 'Unauthorized: Staff or Administrator permissions required.' },
        { status: 403 }
      );
    }

    const body = await request.json();
    const parsed = RetentionPolicyInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid retention policy settings.' },
        { status: 422 }
      );
    }

    const policy = await updateDataRetentionPolicy(parsed.data, {
      id: session.user.id,
      email: session.user.email,
    });

    const refreshed = await listRetentionCandidates();
    return NextResponse.json({
      success: true,
      policy,
      candidates: refreshed.candidates,
      summary: refreshed.summary,
      message: 'Data retention policy updated.',
    });
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    console.error('Retention policy PUT error:', err);
    return NextResponse.json(
      { error: 'Failed to update retention policy.' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getAdminSession();
    if (!session.isAuthenticated || !session.user) {
      return NextResponse.json(
        { error: 'Unauthorized: Staff or Administrator permissions required.' },
        { status: 403 }
      );
    }

    const body = await request.json();
    const parsed = RetentionActionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid retention action payload.' },
        { status: 422 }
      );
    }

    const result = await executeRetentionAction(parsed.data, {
      id: session.user.id,
      email: session.user.email,
    });

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 404 });
    }

    const refreshed = await listRetentionCandidates();
    return NextResponse.json({
      success: true,
      candidate: result.candidate,
      candidates: refreshed.candidates,
      summary: refreshed.summary,
    });
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    console.error('Retention action POST error:', err);
    return NextResponse.json(
      { error: 'Failed to execute retention action.' },
      { status: 500 }
    );
  }
}
