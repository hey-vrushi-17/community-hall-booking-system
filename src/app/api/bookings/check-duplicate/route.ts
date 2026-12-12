import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured, rethrowNextControlFlowError } from '@/lib/supabase/config';
import { findDuplicateUserBookings } from '@/lib/services/booking-store';

export async function GET(request: NextRequest) {
  try {
    const searchParams = new URL(request.url).searchParams;
    const hallId = searchParams.get('hallId')?.trim() || '';
    const date = searchParams.get('date')?.trim() || '';
    const email = searchParams.get('email')?.trim() || '';

    if (!hallId || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return NextResponse.json({ duplicates: [] });
    }

    let userId: string | null = null;
    let userEmail = email;

    if (isSupabaseConfigured()) {
      try {
        const supabase = await createClient();
        if (supabase) {
          const { data } = await supabase.auth.getUser();
          if (data?.user) {
            userId = data.user.id;
            if (!userEmail && data.user.email) {
              userEmail = data.user.email;
            }
          }
        }
      } catch {
        // Optional auth
      }
    }

    if (!userId && !userEmail) {
      return NextResponse.json({ duplicates: [] });
    }

    const matches = await findDuplicateUserBookings({
      hallId,
      bookingDate: date,
      requesterEmail: userEmail,
      userId,
    });

    return NextResponse.json(
      {
        duplicates: matches.map((b) => ({
          id: b.id,
          referenceNumber: b.referenceNumber,
          hallName: b.hallName || 'Community Hall',
          eventName: b.eventName,
          status: b.status,
          startTime: b.startTime,
          endTime: b.endTime,
        })),
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    return NextResponse.json({ duplicates: [] });
  }
}
