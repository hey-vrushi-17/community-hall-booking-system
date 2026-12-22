import { APP_TIMEZONE_LABEL, MAX_ADVANCE_BOOKING_DAYS } from '@/lib/config/site-config';
import { getAppTodayDateString } from '@/lib/utils/timezone';
import {
  executeCheckAvailabilityTool,
  executeMyBookingsTool,
  executeRecommendHallsTool,
  executeSearchHallsTool,
} from '@/lib/chat/assistant-server-tools';
import type {
  AssistantBookingCard,
  AssistantHallCard,
  ChatActionLink,
} from '@/components/chat/hall-assistant-types';

export interface ServerAssistantContext {
  selectedHall?: AssistantHallCard | null;
  pendingIntent?: 'availability' | null;
  date?: string;
}

export interface ServerAssistantChatResult {
  text: string;
  links?: ChatActionLink[];
  halls?: AssistantHallCard[];
  bookings?: AssistantBookingCard[];
  datePickerHall?: AssistantHallCard;
  nextContext?: ServerAssistantContext;
  provider: 'openai' | 'rule_based';
}

// Sliding-window in-memory rate limiter (20 requests / 60s per client key)
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 20;
const rateBuckets = new Map<string, number[]>();

export function checkAssistantRateLimit(clientKey: string): {
  allowed: boolean;
  retryAfterSeconds: number;
} {
  const now = Date.now();
  const cutoff = now - RATE_LIMIT_WINDOW_MS;
  const timestamps = (rateBuckets.get(clientKey) || []).filter((t) => t > cutoff);

  if (timestamps.length >= RATE_LIMIT_MAX_REQUESTS) {
    const oldest = timestamps[0];
    const retryAfterSeconds = Math.max(1, Math.ceil((oldest + RATE_LIMIT_WINDOW_MS - now) / 1000));
    rateBuckets.set(clientKey, timestamps);
    return { allowed: false, retryAfterSeconds };
  }

  timestamps.push(now);
  rateBuckets.set(clientKey, timestamps);
  return { allowed: true, retryAfterSeconds: 0 };
}

const OPENAI_TOOLS = [
  {
    type: 'function',
    function: {
      name: 'recommend_halls',
      description:
        'Recommend and score the best community halls using real Supabase availability, capacity fit, required amenities, preferred location, and budget. Ask for missing attendance/date/time when needed.',
      parameters: {
        type: 'object',
        properties: {
          expectedAttendance: { type: 'integer', description: 'Expected guest count.' },
          date: { type: 'string', description: 'Preferred date in YYYY-MM-DD format.' },
          startTime: { type: 'string', description: 'Preferred start time in HH:MM 24h format.' },
          endTime: { type: 'string', description: 'Preferred end time in HH:MM 24h format.' },
          requiredAmenities: {
            type: 'array',
            items: { type: 'string' },
            description: 'Required amenities such as Parking, Wheelchair, Stage, Air-Conditioned.',
          },
          preferredLocation: { type: 'string', description: 'Preferred city, district, or neighborhood.' },
          budgetInr: { type: 'number', description: 'Maximum budget in INR.' },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'search_halls',
      description:
        'Search active community halls in Supabase by location/name/district, minimum guest capacity, or amenities (e.g. Parking, Wheelchair, Air-Conditioned, Stage).',
      parameters: {
        type: 'object',
        properties: {
          search: { type: 'string', description: 'Optional city, district, or hall name filter.' },
          minCapacity: { type: 'integer', description: 'Minimum guest capacity.' },
          amenities: {
            type: 'array',
            items: { type: 'string' },
            description: 'Optional amenity keywords like Parking, Wheelchair, Stage.',
          },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'check_availability',
      description:
        'Check real Supabase schedule availability for a specific hall and date (YYYY-MM-DD) and optional startTime/endTime (HH:MM). Never invent availability.',
      parameters: {
        type: 'object',
        properties: {
          hallId: { type: 'string' },
          hallQuery: { type: 'string', description: 'Hall name or city if hallId is unknown.' },
          date: { type: 'string', description: 'Event date in YYYY-MM-DD format.' },
          startTime: { type: 'string', description: 'Optional start time in HH:MM 24h format.' },
          endTime: { type: 'string', description: 'Optional end time in HH:MM 24h format.' },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_my_bookings',
      description:
        'Retrieve only the currently signed-in user booking requests and statuses from Supabase.',
      parameters: {
        type: 'object',
        properties: {},
      },
    },
  },
] as const;

interface OpenAIChatCompletionResponse {
  choices?: Array<{
    message?: {
      content?: string | null;
      tool_calls?: Array<{
        id: string;
        type: 'function';
        function: {
          name: string;
          arguments: string;
        };
      }>;
    };
  }>;
}

export async function runOpenAIAssistantChat(params: {
  message: string;
  context?: ServerAssistantContext;
}): Promise<ServerAssistantChatResult | null> {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) return null;

  const model = process.env.OPENAI_MODEL?.trim() || 'gpt-4o-mini';
  const today = getAppTodayDateString();
  const contextNote = params.context?.selectedHall
    ? `Selected hall in context: ${params.context.selectedHall.name} (id: ${params.context.selectedHall.id})${
        params.context.date ? `, date: ${params.context.date}` : ''
      }.`
    : 'No hall selected in context yet.';

  const systemPrompt = [
    'You are Hall Assistant for CivicSpaces, a municipal community hall booking system.',
    `Today's date is ${today} (${APP_TIMEZONE_LABEL}). Resolve relative dates like "today", "tomorrow", or "next Sunday" to YYYY-MM-DD.`,
    `Booking rules: Visitors can browse halls without signing in, but must sign in (/login) or register (/signup) before submitting a booking request. New requests start as PENDING and do not lock a hall slot until an administrator approves them (APPROVED). Only APPROVED bookings and active maintenance windows block slots. Advance bookings are allowed up to ${MAX_ADVANCE_BOOKING_DAYS} days ahead.`,
    'Always call the provided tools for hall searches, availability checks, and user booking status—never invent halls, availability, prices, or booking statuses.',
    'If a user asks for availability without a hall or date, call check_availability or ask clearly for the missing hall or date.',
    'Keep replies concise, helpful, and grounded in tool outputs.',
    contextNote,
  ].join(' ');

  const messages: Array<Record<string, unknown>> = [
    { role: 'system', content: systemPrompt },
    { role: 'user', content: params.message },
  ];

  let collectedHalls: AssistantHallCard[] | undefined;
  let collectedBookings: AssistantBookingCard[] | undefined;
  let datePickerHall: AssistantHallCard | undefined;
  let links: ChatActionLink[] | undefined;
  let nextContext: ServerAssistantContext = { ...(params.context || {}) };

  try {
    const firstRes = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model,
        temperature: 0.2,
        max_tokens: 450,
        messages,
        tools: OPENAI_TOOLS,
        tool_choice: 'auto',
      }),
      signal: AbortSignal.timeout(10000),
    });

    if (!firstRes.ok) {
      return null;
    }

    const firstData = (await firstRes.json()) as OpenAIChatCompletionResponse;
    const firstMsg = firstData.choices?.[0]?.message;
    if (!firstMsg) return null;

    const toolCalls = firstMsg.tool_calls;
    if (!toolCalls || toolCalls.length === 0) {
      if (!firstMsg.content?.trim()) return null;
      return {
        text: firstMsg.content.trim(),
        links: [
          { label: 'Browse Halls', href: '/halls' },
          { label: 'How It Works', href: '/how-it-works' },
        ],
        nextContext,
        provider: 'openai',
      };
    }

    messages.push({
      role: 'assistant',
      content: firstMsg.content || null,
      tool_calls: toolCalls,
    });

    for (const call of toolCalls.slice(0, 4)) {
      let args: Record<string, unknown> = {};
      try {
        args = JSON.parse(call.function.arguments || '{}') as Record<string, unknown>;
      } catch {
        args = {};
      }

      let toolOutput: unknown = { error: 'Unknown tool' };

      if (call.function.name === 'recommend_halls') {
        const res = await executeRecommendHallsTool({
          expectedAttendance:
            typeof args.expectedAttendance === 'number' ? args.expectedAttendance : undefined,
          date: typeof args.date === 'string' ? args.date : undefined,
          startTime: typeof args.startTime === 'string' ? args.startTime : undefined,
          endTime: typeof args.endTime === 'string' ? args.endTime : undefined,
          requiredAmenities: Array.isArray(args.requiredAmenities)
            ? args.requiredAmenities.filter((a): a is string => typeof a === 'string')
            : undefined,
          preferredLocation:
            typeof args.preferredLocation === 'string' ? args.preferredLocation : undefined,
          budgetInr: typeof args.budgetInr === 'number' ? args.budgetInr : undefined,
        });
        collectedHalls = res.halls;
        if (res.halls[0]) {
          nextContext = { selectedHall: res.halls[0], pendingIntent: null };
        }
        links = [{ label: 'Open Hall Recommender', href: '/halls#hall-recommender' }];
        toolOutput = res;
      } else if (call.function.name === 'search_halls') {
        const res = await executeSearchHallsTool({
          search: typeof args.search === 'string' ? args.search : undefined,
          minCapacity: typeof args.minCapacity === 'number' ? args.minCapacity : undefined,
          amenities: Array.isArray(args.amenities)
            ? args.amenities.filter((a): a is string => typeof a === 'string')
            : undefined,
        });
        collectedHalls = res.halls;
        if (res.halls[0]) {
          nextContext = { selectedHall: res.halls[0], pendingIntent: null };
        }
        links = [{ label: 'Browse Full Directory', href: '/halls' }];
        toolOutput = res;
      } else if (call.function.name === 'check_availability') {
        const res = await executeCheckAvailabilityTool({
          hallId:
            typeof args.hallId === 'string'
              ? args.hallId
              : !args.hallQuery && params.context?.selectedHall
              ? params.context.selectedHall.id
              : undefined,
          hallQuery: typeof args.hallQuery === 'string' ? args.hallQuery : undefined,
          date: typeof args.date === 'string' ? args.date : params.context?.date,
          startTime: typeof args.startTime === 'string' ? args.startTime : undefined,
          endTime: typeof args.endTime === 'string' ? args.endTime : undefined,
        });
        if (res.halls) collectedHalls = res.halls;
        if (res.hall) {
          collectedHalls = [res.hall];
          nextContext = {
            selectedHall: res.hall,
            date: res.date,
            pendingIntent: res.status === 'SLOT_CHECKED' ? null : 'availability',
          };
        }
        if (res.status === 'NEEDS_DATE' || res.status === 'PAST_DATE') {
          datePickerHall = res.hall;
        }
        toolOutput = res;
      } else if (call.function.name === 'get_my_bookings') {
        const res = await executeMyBookingsTool();
        if (res.requiresAuth) {
          links = [
            { label: 'Sign In', href: '/login?next=%2Fmy-requests' },
            { label: 'Track by Reference', href: '/track' },
          ];
        } else {
          collectedBookings = res.bookings;
          links = [{ label: 'Open My Requests', href: '/my-requests' }];
        }
        toolOutput = res;
      }

      messages.push({
        role: 'tool',
        tool_call_id: call.id,
        content: JSON.stringify(toolOutput),
      });
    }

    const secondRes = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model,
        temperature: 0.2,
        max_tokens: 450,
        messages,
      }),
      signal: AbortSignal.timeout(10000),
    });

    if (!secondRes.ok) return null;
    const secondData = (await secondRes.json()) as OpenAIChatCompletionResponse;
    const finalText = secondData.choices?.[0]?.message?.content?.trim();
    if (!finalText) return null;

    return {
      text: finalText,
      links,
      halls: collectedHalls,
      bookings: collectedBookings,
      datePickerHall,
      nextContext,
      provider: 'openai',
    };
  } catch {
    return null;
  }
}
