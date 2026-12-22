import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured, rethrowNextControlFlowError } from '@/lib/supabase/config';
import { getAdminSession } from '@/lib/auth/admin-auth';
import { getHallById } from '@/lib/services/hall-service';
import { getSystemSettings } from '@/lib/services/settings-store';
import { sendWaitlistSlotOpenEmail } from '@/lib/services/email-service';
import { zonedLocalToUtcDate } from '@/lib/utils/timezone';
import {
  cancelWaitlistEntry,
  getAllWaitlistEntries,
  getWaitlistForUser,
  joinWaitlist,
  notifyNextWaitlistForOpenedSlot,
} from '@/lib/services/waitlist-store';

const joinWaitlistSchema = z.object({
  hallId: z.string().min(1),
  bookingDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/),
  endTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/),
  expectedAttendees: z.coerce.number().int().positive('Attendance must be greater than 0').optional(),
  requesterName: z.string().trim().min(2, 'Full name is required'),
  requesterEmail: z.string().trim().email('Valid email address is required').optional(),
  requesterPhone: z.string().trim().optional().default(''),
});

export async function GET(request: NextRequest) {
  try {
    const userOnly = new URL(request.url).searchParams.get('userOnly') === 'true';

    if (userOnly) {
      if (!isSupabaseConfigured()) {
        return NextResponse.json({ entries: [] });
      }
      const supabase = await createClient();
      const { data: authData } = supabase
        ? await supabase.auth.getUser()
        : { data: { user: null } };
      if (!authData?.user) {
        return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
      }
      const entries = await getWaitlistForUser(authData.user.id, authData.user.email);
      return NextResponse.json({ entries }, { headers: { 'Cache-Control': 'no-store' } });
    }

    const adminSession = await getAdminSession();
    if (!adminSession.isAuthenticated) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 403 });
    }

    const entries = await getAllWaitlistEntries();
    return NextResponse.json({ entries }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    return NextResponse.json({ error: 'Failed to load waitlist.' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const parsed = joinWaitlistSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid waitlist details.' },
        { status: 422 }
      );
    }

    let userId: string | null = null;
    let verifiedEmail: string | null = parsed.data.requesterEmail || null;
    if (isSupabaseConfigured()) {
      const supabase = await createClient();
      const { data: authData } = supabase
        ? await supabase.auth.getUser()
        : { data: { user: null } };
      if (!authData?.user?.id) {
        return NextResponse.json(
          { error: 'Please sign in or register before joining the waitlist.' },
          { status: 401 }
        );
      }
      userId = authData.user.id;
      verifiedEmail = authData.user.email || verifiedEmail;
    }

    if (!verifiedEmail) {
      return NextResponse.json({ error: 'Valid email address is required.' }, { status: 422 });
    }

    const hall = await getHallById(parsed.data.hallId);
    if (
      hall &&
      typeof parsed.data.expectedAttendees === 'number' &&
      parsed.data.expectedAttendees > hall.capacity
    ) {
      return NextResponse.json(
        { error: `Expected attendance cannot exceed ${hall.name} capacity (${hall.capacity}).` },
        { status: 422 }
      );
    }

    const result = await joinWaitlist({
      hallId: parsed.data.hallId,
      bookingDate: parsed.data.bookingDate,
      startTime: parsed.data.startTime,
      endTime: parsed.data.endTime,
      expectedAttendees: parsed.data.expectedAttendees ?? null,
      requesterName: parsed.data.requesterName,
      requesterEmail: verifiedEmail,
      requesterPhone: parsed.data.requesterPhone,
      userId,
    });

    const settings = await getSystemSettings().catch(() => null);
    const windowHours = settings?.waitlistClaimWindowHours || 4;

    return NextResponse.json(
      {
        success: true,
        entry: result.entry,
        position: result.position,
        alreadyWaiting: result.alreadyWaiting,
        responseWindowHours: windowHours,
        message: result.alreadyWaiting
          ? `You are already #${result.position} on the waitlist for this slot.`
          : `Added to waitlist (#${result.position}). We will email you with a ${windowHours}-hour response window if this slot opens.`,
      },
      { status: 201 }
    );
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    console.error('Waitlist join error:', err);
    return NextResponse.json({ error: 'Failed to join waitlist.' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const id = new URL(request.url).searchParams.get('id')?.trim();
    if (!id) {
      return NextResponse.json({ error: 'Waitlist entry id is required.' }, { status: 400 });
    }

    if (!isSupabaseConfigured()) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    }

    const supabase = await createClient();
    const { data: authData } = supabase
      ? await supabase.auth.getUser()
      : { data: { user: null } };
    if (!authData?.user) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    }

    const result = await cancelWaitlistEntry({
      id,
      userId: authData.user.id,
      userEmail: authData.user.email,
    });

    if (!result) {
      return NextResponse.json({ error: 'Waitlist entry not found.' }, { status: 404 });
    }

    if (result.wasNotified) {
      try {
        const startIso = zonedLocalToUtcDate(
          result.cancelled.bookingDate,
          result.cancelled.startTime
        ).toISOString();
        const endIso = zonedLocalToUtcDate(
          result.cancelled.bookingDate,
          result.cancelled.endTime
        ).toISOString();
        const nextEntry = await notifyNextWaitlistForOpenedSlot({
          hallId: result.cancelled.hallId,
          startTimeIso: startIso,
          endTimeIso: endIso,
        });
        if (nextEntry) {
          const hall = await getHallById(nextEntry.hallId);
          await sendWaitlistSlotOpenEmail({ entry: nextEntry, hallSlug: hall?.slug });
        }
      } catch (err) {
        console.error('Failed to advance waitlist after cancellation:', err);
      }
    }

    return NextResponse.json({ success: true, entry: result.cancelled });
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    if (err instanceof Error && err.message === 'FORBIDDEN') {
      return NextResponse.json({ error: 'You do not have permission to cancel this entry.' }, { status: 403 });
    }
    return NextResponse.json({ error: 'Failed to cancel waitlist entry.' }, { status: 500 });
  }
}
