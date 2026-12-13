import { NextRequest, NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/auth/admin-auth';
import { getHallById } from '@/lib/services/hall-service';
import { rethrowNextControlFlowError } from '@/lib/supabase/config';
import {
  getVenueAccessForHall,
  upsertVenueAccessForHall,
  VenueAccessInputSchema,
} from '@/lib/services/venue-access-service';

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getAdminSession();
    if (!session.isAuthenticated || !session.user) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 403 });
    }

    const { id } = await context.params;
    const hall = await getHallById(id);
    if (!hall) {
      return NextResponse.json({ error: 'Hall not found.' }, { status: 404 });
    }

    const access = await getVenueAccessForHall(hall);
    return NextResponse.json({ access }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    console.error('Admin get hall access error:', err);
    return NextResponse.json(
      { error: 'Failed to retrieve hall access instructions.' },
      { status: 500 }
    );
  }
}

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getAdminSession();
    if (!session.isAuthenticated || !session.user) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 403 });
    }

    const { id } = await context.params;
    const hall = await getHallById(id);
    if (!hall) {
      return NextResponse.json({ error: 'Facility not found.' }, { status: 404 });
    }

    const body = await request.json();
    const parsed = VenueAccessInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message || 'Invalid venue access instructions payload.',
          issues: parsed.error.issues,
        },
        { status: 422 }
      );
    }

    const access = await upsertVenueAccessForHall(hall, parsed.data, {
      id: session.user.id,
      email: session.user.email,
    });

    return NextResponse.json({
      success: true,
      access,
      message: `Venue access instructions updated for ${hall.name}.`,
    });
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    console.error('Admin update hall access error:', err);
    return NextResponse.json(
      { error: 'Failed to update venue access instructions.' },
      { status: 500 }
    );
  }
}
