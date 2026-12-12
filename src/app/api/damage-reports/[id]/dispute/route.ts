import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured, rethrowNextControlFlowError } from '@/lib/supabase/config';
import { disputeDamageReport } from '@/lib/services/damage-report-store';

const disputeSchema = z.object({
  disputeReason: z
    .string()
    .trim()
    .min(10, 'Please explain your dispute in at least 10 characters.')
    .max(1500),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    if (!isSupabaseConfigured()) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    }

    const supabase = await createClient();
    const { data: authData } = supabase ? await supabase.auth.getUser() : { data: { user: null } };
    const user = authData?.user;
    if (!user || !user.email) {
      return NextResponse.json(
        { error: 'Please sign in to dispute an inspection assessment.' },
        { status: 401 }
      );
    }

    const { id } = await context.params;
    const body = await request.json().catch(() => ({}));
    const parsed = disputeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid dispute reason.' },
        { status: 422 }
      );
    }

    const result = await disputeDamageReport({
      reportId: id,
      disputeReason: parsed.data.disputeReason,
      userId: user.id,
      userEmail: user.email,
    });

    if (!result.success || !result.report) {
      return NextResponse.json(
        { error: result.error || 'Unable to submit dispute.' },
        { status: result.statusCode || 400 }
      );
    }

    return NextResponse.json({
      success: true,
      report: result.report,
      message: 'Your dispute has been recorded and the report status is set to Under Review.',
    });
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    console.error('Damage report dispute error:', err);
    return NextResponse.json({ error: 'Failed to submit dispute.' }, { status: 500 });
  }
}
