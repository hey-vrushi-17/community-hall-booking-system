import { Metadata } from 'next';
import Link from 'next/link';
import {
  ArrowRight,
  Building2,
  CalendarCheck,
  CalendarSearch,
  CheckSquare,
  ChevronDown,
  ClipboardCheck,
  FileText,
  HelpCircle,
  Lock,
  Send,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { HowItWorksHeroActions } from '@/components/how-it-works/how-it-works-actions';
import { HowItWorksTranslatedOverview } from '@/components/how-it-works/how-it-works-translated';
import { MAX_ADVANCE_BOOKING_DAYS } from '@/lib/config/site-config';
import { BookingStatus } from '@/types';

export const metadata: Metadata = {
  title: 'How It Works | CivicSpaces',
  description:
    'Understand how to browse community halls, check live availability, sign in, submit a booking request, and track administrative review.',
};

const BOOKING_STEPS = [
  {
    step: 1,
    title: 'Browse active halls',
    summary:
      'Explore published community halls without signing in. Filter by location, capacity, amenities, and accessibility features.',
    detail: 'Public directory at /halls',
    icon: Building2,
    accent: 'bg-[#1A3B2B] text-white',
  },
  {
    step: 2,
    title: 'Choose a date and time',
    summary:
      'Open a hall to inspect its operating hours and check live slot availability against approved bookings and scheduled maintenance.',
    detail: 'Pending requests do not block slots',
    icon: CalendarSearch,
    accent: 'bg-[#1A3B2B] text-white',
  },
  {
    step: 3,
    title: 'Register or sign in',
    summary:
      'If you are signed out when starting a booking, your selected hall, date, time, and entered details are saved while you sign in or register.',
    detail: 'Returns you to the hall booking form',
    icon: UserCheck,
    accent: 'bg-[#18283E] text-white',
  },
  {
    step: 4,
    title: 'Submit your request',
    summary:
      'Provide event details, expected attendance, setup preferences, and contact info using your verified account email, then agree to facility policies.',
    detail: 'Creates a PENDING request (REQ-YYYY-XXXX)',
    icon: Send,
    accent: 'bg-[#1A3B2B] text-white',
  },
  {
    step: 5,
    title: 'Wait for administrator review',
    summary:
      'Facility administrators review requests in the queue and run a conflict check before approving. Submitting does not lock the hall.',
    detail: 'Overlapping approvals are prevented',
    icon: ShieldCheck,
    accent: 'bg-[#A8431F] text-white',
  },
  {
    step: 6,
    title: 'Check status in your booking area',
    summary:
      'Monitor your request in My Requests or by reference number. Once approved, access your QR booking pass, calendar export, and entry instructions.',
    detail: 'Available at /my-requests and /track',
    icon: CalendarCheck,
    accent: 'bg-[#1A3B2B] text-white',
  },
] as const;

const STATUS_DEFINITIONS: Array<{
  status: BookingStatus;
  blocksCalendar: string;
  description: string;
  whatYouCanDo: string;
}> = [
  {
    status: 'PENDING',
    blocksCalendar: 'Does not block availability',
    description:
      'Your request has been received and assigned a reference number, and is waiting for an administrator to review it.',
    whatYouCanDo:
      'Track it in My Requests or cancel it yourself if your plans change before review.',
  },
  {
    status: 'APPROVED',
    blocksCalendar: 'Locks the slot on the calendar',
    description:
      'An administrator verified availability and approved the reservation. Overlapping requests for the same hall and time are blocked.',
    whatYouCanDo:
      'Download your QR booking pass, export to Google Calendar, Outlook, or .ics, and view hall access instructions.',
  },
  {
    status: 'REJECTED',
    blocksCalendar: 'Does not block availability',
    description:
      'An administrator declined the request and recorded decision notes explaining the outcome.',
    whatYouCanDo:
      'Review the decision notes in My Requests or Track Request, and submit a new request for another date or hall if needed.',
  },
  {
    status: 'CANCELLED',
    blocksCalendar: 'Does not block availability',
    description:
      'The pending request was withdrawn by you or the booking was cancelled.',
    whatYouCanDo:
      'The date and time remain open for other reservations; you can submit a new request anytime.',
  },
];

const PREPARATION_GROUPS = [
  {
    title: 'Account & Contact Details',
    icon: UserCheck,
    items: [
      'A registered, verified CivicSpaces account (sign in at /login or register at /signup)',
      'Your full name and a valid contact phone number (at least 7 digits)',
      'Your verified account email (automatically filled and used as the contact email)',
      'Organization or community group name, if booking on behalf of a group (optional)',
    ],
  },
  {
    title: 'Event & Schedule Details',
    icon: FileText,
    items: [
      'Event title and category (e.g., Community Meeting, Cultural Celebration, Workshop, Seminar)',
      'Expected attendee count (must be a whole number greater than 0 and within the hall capacity)',
      `Preferred date (today up to ${MAX_ADVANCE_BOOKING_DAYS} days in advance) and start/end times`,
      'Optional room layout, setup/cleanup minutes (0–240), equipment quantities, notes, and policy agreement',
    ],
  },
];

const FAQS = [
  {
    question: 'Do I need an account to browse halls or check availability?',
    answer:
      'No. Anyone can browse active halls on /halls, view hall details, and check live date and time availability without signing in. An account is required when you start or submit a booking request.',
  },
  {
    question: 'Will I lose my selected hall or dates if I am asked to sign in?',
    answer:
      'No. When you click Request Booking or select a slot while signed out, your selected hall, date, time, and entered form details are saved in your browser session and restored when you return after signing in.',
  },
  {
    question: 'Does submitting a booking request reserve the hall immediately?',
    answer:
      'No. Every submitted request enters the review queue with status PENDING and does not lock the hall. Only APPROVED bookings and active maintenance windows block availability.',
  },
  {
    question: 'Can I submit a request using another person’s email address?',
    answer:
      'No. The server requires an authenticated session and enforces that booking requests are submitted under your own signed-in account and verified email address.',
  },
  {
    question: 'Where do I check whether my request was approved or declined?',
    answer:
      'Sign in and open My Requests (/my-requests) to see all requests linked to your account, or enter your REQ-YYYY-XXXX reference number on the Track Request page (/track).',
  },
  {
    question: 'Are review turnaround times, cancellation fees, or per-hall curfews fixed globally?',
    answer:
      'Not in software rules. Operating hours and policies vary by hall, exact administrator review turnaround is not enforced by an automated SLA timer, and email delivery depends on whether an email provider is configured for the deployment. For questions about a specific booking, use /support with your reference number.',
  },
];

export default function HowItWorksPage() {
  return (
    <div className="pb-16">
      <div className="civic-container max-w-4xl pt-8">
        <HowItWorksTranslatedOverview />
      </div>
      {/* 1. Intro Header */}
      <section
        aria-labelledby="how-it-works-intro"
        className="bg-[#FAF8F4] border-b border-[#E5DFD5] py-10 sm:py-12 md:py-16"
      >
        <div className="civic-container max-w-4xl space-y-6">
          <nav aria-label="Breadcrumb">
            <ol className="flex flex-wrap items-center gap-1.5 text-xs text-[#59534A]">
              <li>
                <Link
                  href="/"
                  className="hover:text-[#1A3B2B] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A3B2B] rounded-xs"
                >
                  Home
                </Link>
              </li>
              <li aria-hidden="true">/</li>
              <li aria-current="page" className="font-semibold text-[#1C1917]">
                How It Works
              </li>
            </ol>
          </nav>

          <div className="space-y-3">
            <span className="text-xs font-bold uppercase tracking-widest text-[#A8431F] block">
              Booking &amp; Review Process
            </span>
            <h1
              id="how-it-works-intro"
              className="font-display text-3xl sm:text-4xl lg:text-[2.75rem] font-semibold text-[#1C1917] tracking-tight leading-tight break-words"
            >
              How Community Hall Booking Works
            </h1>
            <p className="text-base text-[#3F3A34] max-w-2xl leading-relaxed">
              Every booking begins as a <strong>pending review</strong> request, not an instant
              reservation. Browse halls and check live availability openly, sign in to submit your
              request, and track administrator decisions in your booking area.
            </p>
          </div>

          <HowItWorksHeroActions />

          <Alert variant="info" className="max-w-2xl text-sm">
            <strong>Important:</strong> Submitting a booking request creates a{' '}
            <strong>PENDING</strong> record with a reference code. A hall slot is only locked once
            an administrator changes the request status to <strong>APPROVED</strong>.
          </Alert>
        </div>
      </section>

      {/* 2. Connected Sequence of Booking Steps */}
      <section
        aria-labelledby="booking-steps-heading"
        className="bg-[#F3EFE8] border-b border-[#E5DFD5] py-12 sm:py-14 md:py-16"
      >
        <div className="civic-container space-y-8 sm:space-y-10">
          <div className="max-w-2xl space-y-2">
            <span className="text-xs font-bold uppercase tracking-widest text-[#1A3B2B] block">
              Step-by-Step Journey
            </span>
            <h2
              id="booking-steps-heading"
              className="font-display text-2xl sm:text-3xl font-semibold text-[#1C1917] tracking-tight"
            >
              From browsing a hall to confirmation
            </h2>
            <p className="text-sm text-[#4D4841] leading-relaxed">
              Follow these six steps to request a civic venue. If you start while signed out, your
              chosen hall and schedule are preserved across sign-in.
            </p>
          </div>

          <ol className="relative grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 lg:gap-6">
            {BOOKING_STEPS.map(({ step, title, summary, detail, icon: Icon, accent }) => (
              <li
                key={step}
                className="relative min-w-0 civic-card bg-white border border-[#E5DFD5] p-5 sm:p-6 flex flex-col justify-between"
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span
                        aria-hidden="true"
                        className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold shrink-0 ${accent}`}
                      >
                        {step}
                      </span>
                      <span
                        aria-hidden="true"
                        className="w-9 h-9 rounded-lg bg-[#FBF9F5] border border-[#E5DFD5] flex items-center justify-center text-[#1A3B2B]"
                      >
                        <Icon className="w-4 h-4" />
                      </span>
                    </div>
                    {step < BOOKING_STEPS.length && (
                      <ArrowRight
                        className="hidden lg:block w-4 h-4 text-[#615B52] shrink-0"
                        aria-hidden="true"
                      />
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <h3 className="text-base font-bold text-[#1C1917]">
                      <span className="sr-only">Step {step}: </span>
                      {title}
                    </h3>
                    <p className="text-sm text-[#4D4841] leading-relaxed">{summary}</p>
                  </div>
                </div>

                <div className="mt-5 pt-3 border-t border-[#E5DFD5] text-xs font-medium text-[#1A3B2B]">
                  {detail}
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* 3. Actual Booking Statuses */}
      <section
        aria-labelledby="booking-statuses-heading"
        className="civic-container py-12 sm:py-14 md:py-16 space-y-8"
      >
        <div className="max-w-2xl space-y-2">
          <span className="text-xs font-bold uppercase tracking-widest text-[#18283E] block">
            Status Reference
          </span>
          <h2
            id="booking-statuses-heading"
            className="font-display text-2xl sm:text-3xl font-semibold text-[#1C1917] tracking-tight"
          >
            What each booking status means
          </h2>
          <p className="text-sm text-[#4D4841] leading-relaxed">
            These are the exact booking statuses used across the portal, availability checker, and
            administrator queue.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 lg:gap-6">
          {STATUS_DEFINITIONS.map((item) => (
            <div
              key={item.status}
              className="min-w-0 civic-card bg-white border border-[#E5DFD5] p-5 sm:p-6 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Badge status={item.status} />
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#4D4841]">
                  <Lock className="w-3.5 h-3.5 text-[#59534A] shrink-0" aria-hidden="true" />
                  {item.blocksCalendar}
                </span>
              </div>
              <p className="text-sm text-[#1C1917] leading-relaxed">{item.description}</p>
              <p className="text-xs text-[#4D4841] pt-2.5 border-t border-[#E5DFD5] leading-relaxed">
                <strong className="text-[#1C1917]">Next step:</strong> {item.whatYouCanDo}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* 4. Information to Prepare Before Submitting */}
      <section
        aria-labelledby="booking-checklist-heading"
        className="bg-[#FBF9F5] border-y border-[#E5DFD5] py-12 sm:py-14 md:py-16"
      >
        <div className="civic-container space-y-8">
          <div className="max-w-2xl space-y-2">
            <span className="text-xs font-bold uppercase tracking-widest text-[#A8431F] block">
              Submission Checklist
            </span>
            <h2
              id="booking-checklist-heading"
              className="font-display text-2xl sm:text-3xl font-semibold text-[#1C1917] tracking-tight"
            >
              What to prepare before you submit
            </h2>
            <p className="text-sm text-[#4D4841] leading-relaxed">
              The booking form validates these details on the server before placing your request in
              the review queue.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 lg:gap-6">
            {PREPARATION_GROUPS.map(({ title, icon: Icon, items }) => (
              <div
                key={title}
                className="min-w-0 civic-card bg-white border border-[#E5DFD5] p-5 sm:p-6 space-y-4"
              >
                <div className="flex items-center gap-2.5 pb-3 border-b border-[#E5DFD5]">
                  <span
                    aria-hidden="true"
                    className="w-8 h-8 rounded-lg bg-[#EBF3EE] text-[#1A3B2B] flex items-center justify-center shrink-0"
                  >
                    <Icon className="w-4 h-4" />
                  </span>
                  <h3 className="text-base font-bold text-[#1C1917]">{title}</h3>
                </div>
                <ul className="space-y-2.5">
                  {items.map((item) => (
                    <li
                      key={item}
                      className="flex items-start gap-2.5 text-sm text-[#3F3A34] leading-relaxed"
                    >
                      <CheckSquare
                        className="w-4 h-4 text-[#1A3B2B] shrink-0 mt-1"
                        aria-hidden="true"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
            <Link
              href="/legal"
              className="inline-flex items-center gap-1.5 text-[#1A3B2B] font-semibold hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A3B2B] rounded-xs"
            >
              <span>Review facility usage and legal policies</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
            <Link
              href="/status"
              className="inline-flex items-center gap-1.5 text-[#1A3B2B] font-semibold hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A3B2B] rounded-xs"
            >
              <span>Check live service status</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      {/* 5. FAQs Grounded in Actual Behavior */}
      <section
        aria-labelledby="booking-faqs-heading"
        className="civic-container py-12 sm:py-14 md:py-16 space-y-8"
      >
        <div className="max-w-2xl space-y-2">
          <span className="text-xs font-bold uppercase tracking-widest text-[#1A3B2B] block">
            Frequently Asked Questions
          </span>
          <h2
            id="booking-faqs-heading"
            className="font-display text-2xl sm:text-3xl font-semibold text-[#1C1917] tracking-tight"
          >
            Common questions about booking &amp; review
          </h2>
        </div>

        <div className="space-y-3 max-w-3xl">
          {FAQS.map((faq) => (
            <details
              key={faq.question}
              className="group civic-card bg-white border border-[#E5DFD5] px-4 sm:px-5 py-4"
            >
              <summary className="flex items-center justify-between gap-4 cursor-pointer list-none text-sm font-semibold text-[#1C1917] rounded-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1A3B2B]">
                <span className="flex items-start sm:items-center gap-2.5 text-left">
                  <HelpCircle
                    className="w-4 h-4 text-[#A8431F] shrink-0 mt-0.5 sm:mt-0"
                    aria-hidden="true"
                  />
                  <span>{faq.question}</span>
                </span>
                <ChevronDown
                  className="w-4 h-4 text-[#4D4841] shrink-0 motion-safe:transition-transform motion-safe:duration-150 group-open:rotate-180"
                  aria-hidden="true"
                />
              </summary>
              <p className="mt-3 pt-3 border-t border-[#E5DFD5] text-sm text-[#4D4841] leading-relaxed">
                {faq.answer}
              </p>
            </details>
          ))}
        </div>
      </section>

      {/* 6. Final Call to Action */}
      <section aria-labelledby="booking-cta-heading" className="civic-container">
        <div className="rounded-xl bg-[#1A3B2B] text-white p-6 sm:p-8 md:p-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-xl">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#9DD4AE]">
              <ClipboardCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Ready to begin</span>
            </div>
            <h2
              id="booking-cta-heading"
              className="font-display text-2xl sm:text-3xl font-semibold tracking-tight"
            >
              Find a community hall for your event
            </h2>
            <p className="text-sm text-[#E2EFE7] leading-relaxed">
              Browse active venues, check open dates, or track an existing booking request.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3 shrink-0">
            <Link
              href="/halls"
              className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-lg bg-[#C85A32] px-6 py-3 text-base font-medium text-white shadow-xs motion-safe:transition-colors hover:bg-[#AF4924] active:bg-[#973F1E] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <span>Browse halls</span>
              <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            </Link>
            <Link
              href="/track"
              className="inline-flex w-full sm:w-auto items-center justify-center rounded-lg border border-white/35 bg-white/10 px-6 py-3 text-base font-medium text-white motion-safe:transition-colors hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              Track a booking request
            </Link>
            <Link
              href="/support"
              className="inline-flex w-full sm:w-auto items-center justify-center rounded-lg px-4 py-3 text-base font-medium text-[#E2EFE7] motion-safe:transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              Contact booking support
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
