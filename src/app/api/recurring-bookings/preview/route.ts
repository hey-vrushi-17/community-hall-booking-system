import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { previewRecurringSchedule } from '@/lib/services/recurring-booking-store';
import { rethrowNextControlFlowError } from '@/lib/supabase/config';

const previewSchema = z.object({
  hallId: z.string().min(1),
  frequency: z.enum(['WEEKLY', 'BIWEEKLY', 'MONTHLY']),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/),
  endTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/),
  occurrences: z.coerce.number().int().min(2).max(24),
  excludedDates: z.array(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).optional().default([]),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const parsed = previewSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid recurring schedule parameters.' },
        { status: 422 }
      );
    }

    const preview = await previewRecurringSchedule(parsed.data);
    return NextResponse.json({ success: true, preview }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    const message = err instanceof Error ? err.message : 'Failed to preview recurring schedule.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
