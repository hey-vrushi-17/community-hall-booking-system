import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getAdminSession } from '@/lib/auth/admin-auth';
import { getBookingById } from '@/lib/services/booking-store';
import { getDepositTrackingSummary, recordDepositReturn } from '@/lib/services/deposit-service';
import { rethrowNextControlFlowError } from '@/lib/supabase/config';

const depositReturnSchema = z.object({
  returnedAmount: z.coerce.number().min(0, 'Returned amount cannot be negative'),
  returnMethod: z.enum(['STRIPE_REFUND', 'BANK_TRANSFER', 'CASH_DESK']).default('BANK_TRANSFER'),
  referenceCode: z.string().trim().max(120).optional(),
  notes: z.string().trim().max(500).optional(),
});

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getAdminSession();
    if (!session.isAuthenticated || !session.user) {
      return NextResponse.json(
        { error: 'Unauthorized: Administrator or Staff permissions required.' },
        { status: 403 }
      );
    }

    const { id } = await context.params;
    const booking = await getBookingById(id);
    if (!booking) {
      return NextResponse.json({ error: 'Booking not found.' }, { status: 404 });
    }

    const summary = await getDepositTrackingSummary(booking);
    return NextResponse.json({ summary }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    return NextResponse.json({ error: 'Failed to load deposit summary.' }, { status: 500 });
  }
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getAdminSession();
    if (!session.isAuthenticated || !session.user) {
      return NextResponse.json(
        { error: 'Unauthorized: Administrator or Staff permissions required.' },
        { status: 403 }
      );
    }

    const { id } = await context.params;
    const body = await request.json().catch(() => ({}));
    const parsed = depositReturnSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid deposit return payload.' },
        { status: 422 }
      );
    }

    const result = await recordDepositReturn({
      bookingId: id,
      returnedAmount: parsed.data.returnedAmount,
      returnMethod: parsed.data.returnMethod,
      referenceCode: parsed.data.referenceCode,
      notes: parsed.data.notes,
      actorEmail: session.user.email,
    });

    if (!result.success) {
      return NextResponse.json(
        { error: result.error || 'Unable to record deposit return.' },
        { status: result.statusCode || 400 }
      );
    }

    return NextResponse.json({
      success: true,
      record: result.record,
      summary: result.summary,
      message: `Deposit return recorded for ${result.record?.bookingReference} (₹${result.record?.returnedAmount.toLocaleString('en-IN')} returned, ₹${result.record?.deductionAmount.toLocaleString('en-IN')} deducted).`,
    });
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    return NextResponse.json(
      { error: 'Unexpected error while recording deposit return.' },
      { status: 500 }
    );
  }
}
