'use client';

import * as React from 'react';
import Link from 'next/link';
import { Star, Search, CheckCircle2, MessageSquareText, ArrowLeft } from 'lucide-react';
import { EventFeedback } from '@/types';
import { Button } from '@/components/ui/button';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { formatDateInAppTz, formatTimeInAppTz } from '@/lib/utils/timezone';

interface BookingSummary {
  referenceNumber: string;
  hallName: string;
  eventName: string;
  startTime: string;
  endTime: string;
  status: string;
  eligible: boolean;
  eligibilityReason?: string;
}

interface StarRatingInputProps {
  id: string;
  label: string;
  description: string;
  value: number;
  onChange: (val: number) => void;
}

function StarRatingInput({ id, label, description, value, onChange }: StarRatingInputProps) {
  return (
    <div className="p-3.5 rounded-md border border-[#E5DFD5] bg-[#FBF9F5] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div>
        <label htmlFor={id} className="block text-sm font-bold text-[#1C1917]">
          {label}
        </label>
        <p className="text-xs text-[#615B52]">{description}</p>
      </div>
      <div id={id} role="radiogroup" aria-label={label} className="flex items-center gap-1 shrink-0">
        {[1, 2, 3, 4, 5].map((star) => (
          <button
            key={star}
            type="button"
            role="radio"
            aria-checked={value === star}
            aria-label={`${star} out of 5 stars`}
            onClick={() => onChange(star)}
            className="p-1 rounded hover:bg-[#EFECE6] focus:outline-none focus:ring-2 focus:ring-[#1A3B2B]"
          >
            <Star
              className={`w-6 h-6 transition-colors ${
                star <= value
                  ? 'text-[#C85A32] fill-[#C85A32]'
                  : 'text-[#C7BEB0]'
              }`}
            />
          </button>
        ))}
        <span className="ml-2 text-xs font-bold text-[#1C1917] w-8">{value}/5</span>
      </div>
    </div>
  );
}

export function FeedbackFormClient({ initialRef = '' }: { initialRef?: string }) {
  const [refInput, setRefInput] = React.useState(initialRef);
  const [loading, setLoading] = React.useState(Boolean(initialRef));
  const [lookupError, setLookupError] = React.useState<string | null>(null);
  const [bookingSummary, setBookingSummary] = React.useState<BookingSummary | null>(null);
  const [existingFeedback, setExistingFeedback] = React.useState<EventFeedback | null>(null);

  const [cleanlinessRating, setCleanlinessRating] = React.useState(5);
  const [accessibilityRating, setAccessibilityRating] = React.useState(5);
  const [facilitiesRating, setFacilitiesRating] = React.useState(5);
  const [bookingProcessRating, setBookingProcessRating] = React.useState(5);
  const [comments, setComments] = React.useState('');

  const [submitting, setSubmitting] = React.useState(false);
  const [submitError, setSubmitError] = React.useState<string | null>(null);

  const loadByReference = React.useCallback(async (reference: string) => {
    const trimmed = reference.trim();
    if (!trimmed) return;
    setLoading(true);
    setLookupError(null);
    setSubmitError(null);
    try {
      const res = await fetch(`/api/feedback?ref=${encodeURIComponent(trimmed)}`, {
        cache: 'no-store',
      });
      const data = await res.json();
      if (!res.ok) {
        setBookingSummary(null);
        setExistingFeedback(null);
        setLookupError(data?.error || 'Could not find that booking reference.');
        return;
      }
      setBookingSummary(data.bookingSummary);
      setExistingFeedback(data.feedback || null);
    } catch {
      setLookupError('Network error while loading booking details.');
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    if (initialRef) {
      loadByReference(initialRef);
    }
  }, [initialRef, loadByReference]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookingSummary) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const res = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          referenceNumber: bookingSummary.referenceNumber,
          cleanlinessRating,
          accessibilityRating,
          facilitiesRating,
          bookingProcessRating,
          comments,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSubmitError(data?.error || 'Could not submit feedback.');
        return;
      }
      setExistingFeedback(data.feedback);
    } catch {
      setSubmitError('Network error while submitting feedback.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Reference Lookup */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          loadByReference(refInput);
        }}
        className="civic-card p-5 bg-white border border-[#E5DFD5] space-y-3"
      >
        <label htmlFor="feedback-ref-input" className="block text-sm font-bold text-[#1C1917]">
          Booking Reference
        </label>
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#8A8275] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              id="feedback-ref-input"
              type="text"
              value={refInput}
              onChange={(e) => setRefInput(e.target.value)}
              placeholder="Enter booking reference (e.g. CHB-2026-1001)"
              className="w-full h-10 pl-9 pr-3 rounded-md border border-[#D8CBB8] bg-[#FBF9F5] text-sm text-[#1C1917]"
            />
          </div>
          <Button type="submit" disabled={loading} className="h-10 bg-[#1A3B2B] hover:bg-[#132B20] text-white">
            {loading ? 'Loading...' : 'Find Event'}
          </Button>
        </div>
        {lookupError && (
          <Alert variant="error" title="Lookup Failed">
            {lookupError}
          </Alert>
        )}
      </form>

      {bookingSummary && (
        <div className="civic-card p-6 bg-white border border-[#E5DFD5] space-y-5">
          <div className="border-b border-[#E5DFD5] pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <span className="text-xs font-mono font-semibold text-[#1A3B2B]">
                {bookingSummary.referenceNumber}
              </span>
              <h2 className="text-lg font-bold text-[#1C1917]">{bookingSummary.eventName}</h2>
              <p className="text-xs text-[#615B52]">
                {bookingSummary.hallName} &bull; {formatDateInAppTz(bookingSummary.startTime)} (
                {formatTimeInAppTz(bookingSummary.startTime)} – {formatTimeInAppTz(bookingSummary.endTime)})
              </p>
            </div>
            <Badge variant={bookingSummary.eligible ? 'success' : 'warning'}>
              {bookingSummary.eligible ? 'Eligible for Feedback' : bookingSummary.status}
            </Badge>
          </div>

          {existingFeedback ? (
            <div className="space-y-4">
              <Alert variant="success" title="Thank You for Your Feedback">
                Your post-event review was recorded on{' '}
                {new Date(existingFeedback.createdAt).toLocaleDateString()}.
              </Alert>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                {[
                  ['Cleanliness', existingFeedback.cleanlinessRating],
                  ['Accessibility', existingFeedback.accessibilityRating],
                  ['Facilities', existingFeedback.facilitiesRating],
                  ['Booking Process', existingFeedback.bookingProcessRating],
                ].map(([label, score]) => (
                  <div key={String(label)} className="p-3 rounded-md border border-[#E5DFD5] bg-[#FBF9F5]">
                    <span className="block text-[11px] font-semibold text-[#615B52]">{label}</span>
                    <span className="text-base font-bold text-[#1C1917]">{score}/5</span>
                  </div>
                ))}
              </div>

              {existingFeedback.comments && (
                <div className="p-3.5 rounded-md border border-[#E5DFD5] bg-[#FBF9F5] text-xs text-[#47433E]">
                  <strong className="block text-[#1C1917] mb-1">Your Comments:</strong>
                  {existingFeedback.comments}
                </div>
              )}

              {existingFeedback.adminResponse && (
                <div className="p-4 rounded-md border border-[#CDE3D5] bg-[#EBF3EE] text-xs text-[#1A3B2B] space-y-1">
                  <div className="flex items-center gap-1.5 font-bold">
                    <MessageSquareText className="w-4 h-4" />
                    <span>Facility Staff Response</span>
                  </div>
                  <p>{existingFeedback.adminResponse}</p>
                  {existingFeedback.respondedAt && (
                    <p className="text-[11px] opacity-80">
                      Responded {new Date(existingFeedback.respondedAt).toLocaleString()}
                    </p>
                  )}
                </div>
              )}
            </div>
          ) : !bookingSummary.eligible ? (
            <Alert variant="warning" title="Feedback Not Yet Open">
              {bookingSummary.eligibilityReason || 'Feedback opens after the event has completed.'}
            </Alert>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <StarRatingInput
                id="rating-cleanliness"
                label="Cleanliness"
                description="Restrooms, floors, seating, and waste readiness on arrival."
                value={cleanlinessRating}
                onChange={setCleanlinessRating}
              />
              <StarRatingInput
                id="rating-accessibility"
                label="Accessibility"
                description="Step-free access, signage, seating layout, and ease of entry."
                value={accessibilityRating}
                onChange={setAccessibilityRating}
              />
              <StarRatingInput
                id="rating-facilities"
                label="Facilities & Equipment"
                description="Audio/visual gear, lighting, ventilation, and amenities."
                value={facilitiesRating}
                onChange={setFacilitiesRating}
              />
              <StarRatingInput
                id="rating-process"
                label="Booking Process"
                description="Availability clarity, communication, and check-in experience."
                value={bookingProcessRating}
                onChange={setBookingProcessRating}
              />

              <div className="space-y-1.5">
                <label htmlFor="feedback-comments" className="block text-xs font-bold text-[#1C1917]">
                  Additional Comments (Optional)
                </label>
                <textarea
                  id="feedback-comments"
                  rows={3}
                  value={comments}
                  onChange={(e) => setComments(e.target.value)}
                  placeholder="Share what went well or anything our team can improve..."
                  className="w-full p-3 rounded-md border border-[#D8CBB8] bg-[#FBF9F5] text-xs text-[#1C1917]"
                />
              </div>

              {submitError && (
                <Alert variant="error" title="Submission Failed">
                  {submitError}
                </Alert>
              )}

              <div className="flex items-center justify-between pt-2">
                <Link href="/my-requests" className="text-xs font-semibold text-[#615B52] hover:text-[#1C1917] inline-flex items-center gap-1">
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Back to My Requests
                </Link>
                <Button type="submit" disabled={submitting} className="bg-[#1A3B2B] hover:bg-[#132B20] text-white gap-1.5">
                  <CheckCircle2 className="w-4 h-4" />
                  {submitting ? 'Submitting...' : 'Submit Feedback'}
                </Button>
              </div>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
