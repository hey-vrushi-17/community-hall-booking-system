import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { isSupabaseConfigured, rethrowNextControlFlowError } from '@/lib/supabase/config';
import { createClient } from '@/lib/supabase/server';
import {
  listCancellationRequests,
  submitCancellationRequest,
} from '@/lib/services/cancellation-request-store';
import { createInAppNotification } from '@/lib/services/in-app-notification-service';
import { getSystemSettings } from '@/lib/services/settings-store';

const createSchema = z.object({
  bookingId: z.string().trim().min(1),
  reason: z
    .string()
    .trim()
    .min(5, 'Please provide a brief reason (at least 5 characters).')
    .max(500),
});

export async function GET() {
  try {
    if (!isSupabaseConfigured()) {
      return NextResponse.json({ requests: [], cancellationWindowHours: 48 });
    }
    const supabase = await createClient();
    const {
      data: { user },
    } = supabase ? await supabase.auth.getUser() : { data: { user: null } };

    if (!user) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    }

    const [requests, settings] = await Promise.all([
      listCancellationRequests({ userId: user.id }),
      getSystemSettings(),
    ]);

    return NextResponse.json(
      {
        requests,
        cancellationWindowHours: settings.cancellationWindowHours,
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    return NextResponse.json({ error: 'Failed to load cancellation requests.' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    if (!isSupabaseConfigured()) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    }
    const supabase = await createClient();
    const {
      data: { user },
    } = supabase ? await supabase.auth.getUser() : { data: { user: null } };

    if (!user || !user.email) {
      return NextResponse.json({ error: 'Please sign in to submit a cancellation request.' }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid cancellation request.' },
        { status: 422 }
      );
    }

    const result = await submitCancellationRequest({
      bookingId: parsed.data.bookingId,
      userId: user.id,
      requesterEmail: user.email,
      reason: parsed.data.reason,
    });

    if (!result.success || !result.request) {
      return NextResponse.json(
        { error: result.error || 'Unable to submit cancellation request.' },
        { status: result.statusCode || 400 }
      );
    }

    await createInAppNotification({
      eventKey: `cancellation:${result.request.id}:ADMIN_REQUESTED`,
      recipientUserId: null,
      recipientRole: 'ADMIN',
      notificationType: 'ADMIN_NEW_BOOKING_REQUEST',
      title: 'Cancellation Request Submitted',
      message: `${result.request.bookingReference} (${result.request.hallName}) requested cancellation (${result.request.requestReference}).`,
      linkHref: '/admin/queue',
      bookingId: result.request.bookingId,
      referenceNumber: result.request.bookingReference,
    }).catch(() => undefined);

    return NextResponse.json(
      {
        success: true,
        request: result.request,
        message: `Cancellation request ${result.request.requestReference} submitted for administrator review. Your reservation remains active until approved.`,
      },
      { status: 201 }
    );
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    return NextResponse.json({ error: 'Failed to submit cancellation request.' }, { status: 500 });
  }
}
