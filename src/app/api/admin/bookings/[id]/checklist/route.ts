import { NextRequest, NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/auth/admin-auth';
import { getBookingById } from '@/lib/services/booking-store';
import { rethrowNextControlFlowError } from '@/lib/supabase/config';
import {
  addCustomChecklistItem,
  ChecklistAddItemSchema,
  ChecklistUpdateSchema,
  computeChecklistSummary,
  getOrInitChecklistForBooking,
  updateChecklistItem,
} from '@/lib/services/operational-checklist-service';

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getAdminSession();
    if (!session.isAuthenticated || !session.user) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 403 });
    }

    const { id } = await context.params;
    const booking = await getBookingById(id);
    if (!booking) {
      return NextResponse.json({ error: 'Booking not found.' }, { status: 404 });
    }

    if (booking.status !== 'APPROVED') {
      return NextResponse.json(
        { error: 'Operational checklists are available only for approved bookings.' },
        { status: 409 }
      );
    }

    const items = await getOrInitChecklistForBooking(booking);
    const summary = computeChecklistSummary(items);

    return NextResponse.json(
      { booking, items, summary },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    console.error('Get operational checklist error:', err);
    return NextResponse.json(
      { error: 'Failed to retrieve operational checklist.' },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getAdminSession();
    if (!session.isAuthenticated || !session.user) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 403 });
    }

    const { id } = await context.params;
    const booking = await getBookingById(id);
    if (!booking) {
      return NextResponse.json({ error: 'Booking not found.' }, { status: 404 });
    }

    const body = await request.json();
    const parsed = ChecklistUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid checklist update.' },
        { status: 422 }
      );
    }

    const updated = await updateChecklistItem(
      booking,
      parsed.data.itemId,
      {
        isCompleted: parsed.data.isCompleted,
        hasIssue: parsed.data.hasIssue,
        issueNotes: parsed.data.issueNotes,
      },
      { id: session.user.id, email: session.user.email }
    );

    if (!updated) {
      return NextResponse.json({ error: 'Checklist item not found.' }, { status: 404 });
    }

    const items = await getOrInitChecklistForBooking(booking);
    const summary = computeChecklistSummary(items);

    return NextResponse.json({ success: true, item: updated, items, summary });
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    console.error('Update operational checklist error:', err);
    return NextResponse.json(
      { error: 'Failed to update operational checklist item.' },
      { status: 500 }
    );
  }
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getAdminSession();
    if (!session.isAuthenticated || !session.user) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 403 });
    }

    const { id } = await context.params;
    const booking = await getBookingById(id);
    if (!booking) {
      return NextResponse.json({ error: 'Booking not found.' }, { status: 404 });
    }

    if (booking.status !== 'APPROVED') {
      return NextResponse.json(
        { error: 'Operational checklists are available only for approved bookings.' },
        { status: 409 }
      );
    }

    const body = await request.json();
    const parsed = ChecklistAddItemSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid checklist task.' },
        { status: 422 }
      );
    }

    const item = await addCustomChecklistItem(booking, parsed.data, {
      id: session.user.id,
      email: session.user.email,
    });
    const items = await getOrInitChecklistForBooking(booking);
    const summary = computeChecklistSummary(items);

    return NextResponse.json({ success: true, item, items, summary }, { status: 201 });
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    console.error('Add operational checklist item error:', err);
    return NextResponse.json(
      { error: 'Failed to add checklist item.' },
      { status: 500 }
    );
  }
}
