import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { submitVisitorModificationRequest } from '@/lib/services/booking-store';
import { sendStaffModificationAlertEmail } from '@/lib/services/email-service';
import { DatabaseSetupError } from '@/lib/services/hall-service';
import { rethrowNextControlFlowError } from '@/lib/supabase/config';

const visitorModificationSchema = z.object({
  referenceNumber: z.string().trim().min(4, 'Reference number is required'),
  requesterEmail: z.string().trim().email('Please enter the email address used for this booking'),
  requestType: z.enum(['CHANGE', 'CANCELLATION']),
  reason: z.string().trim().min(5, 'Please provide a brief reason (at least 5 characters)').max(500),
  requestedChanges: z.string().trim().max(500).optional(),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const parsed = visitorModificationSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message || 'Invalid modification request.',
          issues: parsed.error.issues,
        },
        { status: 422 }
      );
    }

    const { referenceNumber, requesterEmail, requestType, reason, requestedChanges } = parsed.data;
    if (requestType === 'CHANGE' && (!requestedChanges || requestedChanges.trim().length < 5)) {
      return NextResponse.json(
        { error: 'Please describe the requested changes (e.g. new date, time, or guest count).' },
        { status: 422 }
      );
    }

    const result = await submitVisitorModificationRequest({
      referenceNumber,
      requesterEmail,
      requestType,
      reason,
      requestedChanges,
    });

    if (!result.success || !result.booking) {
      return NextResponse.json(
        { error: result.error || 'Unable to submit modification request.' },
        { status: result.statusCode || 400 }
      );
    }

    const staffAlert = await sendStaffModificationAlertEmail({
      requestType,
      booking: result.booking,
      reason,
      requestedChanges,
    });

    return NextResponse.json({
      success: true,
      staffNotified: staffAlert.sent,
      message:
        requestType === 'CANCELLATION' && result.booking.status === 'APPROVED'
          ? 'Cancellation request recorded and staff notified. Your approved time slot will remain reserved until staff confirm the cancellation.'
          : requestType === 'CANCELLATION'
          ? 'Cancellation request recorded and staff notified.'
          : 'Change request recorded and staff notified. Your original booking details remain unchanged until staff review.',
    });
  } catch (error: unknown) {
    rethrowNextControlFlowError(error);
    if (error instanceof DatabaseSetupError) {
      return NextResponse.json(
        { error: 'Database unavailable.', details: error.message },
        { status: 503 }
      );
    }
    console.error('Visitor modification request error:', error);
    return NextResponse.json(
      { error: 'Failed to submit modification request.' },
      { status: 500 }
    );
  }
}
