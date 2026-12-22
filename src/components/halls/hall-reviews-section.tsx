'use client';

import * as React from 'react';
import { Star, MessageSquare, Pencil, ShieldCheck, CheckCircle2 } from 'lucide-react';
import type { HallRatingSummary, PublicHallReview } from '@/lib/services/hall-review-service';
import { useSupabaseUser } from '@/lib/supabase/use-user';
import { Button } from '@/components/ui/button';
import { Alert } from '@/components/ui/alert';
import { formatDateInAppTz } from '@/lib/utils/timezone';

interface EligibleBookingOption {
  id: string;
  referenceNumber: string;
  eventName: string;
  endTime: string;
}

interface HallReviewsSectionProps {
  hallId: string;
  hallName: string;
  initialReviews: PublicHallReview[];
  initialSummary: HallRatingSummary;
}

function StarRow({ rating, size = 'sm' }: { rating: number; size?: 'sm' | 'md' }) {
  const cls = size === 'md' ? 'w-4 h-4' : 'w-3.5 h-3.5';
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          className={`${cls} ${
            star <= Math.round(rating)
              ? 'fill-[#C85A32] text-[#C85A32]'
              : 'text-[#CDC5B7]'
          }`}
          aria-hidden="true"
        />
      ))}
    </span>
  );
}

export function HallReviewsSection({
  hallId,
  hallName,
  initialReviews,
  initialSummary,
}: HallReviewsSectionProps) {
  const { user } = useSupabaseUser();
  const [reviews, setReviews] = React.useState<PublicHallReview[]>(initialReviews);
  const [summary, setSummary] = React.useState<HallRatingSummary>(initialSummary);
  const [eligibleBookings, setEligibleBookings] = React.useState<EligibleBookingOption[]>([]);

  const [selectedBookingId, setSelectedBookingId] = React.useState('');
  const [editingReviewId, setEditingReviewId] = React.useState<string | null>(null);
  const [rating, setRating] = React.useState<number>(5);
  const [comment, setComment] = React.useState('');
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [feedbackMsg, setFeedbackMsg] = React.useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const loadLatest = React.useCallback(async () => {
    try {
      const res = await fetch(`/api/reviews?hallId=${encodeURIComponent(hallId)}`, {
        cache: 'no-store',
      });
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.reviews)) setReviews(data.reviews);
      if (data.summary) setSummary(data.summary);
      if (Array.isArray(data.eligibleBookings)) {
        setEligibleBookings(data.eligibleBookings);
        if (data.eligibleBookings.length > 0) {
          setSelectedBookingId((prev) => prev || data.eligibleBookings[0].id);
        }
      }
    } catch {
      // Keep initial server data
    }
  }, [hallId]);

  React.useEffect(() => {
    if (!user) return;
    let active = true;
    fetch(`/api/reviews?hallId=${encodeURIComponent(hallId)}`, {
      cache: 'no-store',
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        if (Array.isArray(data.reviews)) setReviews(data.reviews);
        if (data.summary) setSummary(data.summary);
        if (Array.isArray(data.eligibleBookings)) {
          setEligibleBookings(data.eligibleBookings);
          if (data.eligibleBookings.length > 0) {
            setSelectedBookingId((prev) => prev || data.eligibleBookings[0].id);
          }
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [user, hallId]);

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedbackMsg(null);
    if (comment.trim().length < 10) {
      setFeedbackMsg({
        type: 'error',
        text: 'Please write at least 10 characters in your review.',
      });
      return;
    }

    setIsSubmitting(true);
    try {
      const isEdit = Boolean(editingReviewId);
      const res = await fetch('/api/reviews', {
        method: isEdit ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          isEdit
            ? { reviewId: editingReviewId, rating, comment: comment.trim() }
            : { bookingId: selectedBookingId, rating, comment: comment.trim() }
        ),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedbackMsg({
          type: 'error',
          text: data?.error || 'Could not save your review.',
        });
        return;
      }

      setComment('');
      setRating(5);
      setEditingReviewId(null);
      setFeedbackMsg({
        type: 'success',
        text: isEdit
          ? 'Your review has been updated.'
          : 'Thank you! Your review has been published.',
      });
      await loadLatest();
    } catch {
      setFeedbackMsg({
        type: 'error',
        text: 'Network error while saving your review.',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const startEditing = (review: PublicHallReview) => {
    setEditingReviewId(review.id);
    setRating(review.rating);
    setComment(review.comment);
    setFeedbackMsg(null);
  };

  const publishedReviews = reviews.filter(
    (r) => !r.moderationStatus || r.moderationStatus === 'PUBLISHED'
  );
  const myOwnReviews = reviews.filter((r) => r.isOwner);

  return (
    <section className="civic-card p-6 bg-white border border-[#E5DFD5] space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E5DFD5] pb-4">
        <div>
          <h2 className="text-lg font-bold text-[#1C1917] tracking-tight flex items-center gap-2">
            <MessageSquare className="w-5 h-5 text-[#1A3B2B]" aria-hidden="true" />
            <span>Community Reviews — {hallName}</span>
          </h2>
          <p className="text-xs text-[#615B52] mt-0.5 flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-[#1A3B2B]" aria-hidden="true" />
            <span>Verified reviews from completed bookings. Contact details remain private.</span>
          </p>
        </div>

        <div className="flex items-center gap-3 bg-[#FBF9F5] px-4 py-2.5 rounded-xl border border-[#E5DFD5] shrink-0">
          <div className="text-2xl font-extrabold text-[#1C1917]">
            {summary.totalReviews > 0 ? summary.averageRating.toFixed(1) : '—'}
          </div>
          <div className="space-y-0.5">
            <StarRow rating={summary.averageRating} size="md" />
            <div className="text-[11px] text-[#615B52]">
              {summary.totalReviews} {summary.totalReviews === 1 ? 'review' : 'reviews'}
            </div>
          </div>
        </div>
      </div>

      {/* Star Distribution */}
      {summary.totalReviews > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-5 gap-2 text-xs bg-[#FAF8F4] p-3.5 rounded-lg border border-[#E5DFD5]">
          {([5, 4, 3, 2, 1] as const).map((star) => {
            const count = summary.distribution[star] || 0;
            const pct = Math.round((count / summary.totalReviews) * 100);
            return (
              <div key={star} className="flex items-center gap-2">
                <span className="font-semibold text-[#1C1917] w-7">{star}★</span>
                <div className="flex-1 h-2 rounded-full bg-[#E5DFD5] overflow-hidden">
                  <div className="h-full bg-[#C85A32]" style={{ width: `${pct}%` }} />
                </div>
                <span className="text-[11px] text-[#615B52] w-6 text-right">{count}</span>
              </div>
            );
          })}
        </div>
      )}

      {/* Write or Edit Review Form (Authenticated customers with completed bookings) */}
      {(eligibleBookings.length > 0 || editingReviewId) && (
        <form
          onSubmit={handleSubmitReview}
          className="p-4 rounded-xl bg-[#FBF9F5] border border-[#D8CBB8] space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-[#1C1917]">
              {editingReviewId ? 'Edit Your Review' : 'Leave a Review for Your Completed Event'}
            </h3>
            {editingReviewId && (
              <button
                type="button"
                onClick={() => {
                  setEditingReviewId(null);
                  setComment('');
                  setRating(5);
                }}
                className="text-xs font-semibold text-[#615B52] hover:text-[#1C1917] underline cursor-pointer"
              >
                Cancel edit
              </button>
            )}
          </div>

          {!editingReviewId && eligibleBookings.length > 0 && (
            <div>
              <label
                htmlFor="review-booking-select"
                className="block text-[11px] font-semibold text-[#4D4841] mb-1"
              >
                Completed Booking
              </label>
              <select
                id="review-booking-select"
                value={selectedBookingId}
                onChange={(e) => setSelectedBookingId(e.target.value)}
                className="w-full h-9 px-2.5 rounded-md border border-[#CDC5B7] bg-white text-xs text-[#1C1917]"
              >
                {eligibleBookings.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.eventName} ({b.referenceNumber}) — Ended {formatDateInAppTz(b.endTime)}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <span className="block text-[11px] font-semibold text-[#4D4841] mb-1">
              Rating (1 to 5 stars)
            </span>
            <div className="flex items-center gap-1.5" role="radiogroup" aria-label="Star rating">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  role="radio"
                  aria-checked={rating === star}
                  aria-label={`${star} star${star === 1 ? '' : 's'}`}
                  onClick={() => setRating(star)}
                  className="p-1 rounded hover:bg-white focus-visible:outline-2 focus-visible:outline-[#1A3B2B] cursor-pointer"
                >
                  <Star
                    className={`w-6 h-6 ${
                      star <= rating ? 'fill-[#C85A32] text-[#C85A32]' : 'text-[#CDC5B7]'
                    }`}
                  />
                </button>
              ))}
            </div>
          </div>

          <div>
            <label
              htmlFor="hall-review-comment"
              className="block text-[11px] font-semibold text-[#4D4841] mb-1"
            >
              Written Feedback
            </label>
            <textarea
              id="hall-review-comment"
              rows={3}
              required
              minLength={10}
              maxLength={1500}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Share your experience with the hall facilities, cleanliness, acoustics, and staff support..."
              className="w-full p-2.5 rounded-md border border-[#CDC5B7] bg-white text-xs text-[#1C1917]"
            />
          </div>

          {feedbackMsg && (
            <Alert variant={feedbackMsg.type === 'success' ? 'success' : 'error'}>
              {feedbackMsg.text}
            </Alert>
          )}

          <div className="flex justify-end">
            <Button type="submit" size="sm" isLoading={isSubmitting} className="text-xs">
              {editingReviewId ? 'Save Changes' : 'Publish Review'}
            </Button>
          </div>
        </form>
      )}

      {/* Owner notice if their review was hidden by moderation */}
      {myOwnReviews
        .filter((r) => r.moderationStatus && r.moderationStatus !== 'PUBLISHED')
        .map((hiddenRev) => (
          <Alert key={hiddenRev.id} variant="warning" title="Your Review Status">
            Your review is currently marked <strong>{hiddenRev.moderationStatus}</strong> by
            moderation. You can edit it to update your feedback.{' '}
            <button
              type="button"
              onClick={() => startEditing(hiddenRev)}
              className="underline font-semibold ml-1 cursor-pointer"
            >
              Edit Review
            </button>
          </Alert>
        ))}

      {/* Published Reviews List */}
      {publishedReviews.length === 0 ? (
        <div className="py-8 text-center text-xs text-[#615B52] bg-[#FAF8F4] rounded-lg border border-[#E5DFD5]">
          No published reviews for {hallName} yet. Verified customers can leave a review after
          their approved event ends.
        </div>
      ) : (
        <div className="space-y-3">
          {publishedReviews.map((review) => (
            <article
              key={review.id}
              className="p-4 rounded-xl border border-[#E5DFD5] bg-[#FAF8F4] space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-[#1C1917]">
                    {review.reviewerDisplayName}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#EBF3EE] text-[#1A3B2B]">
                    <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                    Verified Event
                  </span>
                  {review.isEdited && (
                    <span className="text-[10px] text-[#615B52]">(Edited)</span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <StarRow rating={review.rating} />
                  <span className="text-[11px] text-[#615B52]">
                    {formatDateInAppTz(review.createdAt)}
                  </span>
                  {review.isOwner && (
                    <button
                      type="button"
                      onClick={() => startEditing(review)}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1A3B2B] hover:underline ml-1 cursor-pointer"
                    >
                      <Pencil className="w-3 h-3" aria-hidden="true" />
                      <span>Edit</span>
                    </button>
                  )}
                </div>
              </div>
              <p className="text-xs text-[#3F3A34] leading-relaxed whitespace-pre-line">
                {review.comment}
              </p>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
