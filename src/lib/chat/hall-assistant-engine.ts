import { MAX_ADVANCE_BOOKING_DAYS } from '@/lib/config/site-config';
import { getAppTodayDateString } from '@/lib/utils/timezone';
import {
  ChatActionLink,
  ChatMessage,
  WELCOME_MESSAGE_TEXT,
} from '@/components/chat/hall-assistant-types';

export interface AssistantReply {
  text: string;
  links?: ChatActionLink[];
}

interface AvailabilitySummaryResponse {
  date?: string;
  hallsAvailability?: Array<{
    hallId: string;
    hasConflicts: boolean;
  }>;
}

export function createChatMessage(
  sender: 'assistant' | 'user',
  text: string,
  options?: {
    links?: ChatActionLink[];
    isError?: boolean;
  }
): ChatMessage {
  return {
    id: `${sender}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    sender,
    text,
    links: options?.links,
    timestamp: new Date().toISOString(),
  };
}

export function createWelcomeMessage(): ChatMessage {
  return createChatMessage('assistant', WELCOME_MESSAGE_TEXT, {
    links: [
      { label: 'Browse Halls', href: '/halls' },
      { label: 'How It Works', href: '/how-it-works' },
    ],
  });
}

async function fetchLiveTodayAvailabilitySummary(): Promise<{
  total: number;
  openAllDay: number;
  date: string;
} | null> {
  try {
    const today = getAppTodayDateString();
    const res = await fetch(`/api/availability?date=${encodeURIComponent(today)}`, {
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const data = (await res.json()) as AvailabilitySummaryResponse;
    const list = data.hallsAvailability;
    if (!Array.isArray(list) || list.length === 0) return null;
    const openAllDay = list.filter((item) => !item.hasConflicts).length;
    return { total: list.length, openAllDay, date: data.date || today };
  } catch {
    return null;
  }
}

export async function generateHallAssistantReply(rawInput: string): Promise<AssistantReply> {
  const q = rawInput.trim().toLowerCase();

  if (!q) {
    return {
      text: 'Please enter a question or choose one of the suggested topics below.',
    };
  }

  // 1. Booking status & tracking
  if (
    q.includes('status') ||
    q.includes('track') ||
    q.includes('req-') ||
    q.includes('rejected') ||
    q.includes('cancelled') ||
    q.includes('my booking') ||
    q.includes('my request')
  ) {
    return {
      text:
        'Booking statuses in CivicSpaces are PENDING, APPROVED, REJECTED, and CANCELLED. Sign in and visit My Requests (/my-requests) to view your own submissions, or enter your REQ-YYYY-XXXX reference code on Track Request (/track). Once APPROVED, you can also access your QR booking pass, calendar export, and venue entry instructions.',
      links: [
        { label: 'View My Requests', href: '/my-requests' },
        { label: 'Track by Reference', href: '/track' },
      ],
    };
  }

  // 2. Booking approval & admin review
  if (
    q.includes('approv') ||
    q.includes('review') ||
    q.includes('confirm') ||
    q.includes('admin') ||
    q.includes('how long')
  ) {
    return {
      text:
        'Every new request enters the administrator review queue as PENDING and does not lock the hall yet. Administrators verify availability with a conflict check before changing the status to APPROVED (which locks the slot) or REJECTED (with decision notes).',
      links: [
        { label: 'How It Works', href: '/how-it-works' },
        { label: 'View My Requests', href: '/my-requests' },
        { label: 'Track Request', href: '/track' },
      ],
    };
  }

  // 3. Maintenance & availability
  if (
    q.includes('availability') ||
    q.includes('available slot') ||
    q.includes('maintenance') ||
    q.includes('conflict') ||
    q.includes('block') ||
    q.includes('open date') ||
    q.includes('free')
  ) {
    const live = await fetchLiveTodayAvailabilitySummary();
    const liveNote = live
      ? ` Right now for ${live.date}, ${live.openAllDay} of ${live.total} active halls have no scheduled conflicts.`
      : '';
    return {
      text: `You can check live date and hourly slot availability on any hall page without signing in.${liveNote} Only APPROVED bookings and active maintenance windows (SCHEDULED or IN_PROGRESS) block slots—PENDING requests do not block availability.`,
      links: [
        { label: 'Browse Halls & Check Dates', href: '/halls' },
        { label: 'Service Status', href: '/status' },
      ],
    };
  }

  // 4. Hall browsing
  if (
    q.includes('view available halls') ||
    q.includes('find hall') ||
    q.includes('browse') ||
    q.includes('halls') ||
    q.includes('karnataka') ||
    q.includes('bengaluru') ||
    q.includes('district') ||
    q.includes('capacity') ||
    q.includes('accessibility')
  ) {
    return {
      text:
        'Anyone can browse active community halls on /halls without signing in. You can filter by district or city, guest capacity, amenities, and accessibility features, then open any hall to view its operating hours, policies, and live calendar.',
      links: [
        { label: 'Browse Halls', href: '/halls' },
        { label: 'How It Works', href: '/how-it-works' },
      ],
    };
  }

  // 5. Registration & login
  if (
    q.includes('sign in') ||
    q.includes('login') ||
    q.includes('register') ||
    q.includes('signup') ||
    q.includes('account') ||
    q.includes('password')
  ) {
    return {
      text:
        'You can browse halls and check availability while signed out, but you must sign in (/login) or create an account (/signup) before submitting a booking request. Your selected hall, date, time, and entered form details are saved in your browser session and restored after you sign in. Requests must use your own verified account email.',
      links: [
        { label: 'Sign In', href: '/login?next=%2Fhalls' },
        { label: 'Create Account', href: '/signup?next=%2Fhalls' },
      ],
    };
  }

  // 6. Booking requests & rules
  if (
    q.includes('how do i book') ||
    q.includes('book a hall') ||
    q.includes('booking request') ||
    q.includes('booking process') ||
    q.includes('submit') ||
    q.includes('reserve') ||
    q.includes('how it works')
  ) {
    return {
      text: `To submit a booking request: (1) Browse /halls and select a hall, (2) Pick a date (today up to ${MAX_ADVANCE_BOOKING_DAYS} days ahead) and valid start/end times, (3) Sign in or register, and (4) Enter positive attendance within hall capacity, contact details, and agree to facility policies. Every submission creates a PENDING request (REQ-YYYY-XXXX) for review.`,
      links: [
        { label: 'How It Works', href: '/how-it-works' },
        { label: 'Browse Halls', href: '/halls' },
        { label: 'Request Booking Form', href: '/request' },
      ],
    };
  }

  // 7. Support & policies
  if (
    q.includes('support') ||
    q.includes('help') ||
    q.includes('contact') ||
    q.includes('issue')
  ) {
    return {
      text:
        'For questions about a specific booking, use the Support page (/support) with your booking reference number, or check Service Status (/status) to see if booking or email services are experiencing delays.',
      links: [
        { label: 'Contact Support', href: '/support' },
        { label: 'Service Status', href: '/status' },
      ],
    };
  }

  if (q.includes('policy') || q.includes('policies') || q.includes('terms') || q.includes('privacy')) {
    return {
      text:
        'Facility usage terms, payment guidelines, and privacy notices are available in the Legal & Compliance section.',
      links: [
        { label: 'View Legal & Policies', href: '/legal' },
        { label: 'Privacy Center', href: '/privacy-center' },
      ],
    };
  }

  // Fallback with helpful navigation options
  return {
    text:
      'I couldn’t find a specific answer for that, but you can explore the main booking tools below or ask about browsing halls, registration, availability, booking requests, approvals, or checking status.',
    links: [
      { label: 'Browse Halls', href: '/halls' },
      { label: 'How It Works', href: '/how-it-works' },
      { label: 'My Requests', href: '/my-requests' },
      { label: 'Track Request', href: '/track' },
      { label: 'Support', href: '/support' },
    ],
  };
}
