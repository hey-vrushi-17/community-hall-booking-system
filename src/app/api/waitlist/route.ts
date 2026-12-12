import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured, rethrowNextControlFlowError } from '@/lib/supabase/config';
import { getAdminSession } from '@/lib/auth/admin-auth';
import {
  getAllWaitlistEntries,
  getWaitlistForUser,
  joinWaitlist,
} from '@/lib/services/waitlist-store';

const joinWaitlistSchema = z.object({
  hallId: z.string().min(1),
  bookingDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/),
  endTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/),
  requesterName: z.string().trim().min(2, 'Full name is required'),
  requesterEmail: z.string().trim().email('Valid email address is required'),
  requesterPhone: z.string().trim().min(7, 'Valid phone number is required'),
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
    if (isSupabaseConfigured()) {
      const supabase = await createClient();
      const { data: authData } = supabase
        ? await supabase.auth.getUser()
        : { data: { user: null } };
      userId = authData?.user?.id || null;
    }

    const result = await joinWaitlist({
      ...parsed.data,
      userId,
    });

    return NextResponse.json(
      {
        success: true,
        entry: result.entry,
        position: result.position,
        alreadyWaiting: result.alreadyWaiting,
        message: result.alreadyWaiting
          ? `You are already #${result.position} on the waitlist for this slot.`
          : `Added to waitlist (#${result.position}). We will email you with a 4-hour claim window if this slot opens.`,
      },
      { status: 201 }
    );
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    console.error('Waitlist join error:', err);
    return NextResponse.json({ error: 'Failed to join waitlist.' }, { status: 500 });
  }
}
