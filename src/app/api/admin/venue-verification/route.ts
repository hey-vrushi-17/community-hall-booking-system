import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getAdminSession } from '@/lib/auth/admin-auth';
import { rethrowNextControlFlowError } from '@/lib/supabase/config';
import {
  listVenueVerifications,
  saveVenueVerification,
} from '@/lib/services/venue-verification-store';

const verifySchema = z.object({
  hallId: z.string().trim().min(1),
  addressVerified: z.boolean(),
  ratesVerified: z.boolean(),
  amenitiesVerified: z.boolean(),
  accessibilityVerified: z.boolean(),
  photosVerified: z.boolean(),
  notes: z.string().trim().max(1000).optional(),
});

export async function GET() {
  try {
    const session = await getAdminSession();
    if (!session.isAuthenticated || !session.user) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 403 });
    }

    const verifications = await listVenueVerifications();
    return NextResponse.json({ verifications }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    return NextResponse.json({ error: 'Failed to load venue verifications.' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getAdminSession();
    if (!session.isAuthenticated || !session.user) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 403 });
    }

    const body = await request.json().catch(() => ({}));
    const parsed = verifySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid verification payload.' },
        { status: 422 }
      );
    }

    const verification = await saveVenueVerification({
      ...parsed.data,
      staffEmail: session.user.email,
    });

    return NextResponse.json({ success: true, verification });
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    const message = err instanceof Error ? err.message : 'Failed to save verification.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
