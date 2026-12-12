import { Metadata } from 'next';
import { Star } from 'lucide-react';
import { FeedbackFormClient } from '@/components/feedback/feedback-form-client';

export const metadata: Metadata = {
  title: 'Event Feedback | CivicSpaces',
  description: 'Rate cleanliness, accessibility, facilities, and the booking process after your event.',
};

export const dynamic = 'force-dynamic';

export default async function FeedbackPage({
  searchParams,
}: {
  searchParams: Promise<{ ref?: string }>;
}) {
  const { ref } = await searchParams;

  return (
    <div className="py-10 md:py-14">
      <div className="civic-container max-w-3xl space-y-6">
        <div className="border-b border-[#E5DFD5] pb-5">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#EBF3EE] text-[#1A3B2B] text-xs font-semibold mb-2">
            <Star className="w-3.5 h-3.5" />
            <span>Post-Event Survey</span>
          </div>
          <h1 className="text-2xl font-bold text-[#1C1917] tracking-tight">
            Share Your Event Feedback
          </h1>
          <p className="text-sm text-[#615B52] mt-1">
            Help us improve our community halls by rating cleanliness, accessibility, facilities, and the booking experience.
          </p>
        </div>

        <FeedbackFormClient initialRef={ref || ''} />
      </div>
    </div>
  );
}
