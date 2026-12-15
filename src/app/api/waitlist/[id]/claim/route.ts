import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured, rethrowNextControlFlowError } from '@/lib/supabase/config';
import { claimWaitlistSlot } from '@/lib/services/waitlist-store';

const claimSchema = z.object({
  requesterEmail: z.string().trim().email().optional(),
  eventName: z.string().trim().min(3).max(150).optional(),
  eventType: z
    .enum([
      'Community Meeting',
      'Cultural & Heritage Celebration',
      'Private Gathering / Banquet',
      'Civic / Non-profit Workshop',
      'Performance / Rehearsal',
      'Educational Seminar',
      'Other Civic Event',
    ])
    .optional(),
  expectedAttendees: z.coerce.number().int().positive().optional(),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json().catch(() => ({}));
    const parsed = claimSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid claim payload.' },
        { status: 422 }
      );
    }

    let userId: string | null = null;
    let userEmail: string | null = parsed.data.requesterEmail || null;
    if (isSupabaseConfigured()) {
      const supabase = await createClient();
      const { data: authData } = supabase
        ? await supabase.auth.getUser()
        : { data: { user: null } };
      if (authData?.user) {
        userId = authData.user.id;
        userEmail = authData.user.email || userEmail;
      }
    }

    if (!userId && !userEmail) {
      return NextResponse.json(
        { error: 'Authentication or matching requesterEmail is required to claim a waitlist slot.' },
        { status: 401 }
      );
    }

    const result = await claimWaitlistSlot({
      waitlistId: id,
      userId,
      requesterEmail: userEmail,
      eventName: parsed.data.eventName,
      eventType: parsed.data.eventType,
      expectedAttendees: parsed.data.expectedAttendees,
    });

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    return NextResponse.json(
      {
        success: true,
        entry: result.entry,
        bookingId: result.bookingId,
        referenceNumber: result.referenceNumber,
        message: `Waitlist slot claimed and booking request ${result.referenceNumber} submitted.`,
      },
      { status: 201 }
    );
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    console.error('Claim waitlist slot error:', err);
    return NextResponse.json(
      { error: 'Failed to claim waitlist slot.' },
      { status: 500 }
    );
  }
}
