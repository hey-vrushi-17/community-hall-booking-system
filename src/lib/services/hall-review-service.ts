import { bookingStore, getBookingById } from '@/lib/services/booking-store';
import { createAdminClient, createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured, rethrowNextControlFlowError } from '@/lib/supabase/config';
import { Booking } from '@/types';

export type ReviewModerationStatus = 'PUBLISHED' | 'HIDDEN' | 'FLAGGED';

export interface PublicHallReview {
  id: string;
  hallId: string;
  bookingId: string;
  reviewerDisplayName: string;
  rating: number;
  comment: string;
  isEdited: boolean;
  createdAt: string;
  updatedAt: string;
  isOwner?: boolean;
  moderationStatus?: ReviewModerationStatus;
}

export interface AdminHallReview extends PublicHallReview {
  hallName: string;
  referenceNumber: string;
  moderationStatus: ReviewModerationStatus;
  moderationNote: string | null;
  moderatedBy: string | null;
  moderatedAt: string | null;
}

export interface HallRatingSummary {
  averageRating: number;
  totalReviews: number;
  distribution: Record<1 | 2 | 3 | 4 | 5, number>;
}

interface DbReviewRow {
  id: string;
  hall_id: string;
  booking_id: string;
  user_id: string;
  reviewer_display_name: string;
  rating: number;
  comment: string;
  moderation_status: ReviewModerationStatus;
  moderation_note: string | null;
  moderated_by: string | null;
  moderated_at: string | null;
  is_edited: boolean;
  created_at: string;
  updated_at: string;
  halls?: { name?: string } | Array<{ name?: string }> | null;
  bookings?: { reference_number?: string } | Array<{ reference_number?: string }> | null;
}

function isMissingReviewsTable(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === '42P01' ||
    error.code === 'PGRST205' ||
    Boolean(error.message?.includes('hall_reviews'))
  );
}

/**
 * Formats a privacy-safe public reviewer name (e.g. "Aarav S.") without exposing email/phone.
 */
export function formatPrivacySafeReviewerName(fullName?: string | null): string {
  const cleaned = (fullName || '').trim().replace(/\s+/g, ' ');
  if (!cleaned || cleaned.includes('@')) {
    return 'Verified Booker';
  }
  const parts = cleaned.split(' ');
  if (parts.length === 1) {
    return parts[0];
  }
  const lastInitial = parts[parts.length - 1].charAt(0).toUpperCase();
  return `${parts[0]} ${lastInitial}.`;
}

// Runtime in-memory fallback (for tests or un-migrated local previews)
const runtimeReviews: Array<DbReviewRow> = [];

function mapToPublicReview(row: DbReviewRow, viewerUserId?: string | null): PublicHallReview {
  return {
    id: String(row.id),
    hallId: String(row.hall_id),
    bookingId: String(row.booking_id),
    reviewerDisplayName: String(row.reviewer_display_name),
    rating: Number(row.rating),
    comment: String(row.comment),
    isEdited: Boolean(row.is_edited),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
    isOwner: Boolean(viewerUserId && row.user_id === viewerUserId),
    moderationStatus:
      viewerUserId && row.user_id === viewerUserId ? row.moderation_status : undefined,
  };
}

export function computeHallRatingSummary(reviews: PublicHallReview[]): HallRatingSummary {
  const distribution: Record<1 | 2 | 3 | 4 | 5, number> = {
    1: 0,
    2: 0,
    3: 0,
    4: 0,
    5: 0,
  };
  if (reviews.length === 0) {
    return { averageRating: 0, totalReviews: 0, distribution };
  }
  let total = 0;
  for (const r of reviews) {
    const stars = Math.min(5, Math.max(1, Math.round(r.rating))) as 1 | 2 | 3 | 4 | 5;
    distribution[stars] += 1;
    total += stars;
  }
  return {
    averageRating: Math.round((total / reviews.length) * 10) / 10,
    totalReviews: reviews.length,
    distribution,
  };
}

export function isBookingEligibleForHallReview(
  booking: Booking,
  userId: string,
  userEmail?: string | null
): { eligible: boolean; reason?: string } {
  const ownsById = Boolean(booking.userId && booking.userId === userId);
  const ownsByEmail = Boolean(
    userEmail && booking.requesterEmail.toLowerCase() === userEmail.toLowerCase()
  );
  if (!ownsById && !ownsByEmail) {
    return { eligible: false, reason: 'You can only review bookings made under your account.' };
  }
  if (booking.status !== 'APPROVED') {
    return {
      eligible: false,
      reason: `Only approved bookings can be reviewed (current status: ${booking.status}).`,
    };
  }
  if (new Date(booking.endTime).getTime() > Date.now()) {
    return {
      eligible: false,
      reason: 'Reviews open after your approved event has ended.',
    };
  }
  return { eligible: true };
}

export async function getPublishedReviewsForHall(
  hallId: string,
  viewerUserId?: string | null
): Promise<{
  reviews: PublicHallReview[];
  summary: HallRatingSummary;
}> {
  let rows: DbReviewRow[] = [];

  if (isSupabaseConfigured()) {
    try {
      const supabase = await createClient();
      if (supabase) {
        const { data, error } = await supabase
          .from('hall_reviews')
          .select(
            'id, hall_id, booking_id, user_id, reviewer_display_name, rating, comment, moderation_status, is_edited, created_at, updated_at'
          )
          .eq('hall_id', hallId)
          .order('created_at', { ascending: false });

        if (!error && data) {
          rows = (data as unknown as DbReviewRow[]).filter(
            (r) =>
              r.moderation_status === 'PUBLISHED' ||
              Boolean(viewerUserId && r.user_id === viewerUserId)
          );
          const published = rows
            .filter((r) => r.moderation_status === 'PUBLISHED')
            .map((r) => mapToPublicReview(r, viewerUserId));
          const allVisible = rows.map((r) => mapToPublicReview(r, viewerUserId));
          return {
            reviews: allVisible,
            summary: computeHallRatingSummary(published),
          };
        }
        if (error && !isMissingReviewsTable(error)) {
          console.error('[HallReviews] Read error:', error.code || error.message);
        }
      }
    } catch (err) {
      rethrowNextControlFlowError(err);
    }
  }

  const memVisible = runtimeReviews
    .filter(
      (r) =>
        r.hall_id === hallId &&
        (r.moderation_status === 'PUBLISHED' || Boolean(viewerUserId && r.user_id === viewerUserId))
    )
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

  const published = memVisible
    .filter((r) => r.moderation_status === 'PUBLISHED')
    .map((r) => mapToPublicReview(r, viewerUserId));

  return {
    reviews: memVisible.map((r) => mapToPublicReview(r, viewerUserId)),
    summary: computeHallRatingSummary(published),
  };
}

export async function getReviewsByUser(userId: string): Promise<PublicHallReview[]> {
  if (isSupabaseConfigured()) {
    try {
      const supabase = await createClient();
      if (supabase) {
        const { data, error } = await supabase
          .from('hall_reviews')
          .select(
            'id, hall_id, booking_id, user_id, reviewer_display_name, rating, comment, moderation_status, is_edited, created_at, updated_at'
          )
          .eq('user_id', userId)
          .order('created_at', { ascending: false });

        if (!error && data) {
          return (data as unknown as DbReviewRow[]).map((r) => mapToPublicReview(r, userId));
        }
        if (error && !isMissingReviewsTable(error)) {
          console.error('[HallReviews] User list error:', error.code || error.message);
        }
      }
    } catch (err) {
      rethrowNextControlFlowError(err);
    }
  }

  return runtimeReviews
    .filter((r) => r.user_id === userId)
    .map((r) => mapToPublicReview(r, userId));
}

export async function createCustomerHallReview(params: {
  bookingId: string;
  userId: string;
  userEmail?: string | null;
  rating: number;
  comment: string;
}): Promise<{ success: boolean; review?: PublicHallReview; error?: string; statusCode?: number }> {
  const booking = await getBookingById(params.bookingId);
  if (!booking) {
    return { success: false, error: 'Booking not found.', statusCode: 404 };
  }

  const eligibility = isBookingEligibleForHallReview(booking, params.userId, params.userEmail);
  if (!eligibility.eligible) {
    return { success: false, error: eligibility.reason, statusCode: 403 };
  }

  const nowIso = new Date().toISOString();
  const displayName = formatPrivacySafeReviewerName(booking.requesterName);
  const newRow: DbReviewRow = {
    id: `rev-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    hall_id: booking.hallId,
    booking_id: booking.id,
    user_id: params.userId,
    reviewer_display_name: displayName,
    rating: params.rating,
    comment: params.comment.trim(),
    moderation_status: 'PUBLISHED',
    moderation_note: null,
    moderated_by: null,
    moderated_at: null,
    is_edited: false,
    created_at: nowIso,
    updated_at: nowIso,
  };

  if (isSupabaseConfigured()) {
    const adminClient = createAdminClient();
    if (adminClient) {
      const { data: existing } = await adminClient
        .from('hall_reviews')
        .select('id')
        .eq('booking_id', booking.id)
        .maybeSingle();

      if (existing) {
        return {
          success: false,
          error: 'You have already submitted a review for this booking. You can edit your existing review instead.',
          statusCode: 409,
        };
      }

      const { data, error } = await adminClient
        .from('hall_reviews')
        .insert({
          id: newRow.id,
          hall_id: newRow.hall_id,
          booking_id: newRow.booking_id,
          user_id: newRow.user_id,
          reviewer_display_name: newRow.reviewer_display_name,
          rating: newRow.rating,
          comment: newRow.comment,
          moderation_status: 'PUBLISHED',
          is_edited: false,
          created_at: nowIso,
          updated_at: nowIso,
        })
        .select('*')
        .single();

      if (!error && data) {
        return {
          success: true,
          review: mapToPublicReview(data as unknown as DbReviewRow, params.userId),
        };
      }
      if (error && !isMissingReviewsTable(error)) {
        return {
          success: false,
          error: error.code === '23505' ? 'Only one review is allowed per completed booking.' : error.message,
          statusCode: error.code === '23505' ? 409 : 500,
        };
      }
    }
  }

  if (runtimeReviews.some((r) => r.booking_id === booking.id)) {
    return {
      success: false,
      error: 'Only one review is allowed per completed booking.',
      statusCode: 409,
    };
  }
  runtimeReviews.unshift(newRow);
  return { success: true, review: mapToPublicReview(newRow, params.userId) };
}

export async function updateCustomerHallReview(params: {
  reviewId: string;
  userId: string;
  rating: number;
  comment: string;
}): Promise<{ success: boolean; review?: PublicHallReview; error?: string; statusCode?: number }> {
  const nowIso = new Date().toISOString();

  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    if (supabase) {
      const { data: existing, error: fetchErr } = await supabase
        .from('hall_reviews')
        .select('*')
        .eq('id', params.reviewId)
        .maybeSingle();

      if (!fetchErr && existing) {
        if ((existing as DbReviewRow).user_id !== params.userId) {
          return { success: false, error: 'You can only edit your own reviews.', statusCode: 403 };
        }
        const { data: updated, error: updateErr } = await supabase
          .from('hall_reviews')
          .update({
            rating: params.rating,
            comment: params.comment.trim(),
            is_edited: true,
            updated_at: nowIso,
          })
          .eq('id', params.reviewId)
          .eq('user_id', params.userId)
          .select('*')
          .single();

        if (!updateErr && updated) {
          return {
            success: true,
            review: mapToPublicReview(updated as unknown as DbReviewRow, params.userId),
          };
        }
        return { success: false, error: updateErr?.message || 'Unable to update review.', statusCode: 500 };
      }
      if (fetchErr && !isMissingReviewsTable(fetchErr)) {
        return { success: false, error: fetchErr.message, statusCode: 500 };
      }
    }
  }

  const idx = runtimeReviews.findIndex((r) => r.id === params.reviewId);
  if (idx === -1) {
    return { success: false, error: 'Review not found.', statusCode: 404 };
  }
  if (runtimeReviews[idx].user_id !== params.userId) {
    return { success: false, error: 'You can only edit your own reviews.', statusCode: 403 };
  }
  runtimeReviews[idx] = {
    ...runtimeReviews[idx],
    rating: params.rating,
    comment: params.comment.trim(),
    is_edited: true,
    updated_at: nowIso,
  };
  return { success: true, review: mapToPublicReview(runtimeReviews[idx], params.userId) };
}

export async function listAllReviewsForModeration(): Promise<AdminHallReview[]> {
  if (isSupabaseConfigured()) {
    const adminClient = createAdminClient();
    if (adminClient) {
      const { data, error } = await adminClient
        .from('hall_reviews')
        .select('*, halls(name), bookings(reference_number)')
        .order('created_at', { ascending: false });

      if (!error && data) {
        return (data as unknown as DbReviewRow[]).map((r) => {
          const hallRel = Array.isArray(r.halls) ? r.halls[0] : r.halls;
          const bookingRel = Array.isArray(r.bookings) ? r.bookings[0] : r.bookings;
          return {
            ...mapToPublicReview(r),
            hallName: hallRel?.name || r.hall_id,
            referenceNumber: bookingRel?.reference_number || r.booking_id,
            moderationStatus: r.moderation_status,
            moderationNote: r.moderation_note,
            moderatedBy: r.moderated_by,
            moderatedAt: r.moderated_at,
          };
        });
      }
      if (error && !isMissingReviewsTable(error)) {
        console.error('[HallReviews] Admin list error:', error.code || error.message);
      }
    }
  }

  return runtimeReviews.map((r) => ({
    ...mapToPublicReview(r),
    hallName: r.hall_id,
    referenceNumber: r.booking_id,
    moderationStatus: r.moderation_status,
    moderationNote: r.moderation_note,
    moderatedBy: r.moderated_by,
    moderatedAt: r.moderated_at,
  }));
}

export async function moderateHallReview(params: {
  reviewId: string;
  moderationStatus: ReviewModerationStatus;
  moderationNote?: string;
  staffEmail: string;
  staffId?: string | null;
}): Promise<{ success: boolean; review?: AdminHallReview; error?: string }> {
  const nowIso = new Date().toISOString();

  if (isSupabaseConfigured()) {
    const adminClient = createAdminClient();
    if (adminClient) {
      const { data, error } = await adminClient
        .from('hall_reviews')
        .update({
          moderation_status: params.moderationStatus,
          moderation_note: params.moderationNote?.trim() || null,
          moderated_by: params.staffEmail,
          moderated_at: nowIso,
          updated_at: nowIso,
        })
        .eq('id', params.reviewId)
        .select('*, halls(name), bookings(reference_number)')
        .single();

      if (!error && data) {
        const r = data as unknown as DbReviewRow;
        const hallRel = Array.isArray(r.halls) ? r.halls[0] : r.halls;
        const bookingRel = Array.isArray(r.bookings) ? r.bookings[0] : r.bookings;

        await bookingStore
          .recordAuditEvent({
            actorId: params.staffId || null,
            actorEmail: params.staffEmail,
            action: 'ADMIN_MODERATED_HALL_REVIEW',
            entityType: 'Feedback',
            entityId: params.reviewId,
            summary: `Set review ${params.reviewId} status to ${params.moderationStatus}`,
          })
          .catch(() => undefined);

        return {
          success: true,
          review: {
            ...mapToPublicReview(r),
            hallName: hallRel?.name || r.hall_id,
            referenceNumber: bookingRel?.reference_number || r.booking_id,
            moderationStatus: r.moderation_status,
            moderationNote: r.moderation_note,
            moderatedBy: r.moderated_by,
            moderatedAt: r.moderated_at,
          },
        };
      }
      if (error && !isMissingReviewsTable(error)) {
        return { success: false, error: error.message };
      }
    }
  }

  const idx = runtimeReviews.findIndex((r) => r.id === params.reviewId);
  if (idx === -1) {
    return { success: false, error: 'Review not found.' };
  }
  runtimeReviews[idx] = {
    ...runtimeReviews[idx],
    moderation_status: params.moderationStatus,
    moderation_note: params.moderationNote?.trim() || null,
    moderated_by: params.staffEmail,
    moderated_at: nowIso,
    updated_at: nowIso,
  };
  return {
    success: true,
    review: {
      ...mapToPublicReview(runtimeReviews[idx]),
      hallName: runtimeReviews[idx].hall_id,
      referenceNumber: runtimeReviews[idx].booking_id,
      moderationStatus: runtimeReviews[idx].moderation_status,
      moderationNote: runtimeReviews[idx].moderation_note,
      moderatedBy: runtimeReviews[idx].moderated_by,
      moderatedAt: runtimeReviews[idx].moderated_at,
    },
  };
}
