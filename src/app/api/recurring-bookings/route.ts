import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured, rethrowNextControlFlowError } from '@/lib/supabase/config';
import { recurringBookingSchema } from '@/lib/validation/booking-schema';
import {
  createRecurringBookingApplication,
  getRecurringSeriesByReference,
} from '@/lib/services/recurring-booking-store';

export async function GET(request: NextRequest) {
  try {
    const ref = new URL(request.url).searchParams.get('ref')?.trim();
    if (!ref) {
      return NextResponse.json({ error: 'Series reference is required.' }, { status: 400 });
    }

    const series = await getRecurringSeriesByReference(ref);
    if (!series) {
      return NextResponse.json({ error: 'Recurring booking series not found.' }, { status: 404 });
    }

    return NextResponse.json({ series }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    return NextResponse.json({ error: 'Failed to load recurring booking series.' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const parsed = recurringBookingSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message || 'Invalid recurring booking details.',
          issues: parsed.error.issues,
        },
        { status: 422 }
      );
    }

    let userId: string | null = null;
    if (isSupabaseConfigured()) {
      try {
        const supabase = await createClient();
        const { data: authData } = supabase
          ? await supabase.auth.getUser()
          : { data: { user: null } };
        userId = authData?.user?.id || null;
      } catch {
        // Unauthenticated public requester is supported
      }
    }

    const series = await createRecurringBookingApplication({
      ...parsed.data,
      userId,
    });

    return NextResponse.json({ success: true, series }, { status: 201 });
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    const message =
      err instanceof Error ? err.message : 'Failed to submit recurring booking schedule.';
    const isConflict =
      message.toLowerCase().includes('unavailable') ||
      message.toLowerCase().includes('overlap') ||
      message.toLowerCase().includes('conflict');
    return NextResponse.json({ error: message }, { status: isConflict ? 409 : 400 });
  }
}
