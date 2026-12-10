import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured, rethrowNextControlFlowError } from '@/lib/supabase/config';
import {
  addUserFavoriteHall,
  getUserFavoriteHallIds,
  getUserFavoriteHalls,
  removeUserFavoriteHall,
} from '@/lib/services/favorites-store';

async function getAuthenticatedUserId(): Promise<string | null> {
  if (!isSupabaseConfigured()) return null;
  const supabase = await createClient();
  if (!supabase) return null;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user?.id || null;
}

export async function GET(request: NextRequest) {
  try {
    const userId = await getAuthenticatedUserId();
    if (!userId) {
      return NextResponse.json(
        { error: 'Authentication required to view saved halls.' },
        { status: 401 }
      );
    }

    const idsOnly = new URL(request.url).searchParams.get('idsOnly') === 'true';
    if (idsOnly) {
      const favoriteIds = await getUserFavoriteHallIds(userId);
      return NextResponse.json({ favoriteIds }, { headers: { 'Cache-Control': 'no-store' } });
    }

    const halls = await getUserFavoriteHalls(userId);
    return NextResponse.json(
      {
        favoriteIds: halls.map((h) => h.id),
        halls,
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    console.error('Fetch favorites error:', err);
    return NextResponse.json({ error: 'Failed to load saved halls.' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const userId = await getAuthenticatedUserId();
    if (!userId) {
      return NextResponse.json(
        { error: 'Please sign in to save halls to your favorites.' },
        { status: 401 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const hallId = typeof body.hallId === 'string' ? body.hallId.trim() : '';
    if (!hallId) {
      return NextResponse.json({ error: 'hallId is required.' }, { status: 422 });
    }

    const result = await addUserFavoriteHall(userId, hallId);
    if (result.notFound) {
      return NextResponse.json({ error: 'Hall not found.' }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      added: result.added,
      favoriteIds: result.favoriteIds,
      message: result.added ? 'Hall saved to your favorites.' : 'Hall is already in your favorites.',
    });
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    console.error('Save favorite error:', err);
    return NextResponse.json({ error: 'Failed to save favorite hall.' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const userId = await getAuthenticatedUserId();
    if (!userId) {
      return NextResponse.json(
        { error: 'Please sign in to manage your saved halls.' },
        { status: 401 }
      );
    }

    const hallId = new URL(request.url).searchParams.get('hallId')?.trim() || '';
    if (!hallId) {
      return NextResponse.json({ error: 'hallId query parameter is required.' }, { status: 422 });
    }

    const result = await removeUserFavoriteHall(userId, hallId);
    return NextResponse.json({
      success: true,
      favoriteIds: result.favoriteIds,
      message: 'Removed hall from your saved favorites.',
    });
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    console.error('Remove favorite error:', err);
    return NextResponse.json({ error: 'Failed to remove saved hall.' }, { status: 500 });
  }
}
