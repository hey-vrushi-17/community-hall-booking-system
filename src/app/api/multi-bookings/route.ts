import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured, rethrowNextControlFlowError } from '@/lib/supabase/config';
import {
  createMultiBookingApplication,
  getMultiBookingGroupByReference,
} from '@/lib/services/multi-booking-store';

const slotSchema = z.object({
  hallId: z.string().min(1),
  bookingDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/),
  endTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/),
});

const createMultiBookingSchema = z.object({
  requesterName: z.string().trim().min(2),
  requesterEmail: z.string().trim().email(),
  requesterPhone: z.string().trim().min(7),
  requesterOrg: z.string().trim().optional(),
  eventName: z.string().trim().min(2),
  eventType: z.string().trim().min(1),
  expectedAttendees: z.coerce.number().int().min(1),
  specialRequests: z.string().trim().optional(),
  agreeToTerms: z.literal(true),
  marketingOptIn: z.boolean().optional(),
  slots: z.array(slotSchema).min(2, 'Add at least 2 hall/date slots').max(15),
});

export async function GET(request: NextRequest) {
  try {
    const ref = new URL(request.url).searchParams.get('ref')?.trim();
    if (!ref) {
      return NextResponse.json({ error: 'Group reference is required.' }, { status: 400 });
    }

    const group = await getMultiBookingGroupByReference(ref);
    if (!group) {
      return NextResponse.json({ error: 'Multi-hall application not found.' }, { status: 404 });
    }

    return NextResponse.json({ group }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    return NextResponse.json({ error: 'Failed to load multi-hall application.' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const parsed = createMultiBookingSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid multi-hall booking details.' },
        { status: 422 }
      );
    }

    let userId: string | null = null;
    if (isSupabaseConfigured()) {
      const supabase = await createClient();
      const { data: authData } = supabase
        ? await supabase.auth.getUser()
        : { data: { user: null } };
      userId = authData?.user?.id || null;
    }

    const group = await createMultiBookingApplication({
      ...parsed.data,
      userId,
    });

    return NextResponse.json({ success: true, group }, { status: 201 });
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    const message = err instanceof Error ? err.message : 'Failed to submit multi-hall application.';
    const isConflict = message.toLowerCase().includes('unavailable') || message.toLowerCase().includes('overlaps');
    return NextResponse.json({ error: message }, { status: isConflict ? 409 : 400 });
  }
}
