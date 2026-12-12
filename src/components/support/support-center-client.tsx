'use client';

import * as React from 'react';
import {
  LifeBuoy,
  Send,
  Search,
  ChevronDown,
  ChevronUp,
  Lock,
  CheckCircle2,
  MessageSquareText,
} from 'lucide-react';
import { SupportTicket, SupportTicketCategory } from '@/types';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert } from '@/components/ui/alert';
import { useSupabaseUser } from '@/lib/supabase/use-user';
import { formatDateTimeInAppTz } from '@/lib/utils/timezone';

const COMMON_QUESTIONS = [
  {
    q: 'How long does booking request approval take?',
    a: 'Facility staff review new requests within 1–2 business days. Your slot is not locked until your request is approved.',
  },
  {
    q: 'When do I pay the rental fee and refundable security deposit?',
    a: 'Payment is only requested after staff approve your booking. You can pay securely from your My Requests dashboard or booking tracking link.',
  },
  {
    q: 'How do I request a date/time change or cancellation?',
    a: 'Open the Track Status page with your booking reference (CHB-...) or visit My Requests. Approved slots remain reserved until staff confirm a cancellation.',
  },
  {
    q: 'What happens if a hall or slot is unavailable?',
    a: 'You can join the waitlist directly from the hall availability calendar or conflict alert. If the slot opens, the next person in line receives an email with a 4-hour claim window.',
  },
  {
    q: 'Where can I find event rules, setup forms, or accessibility details?',
    a: 'Each hall page lists capacity, safety rules, accessibility features, and available equipment. Attached rules and required forms also appear on your booking tracking page.',
  },
];

export function SupportCenterClient({
  initialBookingRef = '',
  initialTicketRef = '',
}: {
  initialBookingRef?: string;
  initialTicketRef?: string;
}) {
  const { user } = useSupabaseUser();
  const [openFaqIdx, setOpenFaqIdx] = React.useState<number | null>(0);

  // Help Form State
  const [bookingReference, setBookingReference] = React.useState(initialBookingRef);
  const [requesterName, setRequesterName] = React.useState('');
  const [requesterEmail, setRequesterEmail] = React.useState('');
  const [category, setCategory] = React.useState<SupportTicketCategory>('BOOKING_CHANGE');
  const [subject, setSubject] = React.useState('');
  const [message, setMessage] = React.useState('');
  const [submitting, setSubmitting] = React.useState(false);
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const [createdTicket, setCreatedTicket] = React.useState<SupportTicket | null>(null);

  // Tracking State
  const [trackRef, setTrackRef] = React.useState(initialTicketRef);
  const [trackEmail, setTrackEmail] = React.useState('');
  const [trackingLoading, setTrackingLoading] = React.useState(Boolean(initialTicketRef));
  const [trackError, setTrackError] = React.useState<string | null>(null);
  const [trackedResult, setTrackedResult] = React.useState<{
    isAuthorizedViewer: boolean;
    ticket: Partial<SupportTicket> & {
      id: string;
      ticketReference: string;
      status: SupportTicket['status'];
      category: SupportTicketCategory;
      createdAt: string;
    };
    linkedBooking?: {
      referenceNumber: string;
      hallName?: string;
      eventName: string;
      status: string;
    } | null;
  } | null>(null);

  const [myTickets, setMyTickets] = React.useState<SupportTicket[]>([]);

  React.useEffect(() => {
    if (user) {
      if (!requesterName && user.profile.fullName) setRequesterName(user.profile.fullName);
      if (!requesterEmail && user.email) setRequesterEmail(user.email);
      fetch('/api/support?userOnly=true', { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d?.tickets) setMyTickets(d.tickets);
        })
        .catch(() => undefined);
    }
  }, [user]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleTrack = React.useCallback(async (refCode: string, emailCode?: string) => {
    const trimmed = refCode.trim();
    if (!trimmed) return;
    setTrackingLoading(true);
    setTrackError(null);
    try {
      const qs = new URLSearchParams({ ref: trimmed });
      if (emailCode?.trim()) qs.set('email', emailCode.trim());
      const res = await fetch(`/api/support?${qs.toString()}`, { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok) {
        setTrackedResult(null);
        setTrackError(data?.error || 'Support request not found.');
        return;
      }
      setTrackedResult(data);
    } catch {
      setTrackError('Network error while looking up support request.');
    } finally {
      setTrackingLoading(false);
    }
  }, []);

  React.useEffect(() => {
    if (initialTicketRef) {
      handleTrack(initialTicketRef);
    }
  }, [initialTicketRef, handleTrack]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setSubmitError(null);
    setCreatedTicket(null);
    try {
      const res = await fetch('/api/support', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bookingReference: bookingReference.trim() || undefined,
          requesterName,
          requesterEmail,
          category,
          subject,
          message,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSubmitError(data?.error || 'Could not submit support request.');
        return;
      }
      setCreatedTicket(data.ticket);
      setTrackRef(data.ticket.ticketReference);
      setTrackEmail(data.ticket.requesterEmail);
      setTrackedResult({ isAuthorizedViewer: true, ticket: data.ticket });
      setMyTickets((prev) => [data.ticket, ...prev]);
      setSubject('');
      setMessage('');
    } catch {
      setSubmitError('Network error while submitting support request.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Common Questions (FAQ) */}
      <section className="civic-card p-6 bg-white border border-[#E5DFD5] space-y-4">
        <h2 className="text-lg font-bold text-[#1C1917]">Common Questions</h2>
        <div className="divide-y divide-[#E5DFD5]">
          {COMMON_QUESTIONS.map((item, idx) => {
            const isOpen = openFaqIdx === idx;
            return (
              <div key={idx} className="py-3">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                  className="w-full flex items-center justify-between gap-3 text-left text-sm font-semibold text-[#1C1917] hover:text-[#1A3B2B]"
                >
                  <span>{item.q}</span>
                  {isOpen ? (
                    <ChevronUp className="w-4 h-4 shrink-0 text-[#615B52]" />
                  ) : (
                    <ChevronDown className="w-4 h-4 shrink-0 text-[#615B52]" />
                  )}
                </button>
                {isOpen && (
                  <p className="mt-2 text-xs text-[#615B52] leading-relaxed">{item.a}</p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Help Request Form */}
        <section className="civic-card p-6 bg-white border border-[#E5DFD5] space-y-4">
          <h2 className="text-base font-bold text-[#1C1917] flex items-center gap-2 border-b border-[#E5DFD5] pb-3">
            <LifeBuoy className="w-4 h-4 text-[#1A3B2B]" />
            <span>Submit a Support Request</span>
          </h2>

          {createdTicket && (
            <Alert variant="success" title="Support Request Submitted">
              Tracking Reference: <strong className="font-mono">{createdTicket.ticketReference}</strong>. Keep this code to check staff replies below.
            </Alert>
          )}
          {submitError && (
            <Alert variant="error" title="Submission Error">
              {submitError}
            </Alert>
          )}

          <form onSubmit={handleSubmit} className="space-y-3 text-xs">
            <div>
              <label htmlFor="sup-booking-ref" className="block font-semibold text-[#47433E] mb-1">
                Linked Booking Reference (Optional)
              </label>
              <input
                id="sup-booking-ref"
                type="text"
                value={bookingReference}
                onChange={(e) => setBookingReference(e.target.value)}
                placeholder="e.g. CHB-2026-1001"
                className="w-full h-9 px-2.5 rounded border border-[#D8CBB8] bg-[#FBF9F5]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="sup-name" className="block font-semibold text-[#47433E] mb-1">
                  Full Name *
                </label>
                <input
                  id="sup-name"
                  type="text"
                  required
                  value={requesterName}
                  onChange={(e) => setRequesterName(e.target.value)}
                  className="w-full h-9 px-2.5 rounded border border-[#D8CBB8] bg-[#FBF9F5]"
                />
              </div>
              <div>
                <label htmlFor="sup-email" className="block font-semibold text-[#47433E] mb-1">
                  Email Address *
                </label>
                <input
                  id="sup-email"
                  type="email"
                  required
                  value={requesterEmail}
                  onChange={(e) => setRequesterEmail(e.target.value)}
                  className="w-full h-9 px-2.5 rounded border border-[#D8CBB8] bg-[#FBF9F5]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="sup-category" className="block font-semibold text-[#47433E] mb-1">
                Topic *
              </label>
              <select
                id="sup-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as SupportTicketCategory)}
                className="w-full h-9 px-2.5 rounded border border-[#D8CBB8] bg-[#FBF9F5]"
              >
                <option value="BOOKING_CHANGE">Booking Status or Change</option>
                <option value="PAYMENT_REFUND">Payments, Deposits &amp; Refunds</option>
                <option value="ACCESSIBILITY_SETUP">Accessibility, Setup &amp; Equipment</option>
                <option value="TECHNICAL">Website / Account Issue</option>
                <option value="OTHER">Other Inquiry</option>
              </select>
            </div>

            <div>
              <label htmlFor="sup-subject" className="block font-semibold text-[#47433E] mb-1">
                Subject *
              </label>
              <input
                id="sup-subject"
                type="text"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Brief summary of how we can help"
                className="w-full h-9 px-2.5 rounded border border-[#D8CBB8] bg-[#FBF9F5]"
              />
            </div>

            <div>
              <label htmlFor="sup-message" className="block font-semibold text-[#47433E] mb-1">
                Message *
              </label>
              <textarea
                id="sup-message"
                rows={4}
                required
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Describe your question or issue..."
                className="w-full p-2.5 rounded border border-[#D8CBB8] bg-[#FBF9F5]"
              />
            </div>

            <Button
              type="submit"
              disabled={submitting}
              className="w-full bg-[#1A3B2B] hover:bg-[#132B20] text-white gap-1.5"
            >
              <Send className="w-3.5 h-3.5" />
              {submitting ? 'Submitting...' : 'Submit Support Request'}
            </Button>
          </form>
        </section>

        {/* Support Request Tracking */}
        <section className="civic-card p-6 bg-white border border-[#E5DFD5] space-y-4">
          <h2 className="text-base font-bold text-[#1C1917] flex items-center gap-2 border-b border-[#E5DFD5] pb-3">
            <Search className="w-4 h-4 text-[#1A3B2B]" />
            <span>Track Support Request</span>
          </h2>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleTrack(trackRef, trackEmail);
            }}
            className="space-y-2.5 text-xs"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                value={trackRef}
                onChange={(e) => setTrackRef(e.target.value)}
                placeholder="Ticket Ref (SUP-2026-...)"
                className="h-9 px-2.5 rounded border border-[#D8CBB8] bg-[#FBF9F5]"
              />
              <input
                type="email"
                value={trackEmail}
                onChange={(e) => setTrackEmail(e.target.value)}
                placeholder="Your email (to unlock private details)"
                className="h-9 px-2.5 rounded border border-[#D8CBB8] bg-[#FBF9F5]"
              />
            </div>
            <Button type="submit" variant="outline" disabled={trackingLoading} className="w-full text-xs">
              {trackingLoading ? 'Checking...' : 'Check Support Status'}
            </Button>
          </form>

          {trackError && (
            <Alert variant="error" title="Lookup Notice">
              {trackError}
            </Alert>
          )}

          {trackedResult && (
            <div className="p-4 rounded-md border border-[#E5DFD5] bg-[#FBF9F5] space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono font-bold text-[#1A3B2B]">
                  {trackedResult.ticket.ticketReference}
                </span>
                <Badge
                  variant={
                    trackedResult.ticket.status === 'RESOLVED'
                      ? 'success'
                      : trackedResult.ticket.status === 'IN_REVIEW'
                      ? 'warning'
                      : 'default'
                  }
                >
                  {trackedResult.ticket.status}
                </Badge>
              </div>
              <p className="text-[11px] text-[#615B52]">
                Submitted {formatDateTimeInAppTz(trackedResult.ticket.createdAt)}
              </p>

              {!trackedResult.isAuthorizedViewer ? (
                <div className="p-3 rounded bg-white border border-[#E5DFD5] text-[#47433E] flex items-start gap-2">
                  <Lock className="w-4 h-4 text-[#C85A32] shrink-0 mt-0.5" />
                  <span>
                    Private booking and message details are hidden. Sign in with the ticket owner&apos;s account or enter the matching email above to view full details and staff replies.
                  </span>
                </div>
              ) : (
                <div className="space-y-2 pt-1">
                  <p className="font-bold text-[#1C1917]">{trackedResult.ticket.subject}</p>
                  {trackedResult.linkedBooking && (
                    <p className="text-[11px] text-[#1A3B2B] font-semibold">
                      Linked Booking: {trackedResult.linkedBooking.referenceNumber} —{' '}
                      {trackedResult.linkedBooking.eventName} ({trackedResult.linkedBooking.status})
                    </p>
                  )}
                  <p className="text-[#47433E] bg-white p-2.5 rounded border border-[#E5DFD5]">
                    {trackedResult.ticket.message}
                  </p>
                  {trackedResult.ticket.staffResponse && (
                    <div className="p-3 rounded bg-[#EBF3EE] border border-[#CDE3D5] text-[#1A3B2B] space-y-1">
                      <div className="flex items-center gap-1.5 font-bold">
                        <MessageSquareText className="w-3.5 h-3.5" />
                        <span>Staff Response</span>
                      </div>
                      <p>{trackedResult.ticket.staffResponse}</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {myTickets.length > 0 && (
            <div className="pt-2 space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#615B52]">
                Your Recent Support Tickets ({myTickets.length})
              </h3>
              <div className="space-y-1.5">
                {myTickets.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setTrackRef(t.ticketReference);
                      handleTrack(t.ticketReference, t.requesterEmail);
                    }}
                    className="w-full p-2.5 rounded border border-[#E5DFD5] bg-[#FBF9F5] hover:bg-[#EFECE6] text-left flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="font-semibold text-[#1C1917] truncate">
                      <span className="font-mono text-[#1A3B2B] mr-1.5">{t.ticketReference}</span>
                      {t.subject}
                    </span>
                    <Badge variant={t.status === 'RESOLVED' ? 'success' : 'warning'} className="text-[10px] shrink-0">
                      <CheckCircle2 className="w-3 h-3 mr-1" />
                      {t.status}
                    </Badge>
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
