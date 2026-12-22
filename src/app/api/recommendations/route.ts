import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { recommendHalls } from '@/lib/services/hall-recommendation-service';
import { rethrowNextControlFlowError } from '@/lib/supabase/config';

const requestSchema = z.object({
  expectedAttendance: z.coerce.number().int().min(1).max(10000).optional(),
  date: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD')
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

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const parsed = requestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid recommendation criteria.' },
        { status: 422 }
      );
    }

    if (
      parsed.data.startTime &&
      parsed.data.endTime &&
      parsed.data.endTime <= parsed.data.startTime
    ) {
      return NextResponse.json(
        { error: 'End time must be after start time.' },
        { status: 422 }
      );
    }

    const result = await recommendHalls(parsed.data);
    return NextResponse.json(result, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    console.error('Hall recommendation error:', err);
    return NextResponse.json(
      { error: 'Unable to compute hall recommendations.' },
      { status: 500 }
    );
  }
}
