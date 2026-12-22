import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { DatabaseSetupError } from '@/lib/services/hall-service';
import { rethrowNextControlFlowError } from '@/lib/supabase/config';
import {
  executeCheckAvailabilityTool,
  executeMyBookingsTool,
  executeRecommendHallsTool,
  executeSearchHallsTool,
} from '@/lib/chat/assistant-server-tools';
import {
  checkAssistantRateLimit,
  runOpenAIAssistantChat,
} from '@/lib/chat/openai-assistant';
import { generateRuleBasedReply } from '@/lib/chat/hall-assistant-engine';

const searchHallsPayloadSchema = z.object({
  action: z.literal('search_halls'),
  search: z.string().trim().max(120).optional(),
  minCapacity: z.coerce.number().int().min(1).max(10000).optional(),
  amenities: z.array(z.string().trim().max(80)).max(5).optional(),
});

const checkAvailabilityPayloadSchema = z.object({
  action: z.literal('check_availability'),
  hallId: z.string().trim().max(120).optional(),
  hallQuery: z.string().trim().max(120).optional(),
  date: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format')
    .optional(),
  startTime: z
    .string()
    .trim()
    .regex(/^([01]\d|2[0-3]):([0-5]\d)$/, 'Start time must be HH:MM')
    .optional(),
  endTime: z
    .string()
    .trim()
    .regex(/^([01]\d|2[0-3]):([0-5]\d)$/, 'End time must be HH:MM')
    .optional(),
});

const myBookingsPayloadSchema = z.object({
  action: z.literal('my_bookings'),
});

const chatPayloadSchema = z.object({
  action: z.literal('chat'),
  message: z.string().trim().min(1, 'Message is required').max(400),
  context: z
    .object({
      selectedHall: z
        .object({
          id: z.string(),
          slug: z.string(),
          name: z.string(),
          capacity: z.number(),
          location: z.string(),
          detailsHref: z.string(),
        })
        .nullable()
        .optional(),
      pendingIntent: z.enum(['availability']).nullable().optional(),
      date: z.string().optional(),
    })
    .optional(),
});

const recommendHallsPayloadSchema = z.object({
  action: z.literal('recommend_halls'),
  expectedAttendance: z.coerce.number().int().min(1).max(10000).optional(),
  date: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format')
    .optional(),
  startTime: z
    .string()
    .trim()
    .regex(/^([01]\d|2[0-3]):([0-5]\d)$/, 'Start time must be HH:MM')
    .optional(),
  endTime: z
    .string()
    .trim()
    .regex(/^([01]\d|2[0-3]):([0-5]\d)$/, 'End time must be HH:MM')
    .optional(),
  requiredAmenities: z.array(z.string().trim().max(60)).max(10).optional(),
  preferredLocation: z.string().trim().max(100).optional(),
  budgetInr: z.coerce.number().min(0).max(10000000).optional(),
});

const assistantRequestSchema = z.discriminatedUnion('action', [
  searchHallsPayloadSchema,
  checkAvailabilityPayloadSchema,
  recommendHallsPayloadSchema,
  myBookingsPayloadSchema,
  chatPayloadSchema,
]);

function getClientRateKey(request: NextRequest): string {
  const forwarded = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  return forwarded || 'local-client';
}

export async function POST(request: NextRequest) {
  try {
    const rate = checkAssistantRateLimit(getClientRateKey(request));
    if (!rate.allowed) {
      return NextResponse.json(
        {
          error: `Too many requests. Please wait ${rate.retryAfterSeconds}s before trying again.`,
        },
        {
          status: 429,
          headers: { 'Retry-After': String(rate.retryAfterSeconds) },
        }
      );
    }

    const rawBody = await request.json().catch(() => ({}));
    const parsed = assistantRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid assistant request.', issues: parsed.error.issues },
        { status: 400 }
      );
    }

    const payload = parsed.data;

    if (payload.action === 'search_halls') {
      const result = await executeSearchHallsTool(payload);
      return NextResponse.json({ action: 'search_halls', ...result });
    }

    if (payload.action === 'check_availability') {
      const result = await executeCheckAvailabilityTool(payload);
      return NextResponse.json({ action: 'check_availability', ...result });
    }

    if (payload.action === 'recommend_halls') {
      const result = await executeRecommendHallsTool(payload);
      return NextResponse.json({ action: 'recommend_halls', ...result });
    }

    if (payload.action === 'my_bookings') {
      const result = await executeMyBookingsTool();
      if (result.requiresAuth) {
        return NextResponse.json(
          { action: 'my_bookings', requiresAuth: true, error: result.error },
          { status: 401 }
        );
      }
      return NextResponse.json({ action: 'my_bookings', bookings: result.bookings });
    }

    // action === 'chat': Try optional server-only OpenAI first, fall back to rule-based engine
    const aiResult = await runOpenAIAssistantChat({
      message: payload.message,
      context: payload.context,
    });

    if (aiResult) {
      return NextResponse.json(aiResult);
    }

    if (/\b(recommend|suggest|best hall|ideal hall|suit(?:able)? hall)\b/i.test(payload.message)) {
      const guestsMatch = payload.message.match(/\b(\d{1,4})\s*(?:people|guests|attendees|pax)\b/i);
      const dateMatch = payload.message.match(/\b(\d{4}-\d{2}-\d{2})\b/);
      const timeMatch = payload.message.match(/\b([01]?\d|2[0-3]):([0-5]\d)\s*(?:-|to|–)\s*([01]?\d|2[0-3]):([0-5]\d)\b/i);
      const budgetMatch = payload.message.match(/(?:under|budget|max|rs\.?|₹)\s*(\d{3,7})/i);

      const expectedAttendance = guestsMatch ? Number(guestsMatch[1]) : undefined;
      const date = dateMatch ? dateMatch[1] : undefined;
      const startTime = timeMatch ? `${timeMatch[1].padStart(2, '0')}:${timeMatch[2]}` : undefined;
      const endTime = timeMatch ? `${timeMatch[3].padStart(2, '0')}:${timeMatch[4]}` : undefined;
      const budgetInr = budgetMatch ? Number(budgetMatch[1]) : undefined;

      const amenityKeywords = ['parking', 'wheelchair', 'stage', 'air-conditioned', 'ac', 'projector', 'audio', 'kitchen'];
      const requiredAmenities = amenityKeywords.filter((kw) =>
        payload.message.toLowerCase().includes(kw)
      );

      const recResult = await executeRecommendHallsTool({
        expectedAttendance,
        date,
        startTime,
        endTime,
        budgetInr,
        requiredAmenities: requiredAmenities.length > 0 ? requiredAmenities : undefined,
      });

      const introText = recResult.missingPrompt
        ? `${recResult.missingPrompt}\n\nBased on what you've shared so far, here are the top matching halls (you can also use the full Hall Recommender to filter by all criteria):`
        : recResult.halls.length > 0
        ? `Here are the top ${recResult.halls.length} recommended halls scored on live availability, capacity fit, amenities, location, and estimated cost:`
        : 'No halls matched all of those criteria with live availability. Try adjusting your date, time, attendance, or budget in the Hall Recommender.';

      return NextResponse.json({
        text: introText,
        halls: recResult.halls,
        links: [{ label: 'Open Hall Recommender', href: '/halls#hall-recommender' }],
        provider: 'rule_based',
      });
    }

    const fallback = await generateRuleBasedReply(payload.message, payload.context || {}, {
      searchHalls: executeSearchHallsTool,
      checkAvailability: executeCheckAvailabilityTool,
      getMyBookings: executeMyBookingsTool,
    });

    return NextResponse.json({
      ...fallback,
      provider: 'rule_based',
    });
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    if (err instanceof DatabaseSetupError) {
      return NextResponse.json(
        { error: 'The hall database is temporarily unavailable. Please try again shortly.' },
        { status: 503 }
      );
    }
    console.error('Assistant API error:', err);
    return NextResponse.json(
      { error: 'Unable to process your assistant request right now.' },
      { status: 500 }
    );
  }
}
