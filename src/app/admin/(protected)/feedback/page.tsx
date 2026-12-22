import { Metadata } from 'next';
import { MessageSquareText } from 'lucide-react';
import { getAllFeedback } from '@/lib/services/feedback-store';
import { listAllReviewsForModeration } from '@/lib/services/hall-review-service';
import { FeedbackReviewClient } from '@/components/admin/feedback-review-client';
import { AdminReviewsModeration } from '@/components/admin/admin-reviews-moderation';

export const metadata: Metadata = {
  title: 'User Feedback Review | CivicSpaces Admin',
  description: 'Review post-event ratings and respond to community hall bookers.',
};

export const instant = false;

export default async function AdminFeedbackPage() {
  const [initialFeedback, initialReviews] = await Promise.all([
    getAllFeedback(),
    listAllReviewsForModeration(),
  ]);

  return (
    <div className="space-y-6">
      <div className="border-b border-[#E5DFD5] pb-5">
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#EBF3EE] text-[#1A3B2B] text-xs font-semibold mb-2">
          <MessageSquareText className="w-3.5 h-3.5" />
          <span>Service Quality &amp; Moderation</span>
        </div>
        <h1 className="text-2xl font-bold text-[#1C1917] tracking-tight">
          Customer Reviews &amp; Post-Event Feedback
        </h1>
        <p className="text-sm text-[#615B52] mt-1">
          Moderate public hall reviews, and review post-event ratings from completed events.
        </p>
      </div>

      <AdminReviewsModeration initialReviews={initialReviews} />

      <FeedbackReviewClient initialFeedback={initialFeedback} />
    </div>
  );
}
