'use client';

import * as React from 'react';
import { Eye, EyeOff, Flag, ShieldAlert, Star } from 'lucide-react';
import type { AdminHallReview, ReviewModerationStatus } from '@/lib/services/hall-review-service';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert } from '@/components/ui/alert';
import { formatDateInAppTz } from '@/lib/utils/timezone';

interface AdminReviewsModerationProps {
  initialReviews: AdminHallReview[];
}

export function AdminReviewsModeration({ initialReviews }: AdminReviewsModerationProps) {
  const [reviews, setReviews] = React.useState<AdminHallReview[]>(initialReviews);
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [notesById, setNotesById] = React.useState<Record<string, string>>({});
  const [statusMsg, setStatusMsg] = React.useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const moderate = async (reviewId: string, moderationStatus: ReviewModerationStatus) => {
    setBusyId(reviewId);
    setStatusMsg(null);
    try {
      const res = await fetch('/api/admin/reviews', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reviewId,
          moderationStatus,
          moderationNote: notesById[reviewId] || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusMsg({ type: 'error', text: data?.error || 'Moderation update failed.' });
        return;
      }
      setReviews((prev) =>
        prev.map((r) => (r.id === reviewId ? data.review : r))
      );
      setStatusMsg({
        type: 'success',
        text: `Review ${reviewId} updated to ${moderationStatus}.`,
      });
    } catch {
      setStatusMsg({ type: 'error', text: 'Network error while moderating review.' });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="civic-card p-6 bg-white border border-[#E5DFD5] space-y-4">
      <div className="border-b border-[#E5DFD5] pb-3">
        <h2 className="text-base font-bold text-[#1C1917] flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 text-[#C85A32]" aria-hidden="true" />
          <span>Customer Hall Reviews Moderation</span>
        </h2>
        <p className="text-xs text-[#615B52] mt-0.5">
          Publish, flag, or hide customer hall reviews containing inappropriate content.
        </p>
      </div>

      {statusMsg && (
        <Alert variant={statusMsg.type === 'success' ? 'success' : 'error'}>
          {statusMsg.text}
        </Alert>
      )}

      {reviews.length === 0 ? (
        <div className="py-8 text-center text-xs text-[#615B52]">
          No customer hall reviews submitted yet.
        </div>
      ) : (
        <div className="space-y-3">
          {reviews.map((rev) => (
            <div
              key={rev.id}
              className="p-4 rounded-xl border border-[#E5DFD5] bg-[#FAF8F4] space-y-3 text-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-bold text-[#1C1917]">{rev.hallName}</span>{' '}
                  <span className="text-[#615B52]">
                    • {rev.reviewerDisplayName} • Ref{' '}
                    <span className="font-mono">{rev.referenceNumber}</span> •{' '}
                    {formatDateInAppTz(rev.createdAt)}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1 font-bold text-[#C85A32]">
                    <Star className="w-3.5 h-3.5 fill-[#C85A32]" aria-hidden="true" />
                    {rev.rating}/5
                  </span>
                  <Badge
                    variant={
                      rev.moderationStatus === 'PUBLISHED'
                        ? 'success'
                        : rev.moderationStatus === 'FLAGGED'
                        ? 'warning'
                        : 'danger'
                    }
                  >
                    {rev.moderationStatus}
                  </Badge>
                </div>
              </div>

              <p className="text-[#1C1917] bg-white p-3 rounded border border-[#E5DFD5] leading-relaxed">
                {rev.comment}
              </p>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <input
                  type="text"
                  value={notesById[rev.id] ?? rev.moderationNote ?? ''}
                  onChange={(e) =>
                    setNotesById((prev) => ({ ...prev, [rev.id]: e.target.value }))
                  }
                  placeholder="Optional moderation reason (logged in audit)"
                  className="flex-1 h-8 px-2.5 rounded border border-[#CDC5B7] bg-white text-xs text-[#1C1917]"
                />
                <div className="flex flex-wrap items-center gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={busyId === rev.id || rev.moderationStatus === 'PUBLISHED'}
                    onClick={() => void moderate(rev.id, 'PUBLISHED')}
                    className="h-8 text-[11px] gap-1"
                  >
                    <Eye className="w-3 h-3" />
                    Publish
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={busyId === rev.id || rev.moderationStatus === 'FLAGGED'}
                    onClick={() => void moderate(rev.id, 'FLAGGED')}
                    className="h-8 text-[11px] gap-1 text-[#B54708]"
                  >
                    <Flag className="w-3 h-3" />
                    Flag
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={busyId === rev.id || rev.moderationStatus === 'HIDDEN'}
                    onClick={() => void moderate(rev.id, 'HIDDEN')}
                    className="h-8 text-[11px] gap-1 text-[#B42318]"
                  >
                    <EyeOff className="w-3 h-3" />
                    Hide
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
