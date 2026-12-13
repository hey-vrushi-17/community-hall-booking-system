import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured, rethrowNextControlFlowError } from '@/lib/supabase/config';
import { submitClosureRebookingRequest } from '@/lib/services/emergency-closure-service';

const rescheduleSchema = z
  .object({
    requesterEmail: z.string().trim().email('Please enter the booking requester email'),
    targetHallId: z.string().min(1, 'Please select a venue'),
    requestedDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format'),
    requestedStartTime: z
      .string()
      .regex(/^([01]\d|2[0-3]):([0-5]\d)$/, 'Start time must be HH:MM format'),
    requestedEndTime: z
      .string()
      .regex(/^([01]\d|2[0-3]):([0-5]\d)$/, 'End time must be HH:MM format'),
    notes: z.string().trim().max(500).optional(),
  })
  .refine((data) => data.requestedEndTime > data.requestedStartTime, {
    message: 'End time must be after start time',
    path: ['requestedEndTime'],
  });

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json().catch(() => ({}));
    const parsed = rescheduleSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid rebooking details.' },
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
        // Public requester with matching email is supported
      }
    }

    const result = await submitClosureRebookingRequest({
      bookingId: id,
      requesterEmail: parsed.data.requesterEmail,
      targetHallId: parsed.data.targetHallId,
      requestedDate: parsed.data.requestedDate,
      requestedStartTime: parsed.data.requestedStartTime,
      requestedEndTime: parsed.data.requestedEndTime,
      notes: parsed.data.notes,
      userId,
    });

    if (!result.success || !result.newBooking) {
      return NextResponse.json(
        { error: result.error || 'Unable to submit rebooking request.' },
        { status: result.statusCode || 400 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        newBooking: result.newBooking,
        message: `Rebooking request ${result.newBooking.referenceNumber} submitted for staff review.`,
      },
      { status: 201 }
    );
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    return NextResponse.json(
      { error: 'Unexpected error while submitting rebooking request.' },
      { status: 500 }
    );
  }
}
