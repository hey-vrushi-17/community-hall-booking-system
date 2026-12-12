import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured, rethrowNextControlFlowError } from '@/lib/supabase/config';
import { getDamageReportsForUser } from '@/lib/services/damage-report-store';

export async function GET() {
  try {
    if (!isSupabaseConfigured()) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    }
    const supabase = await createClient();
    if (!supabase) {
      return NextResponse.json({ error: 'Auth client unavailable.' }, { status: 503 });
    }
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { error: 'Please sign in to view inspection reports for your bookings.' },
        { status: 401 }
      );
    }

    const reports = await getDamageReportsForUser(user.id, user.email);
    return NextResponse.json({ reports }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    console.error('User damage reports error:', err);
    return NextResponse.json({ error: 'Failed to load inspection reports.' }, { status: 500 });
  }
}
