import { MAX_ADVANCE_BOOKING_DAYS } from '@/lib/config/site-config';
import { getAppTodayDateString } from '@/lib/utils/timezone';
import {
  AssistantBookingCard,
  AssistantHallCard,
  ChatActionLink,
  ChatMessage,
  DEFAULT_SUGGESTED_QUESTIONS,
  SuggestedQuestion,
  WELCOME_MESSAGE_TEXT,
} from '@/components/chat/hall-assistant-types';

export interface AssistantConversationContext {
  selectedHall?: AssistantHallCard | null;
  pendingIntent?: 'availability' | null;
  date?: string;
}

export interface AssistantReply {
  text: string;
  links?: ChatActionLink[];
  halls?: AssistantHallCard[];
  bookings?: AssistantBookingCard[];
  datePickerHall?: AssistantHallCard;
  nextContext?: AssistantConversationContext;
}

export function createChatMessage(
  sender: 'assistant' | 'user',
  text: string,
  options?: {
    links?: ChatActionLink[];
    halls?: AssistantHallCard[];
    bookings?: AssistantBookingCard[];
    datePickerHall?: AssistantHallCard;
  }
): ChatMessage {
  return {
    id: `${sender}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    sender,
    text,
    links: options?.links,
    halls: options?.halls,
    bookings: options?.bookings,
    datePickerHall: options?.datePickerHall,
    timestamp: new Date().toISOString(),
  };
}

export function createWelcomeMessage(): ChatMessage {
  return {
    id: 'assistant-welcome',
    sender: 'assistant',
    text: WELCOME_MESSAGE_TEXT,
    links: [
      { label: 'Browse Halls', href: '/halls' },
      { label: 'How It Works', href: '/how-it-works' },
    ],
    timestamp: '',
  };
}

export function getContextAwareSuggestions(
  context: AssistantConversationContext
): SuggestedQuestion[] {
  if (context.pendingIntent === 'availability' && context.selectedHall && context.date) {
    return [
      { id: 'slot-morning', label: '10:00 to 14:00' },
      { id: 'slot-evening', label: '16:00 to 20:00' },
      { id: 'halls', label: 'View available halls' },
      { id: 'status', label: 'How do I check my booking status?' },
    ];
  }

  if (context.selectedHall) {
    const shortName =
      context.selectedHall.name.length > 28
        ? `${context.selectedHall.name.slice(0, 26).trim()}…`
        : context.selectedHall.name;
    return [
      {
        id: 'avail-tomorrow',
        label: `Check availability for ${context.selectedHall.name} tomorrow`,
      },
      { id: 'book', label: 'How do I book a hall?' },
      { id: 'halls', label: `More halls (${shortName})` },
      { id: 'status', label: 'How do I check my booking status?' },
    ];
  }

  return DEFAULT_SUGGESTED_QUESTIONS;
}

function addDaysToIsoDate(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

const WEEKDAY_NAMES = [
  'sunday',
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
] as const;

export function extractDateFromText(text: string): string | undefined {
  const isoMatch = text.match(/\b(20\d{2}-\d{2}-\d{2})\b/);
  if (isoMatch) return isoMatch[1];

  const lower = text.toLowerCase();
  const today = getAppTodayDateString();
  if (/\btoday\b/.test(lower)) return today;
  if (/\btomorrow\b/.test(lower)) return addDaysToIsoDate(today, 1);

  const weekdayMatch = lower.match(
    /\b(?:(next|this)\s+)?(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/
  );
  if (weekdayMatch) {
    const qualifier = weekdayMatch[1];
    const targetDay = WEEKDAY_NAMES.indexOf(
      weekdayMatch[2] as (typeof WEEKDAY_NAMES)[number]
    );
    const currentDay = new Date(`${today}T00:00:00Z`).getUTCDay();
    let delta = (targetDay - currentDay + 7) % 7;
    if (delta === 0 || qualifier === 'next') {
      if (delta === 0) delta = 7;
    }
    return addDaysToIsoDate(today, delta);
  }

  return undefined;
}

function to24Hour(hourStr: string, minStr?: string, meridiem?: string): string | null {
  let hour = Number(hourStr);
  const min = Number(minStr || '0');
  if (Number.isNaN(hour) || Number.isNaN(min) || min < 0 || min > 59) return null;

  if (meridiem) {
    const m = meridiem.toLowerCase();
    if (m === 'pm' && hour < 12) hour += 12;
    if (m === 'am' && hour === 12) hour = 0;
  }
  if (hour < 0 || hour > 23) return null;
  return `${String(hour).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
}

export function extractTimeRangeFromText(
  text: string
): { startTime?: string; endTime?: string } {
  const rangeRegex =
    /\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\s*(?:to|-|–)\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b/i;
  const match = text.match(rangeRegex);
  if (!match) return {};

  const startMeridiem = match[3] || (match[6] && Number(match[1]) <= 12 ? match[6] : undefined);
  const startTime = to24Hour(match[1], match[2], startMeridiem);
  const endTime = to24Hour(match[4], match[5], match[6]);
  if (!startTime || !endTime) return {};
  return { startTime, endTime };
}

export function parseHallSearchCriteria(text: string): {
  search?: string;
  minCapacity?: number;
  amenities?: string[];
} {
  const lower = text.toLowerCase();
  const capMatch =
    text.match(/(?:capacity|guests?|people|seats?|for)\s*(?:of|at least|over|>=|>)?\s*(\d{2,4})/i) ||
    text.match(/(\d{2,4})\s*(?:\+?\s*(?:guests?|people|seats?|capacity))/i);
  const minCapacity = capMatch ? Number(capMatch[1]) : undefined;

  const knownAmenities: Array<{ pattern: RegExp; term: string }> = [
    { pattern: /\bparking\b/i, term: 'Parking' },
    { pattern: /\bwheelchair|accessible|ramp\b/i, term: 'Wheelchair' },
    { pattern: /\bac\b|air[- ]conditioned/i, term: 'Air-Conditioned' },
    { pattern: /\bstage\b/i, term: 'Stage' },
    { pattern: /\bsound|audio|mic/i, term: 'Sound' },
    { pattern: /\bdining|catering|kitchen\b/i, term: 'Dining' },
    { pattern: /\bprojector\b/i, term: 'Projector' },
  ];
  const amenities = knownAmenities
    .filter((a) => a.pattern.test(text))
    .map((a) => a.term);

  let search: string | undefined;
  const locationMatch = text.match(/\bin\s+([a-zA-Z\s.-]{2,40})/i);
  if (locationMatch) {
    search = locationMatch[1]
      .replace(/\b(with|for|capacity|guests|people|parking|ac|stage|hall|halls)\b.*$/i, '')
      .trim();
  } else if (
    !/\b(view available halls|available halls|browse halls|all halls|find halls?|which halls)\b/i.test(lower)
  ) {
    const cleaned = text
      .replace(/(?:find|search|show|list|looking for|need|want|which|have|halls?|venues?|with|capacity|guests?|people|seats?|parking|wheelchair|accessible|stage|sound|audio|dining|catering|projector|ac|and|at least|over|a|for)/gi, ' ')
      .replace(/\b\d{2,4}\b/g, ' ')
      .replace(/[?!.,]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (cleaned.length >= 3) {
      search = cleaned;
    }
  }

  return {
    search: search || undefined,
    minCapacity: minCapacity && minCapacity > 0 ? minCapacity : undefined,
    amenities: amenities.length > 0 ? amenities : undefined,
  };
}

export function extractHallQueryForAvailability(text: string): string | undefined {
  const cleaned = text
    .replace(/\b(20\d{2}-\d{2}-\d{2}|today|tomorrow|(?:(?:next|this)\s+)?(?:sunday|monday|tuesday|wednesday|thursday|friday|saturday))\b/gi, ' ')
    .replace(/\b\d{1,2}(?::\d{2})?\s*(?:am|pm)?\s*(?:to|-|–)\s*\d{1,2}(?::\d{2})?\s*(?:am|pm)?\b/gi, ' ')
    .replace(/\b(check|hall|availability|available|is|are|for|on|at|from|between|slot|slots|open|book|free|a)\b/gi, ' ')
    .replace(/[?!.,]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned.length >= 3 ? cleaned : undefined;
}

async function callAssistantApi<T>(body: Record<string, unknown>): Promise<{
  ok: boolean;
  status: number;
  data: T;
}> {
  const res = await fetch('/api/assistant', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = (await res.json()) as T;
  return { ok: res.ok, status: res.status, data };
}

export interface RuleBasedDeps {
  searchHalls: (params: {
    search?: string;
    minCapacity?: number;
    amenities?: string[];
  }) => Promise<{ totalMatches?: number; halls?: AssistantHallCard[]; error?: string }>;
  checkAvailability: (params: {
    hallId?: string;
    hallQuery?: string;
    date?: string;
    startTime?: string;
    endTime?: string;
  }) => Promise<{
    status?: string;
    hall?: AssistantHallCard;
    halls?: AssistantHallCard[];
    date?: string;
    startTime?: string;
    endTime?: string;
    timezone?: string;
    isAvailable?: boolean;
    message?: string;
    bookedSlots?: string[];
    maintenanceSlots?: string[];
    availableSlotCount?: number;
    totalSlotCount?: number;
    error?: string;
  }>;
  getMyBookings: () => Promise<{
    requiresAuth?: boolean;
    error?: string;
    bookings?: AssistantBookingCard[];
  }>;
}

export async function generateRuleBasedReply(
  rawInput: string,
  context: AssistantConversationContext = {},
  deps?: RuleBasedDeps
): Promise<AssistantReply> {
  const trimmed = rawInput.trim();
  const q = trimmed.toLowerCase();

  if (!q) {
    return {
      text: 'Please enter a question or choose one of the suggested topics below.',
    };
  }

  const parsedDate = extractDateFromText(trimmed);
  const parsedTime = extractTimeRangeFromText(trimmed);

  // 1. User's own booking status
  if (
    q.includes('status') ||
    q.includes('my booking') ||
    q.includes('my request') ||
    q.includes('check my') ||
    q.includes('req-')
  ) {
    const res = deps
      ? await deps.getMyBookings()
      : (
          await callAssistantApi<{
            requiresAuth?: boolean;
            error?: string;
            bookings?: AssistantBookingCard[];
          }>({ action: 'my_bookings' })
        ).data;

    if (res.requiresAuth) {
      return {
        text:
          'You need to sign in to view your personal booking requests. Sign in to open your My Bookings dashboard, or look up a specific submission by reference code on Track Request.',
        links: [
          { label: 'Sign In', href: '/login?next=%2Fmy-requests' },
          { label: 'Track by Reference', href: '/track' },
        ],
        nextContext: { pendingIntent: null },
      };
    }

    if (res.error) {
      return {
        text: res.error || 'Unable to load your bookings right now. Please try again.',
        links: [{ label: 'Open My Requests', href: '/my-requests' }],
      };
    }

    const bookings = res.bookings || [];
    if (bookings.length === 0) {
      return {
        text:
          'You are signed in, and you don’t have any booking requests linked to your account yet. Browse active halls to submit your first request.',
        links: [
          { label: 'Browse Halls', href: '/halls' },
          { label: 'My Requests', href: '/my-requests' },
        ],
      };
    }

    return {
      text: `Here are your ${bookings.length} most recent booking request${bookings.length === 1 ? '' : 's'} from your account:`,
      bookings,
      links: [{ label: 'Open Full My Requests', href: '/my-requests' }],
      nextContext: { pendingIntent: null },
    };
  }

  // 2. Availability lookup
  const isAvailabilityFollowUp =
    context.pendingIntent === 'availability' &&
    Boolean(parsedDate || parsedTime.startTime || context.selectedHall);
  const isAvailabilityIntent =
    q.includes('availability') ||
    q.includes('available slot') ||
    q.includes('maintenance') ||
    q.includes('conflict') ||
    q.includes('open date') ||
    Boolean(parsedDate && (q.includes('available') || q.includes('free') || q.includes('check'))) ||
    isAvailabilityFollowUp;

  if (isAvailabilityIntent) {
    const hallQuery = extractHallQueryForAvailability(trimmed);
    const effectiveHallId = !hallQuery && context.selectedHall ? context.selectedHall.id : undefined;
    const effectiveDate = parsedDate || context.date;

    const data = deps
      ? await deps.checkAvailability({
          hallId: effectiveHallId,
          hallQuery,
          date: effectiveDate,
          startTime: parsedTime.startTime,
          endTime: parsedTime.endTime,
        })
      : (
          await callAssistantApi<Awaited<ReturnType<RuleBasedDeps['checkAvailability']>>>({
            action: 'check_availability',
            hallId: effectiveHallId,
            hallQuery,
            date: effectiveDate,
            startTime: parsedTime.startTime,
            endTime: parsedTime.endTime,
          })
        ).data;

    if (data.error) {
      return {
        text: data.error || 'Unable to check live availability right now.',
        links: [{ label: 'Browse Halls', href: '/halls' }],
      };
    }

    if (data.status === 'NEEDS_HALL' || data.status === 'MULTIPLE_HALLS_MATCHED') {
      const msg =
        data.status === 'MULTIPLE_HALLS_MATCHED'
          ? 'Multiple halls matched that name. Please pick one below or specify the full hall name along with your date (YYYY-MM-DD):'
          : 'Which hall would you like to check? Pick a hall below or enter the hall name and date (YYYY-MM-DD):';
      return {
        text: msg,
        halls: data.halls,
        nextContext: { pendingIntent: 'availability', date: effectiveDate },
      };
    }

    if (data.status === 'NEEDS_DATE' && data.hall) {
      return {
        text: `What date would you like to check for ${data.hall.name}? Pick a date below or type a date in YYYY-MM-DD format (or "today" / "tomorrow").`,
        halls: [data.hall],
        datePickerHall: data.hall,
        nextContext: { pendingIntent: 'availability', selectedHall: data.hall },
      };
    }

    if (data.status === 'PAST_DATE' && data.hall) {
      return {
        text: `${data.date} is in the past. Please choose today or an upcoming date for ${data.hall.name}.`,
        datePickerHall: data.hall,
        nextContext: { pendingIntent: 'availability', selectedHall: data.hall },
      };
    }

    if (data.status === 'INVALID_TIME_RANGE' && data.hall) {
      return {
        text: `End time must be after start time. Please provide a valid time range (for example, "10:00 to 14:00") for ${data.hall.name} on ${data.date}.`,
        nextContext: {
          pendingIntent: 'availability',
          selectedHall: data.hall,
          date: data.date,
        },
      };
    }

    if (data.status === 'DAY_SUMMARY_NEEDS_TIME' && data.hall) {
      const bookedNote =
        data.bookedSlots && data.bookedSlots.length > 0
          ? `Approved bookings: ${data.bookedSlots.join(', ')}.`
          : 'No approved bookings on this date.';
      const maintNote =
        data.maintenanceSlots && data.maintenanceSlots.length > 0
          ? ` Scheduled maintenance: ${data.maintenanceSlots.join(', ')}.`
          : '';
      return {
        text: `${data.hall.name} on ${data.date} (${data.timezone}): ${data.availableSlotCount} of ${data.totalSlotCount} hourly slots are open. ${bookedNote}${maintNote} Reply with a start and end time (e.g., "10:00 to 14:00") to check a specific slot.`,
        halls: [{ ...data.hall, date: data.date }],
        nextContext: {
          pendingIntent: 'availability',
          selectedHall: data.hall,
          date: data.date,
        },
      };
    }

    if (data.status === 'SLOT_CHECKED' && data.hall) {
      const enrichedHall: AssistantHallCard = {
        ...data.hall,
        date: data.date,
        startTime: data.startTime,
        endTime: data.endTime,
      };
      const statusText = data.isAvailable
        ? `${data.hall.name} is open on ${data.date} from ${data.startTime} to ${data.endTime} (${data.timezone}). Note: submitting a request creates a PENDING review record; the slot is only locked upon administrator approval.`
        : `${data.hall.name} is unavailable on ${data.date} from ${data.startTime} to ${data.endTime} (${data.timezone}). ${data.message || ''}`;

      return {
        text: statusText,
        halls: [enrichedHall],
        nextContext: {
          pendingIntent: null,
          selectedHall: enrichedHall,
          date: data.date,
        },
      };
    }
  }

  // 3. Hall search
  if (
    q.includes('view available halls') ||
    q.includes('find hall') ||
    q.includes('search hall') ||
    q.includes('browse') ||
    q.includes('hall') ||
    q.includes('capacity') ||
    q.includes('parking') ||
    q.includes('wheelchair') ||
    q.includes('karnataka') ||
    q.includes('bengaluru') ||
    q.includes('mysuru') ||
    q.includes('mangaluru') ||
    q.includes('udupi') ||
    q.includes('hubballi') ||
    q.includes('dharwad')
  ) {
    if (
      q.includes('how do i book') ||
      q.includes('booking process') ||
      q.includes('how it works')
    ) {
      return {
        text: `To book a hall: (1) Browse active halls on /halls, (2) Check live date and time availability, (3) Sign in or register before submitting (your hall and dates are preserved), (4) Submit your request (up to ${MAX_ADVANCE_BOOKING_DAYS} days ahead) as PENDING, and (5) Track administrator approval in My Requests or Track Request.`,
        links: [
          { label: 'How It Works', href: '/how-it-works' },
          { label: 'Browse Halls', href: '/halls' },
          { label: 'Sign In', href: '/login?next=%2Fhalls' },
        ],
      };
    }

    const criteria = parseHallSearchCriteria(trimmed);
    const res = deps
      ? await deps.searchHalls(criteria)
      : (
          await callAssistantApi<{
            totalMatches?: number;
            halls?: AssistantHallCard[];
            error?: string;
          }>({
            action: 'search_halls',
            ...criteria,
          })
        ).data;

    if (res.error) {
      return {
        text: res.error || 'Unable to load halls from the database right now.',
        links: [{ label: 'Open Halls Directory', href: '/halls' }],
      };
    }

    const halls = res.halls || [];
    const total = res.totalMatches || halls.length;
    if (halls.length === 0) {
      return {
        text:
          'No active halls matched those filters. Try broadening your location, capacity, or amenity keywords, or browse the full directory.',
        links: [{ label: 'Browse All Halls', href: '/halls' }],
      };
    }

    return {
      text: `Found ${total} active hall${total === 1 ? '' : 's'} matching your request. Here ${halls.length === 1 ? 'is' : 'are'} the top ${halls.length}:`,
      halls,
      links: [{ label: 'Browse Full Directory', href: '/halls' }],
      nextContext: { selectedHall: halls[0], pendingIntent: null },
    };
  }

  // 4. Registration & login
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
        'Browsing halls and checking availability is open without signing in. To submit a booking request or view My Bookings, sign in (/login) or register (/signup). If you start booking while signed out, your selected hall and schedule are preserved until you return.',
      links: [
        { label: 'Sign In', href: '/login?next=%2Fhalls' },
        { label: 'Create Account', href: '/signup?next=%2Fhalls' },
      ],
    };
  }

  // 5. Booking approval & review
  if (q.includes('approv') || q.includes('review') || q.includes('confirm')) {
    return {
      text:
        'New booking requests start as PENDING and do not lock the hall. Facility administrators check for overlapping approved bookings and maintenance windows before setting a request to APPROVED (which locks the slot) or REJECTED (with decision notes).',
      links: [
        { label: 'How It Works', href: '/how-it-works' },
        { label: 'Track Request', href: '/track' },
      ],
    };
  }

  // 6. Support & policies
  if (q.includes('support') || q.includes('help') || q.includes('contact')) {
    return {
      text:
        'For booking questions, submit an inquiry on the Support page with your reference number, or check Service Status for live system health.',
      links: [
        { label: 'Contact Support', href: '/support' },
        { label: 'Service Status', href: '/status' },
      ],
    };
  }

  if (q.includes('policy') || q.includes('policies') || q.includes('terms') || q.includes('privacy')) {
    return {
      text:
        'Facility usage policies, payment terms, and privacy notices are available in Legal & Compliance.',
      links: [
        { label: 'Legal & Policies', href: '/legal' },
        { label: 'Privacy Center', href: '/privacy-center' },
      ],
    };
  }

  return {
    text:
      'I couldn’t match that directly, but I can search active halls by location, capacity, or amenities, check live date/time availability, or show your signed-in booking statuses. Use the links below or try a suggested question.',
    links: [
      { label: 'Browse Halls', href: '/halls' },
      { label: 'How It Works', href: '/how-it-works' },
      { label: 'My Requests', href: '/my-requests' },
      { label: 'Track Request', href: '/track' },
      { label: 'Support', href: '/support' },
    ],
  };
}

export async function generateHallAssistantReply(
  rawInput: string,
  context: AssistantConversationContext = {}
): Promise<AssistantReply> {
  const res = await callAssistantApi<AssistantReply & { error?: string }>({
    action: 'chat',
    message: rawInput.trim(),
    context,
  });

  if (res.status === 429) {
    throw new Error(res.data.error || 'Too many requests. Please wait a moment and try again.');
  }

  if (res.ok && res.data?.text) {
    return res.data;
  }

  return generateRuleBasedReply(rawInput, context);
}
