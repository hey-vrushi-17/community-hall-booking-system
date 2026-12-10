import { Hall } from '@/types';
import { createAdminClient } from '@/lib/supabase/server';
import { getAllHalls, getHallById } from '@/lib/services/hall-service';

function isMissingTableError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === '42P01' ||
    error.code === 'PGRST205' ||
    Boolean(error.message?.includes('user_favorite_halls'))
  );
}

async function getMetadataFavorites(userId: string): Promise<string[]> {
  const adminClient = createAdminClient();
  if (!adminClient) return [];
  const { data, error } = await adminClient.auth.admin.getUserById(userId);
  if (error || !data.user) return [];
  const raw = data.user.user_metadata?.favorite_hall_ids;
  if (!Array.isArray(raw)) return [];
  return Array.from(new Set(raw.filter((id): id is string => typeof id === 'string')));
}

async function setMetadataFavorites(userId: string, favoriteIds: string[]): Promise<string[]> {
  const adminClient = createAdminClient();
  if (!adminClient) return favoriteIds;
  const { data: userRes } = await adminClient.auth.admin.getUserById(userId);
  const existingMeta = userRes?.user?.user_metadata || {};
  const deduped = Array.from(new Set(favoriteIds));
  await adminClient.auth.admin.updateUserById(userId, {
    user_metadata: {
      ...existingMeta,
      favorite_hall_ids: deduped,
    },
  });
  return deduped;
}

export async function getUserFavoriteHallIds(userId: string): Promise<string[]> {
  const adminClient = createAdminClient();
  if (!adminClient) return [];

  const { data, error } = await adminClient
    .from('user_favorite_halls')
    .select('hall_id')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (isMissingTableError(error)) {
    return getMetadataFavorites(userId);
  }
  if (error || !data) return [];
  return Array.from(new Set(data.map((row) => row.hall_id)));
}

export async function getUserFavoriteHalls(userId: string): Promise<Hall[]> {
  const [favoriteIds, allHalls] = await Promise.all([
    getUserFavoriteHallIds(userId),
    getAllHalls(),
  ]);
  const byId = new Map(allHalls.map((h) => [h.id, h]));
  return favoriteIds.map((id) => byId.get(id)).filter((h): h is Hall => Boolean(h));
}

export async function addUserFavoriteHall(
  userId: string,
  hallId: string
): Promise<{ favoriteIds: string[]; added: boolean; notFound?: boolean }> {
  const hall = await getHallById(hallId);
  if (!hall) {
    return { favoriteIds: [], added: false, notFound: true };
  }

  const adminClient = createAdminClient();
  if (!adminClient) {
    return { favoriteIds: [], added: false };
  }

  const existing = await getUserFavoriteHallIds(userId);
  if (existing.includes(hallId)) {
    return { favoriteIds: existing, added: false };
  }

  const { error } = await adminClient
    .from('user_favorite_halls')
    .upsert(
      { user_id: userId, hall_id: hallId },
      { onConflict: 'user_id,hall_id', ignoreDuplicates: true }
    );

  if (isMissingTableError(error)) {
    const next = await setMetadataFavorites(userId, [hallId, ...existing]);
    return { favoriteIds: next, added: true };
  }

  const updated = await getUserFavoriteHallIds(userId);
  return { favoriteIds: updated, added: true };
}

export async function removeUserFavoriteHall(
  userId: string,
  hallId: string
): Promise<{ favoriteIds: string[] }> {
  const adminClient = createAdminClient();
  if (!adminClient) {
    return { favoriteIds: [] };
  }

  const { error } = await adminClient
    .from('user_favorite_halls')
    .delete()
    .eq('user_id', userId)
    .eq('hall_id', hallId);

  if (isMissingTableError(error)) {
    const existing = await getMetadataFavorites(userId);
    const next = await setMetadataFavorites(
      userId,
      existing.filter((id) => id !== hallId)
    );
    return { favoriteIds: next };
  }

  const updated = await getUserFavoriteHallIds(userId);
  return { favoriteIds: updated };
}
