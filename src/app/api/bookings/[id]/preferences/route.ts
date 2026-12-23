import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getAdminSession } from '@/lib/auth/admin-auth';
import { createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured, rethrowNextControlFlowError } from '@/lib/supabase/config';
import { getBookingById } from '@/lib/services/booking-store';
import { updateBookingNotificationPreferences } from '@/lib/services/reminder-service';

const preferencesSchema = z.object({
  reminderEnabled: z.boolean().optional(),
  reminderLeadHours: z.coerce.number().int().min(1).max(168).nullable().optional(),
  preferredLanguage: z.enum(['en', 'hi', 'mr', 'kn']).optional(),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const booking = await getBookingById(id);
    if (!booking) {
      return NextResponse.json({ error: 'Booking not found.' }, { status: 404 });
    }

    let isAuthorized = false;
    let actorEmail = booking.requesterEmail;

    const adminSession = await getAdminSession();
    if (adminSession.isAuthenticated && adminSession.user) {
      isAuthorized = true;
      actorEmail = adminSession.user.email;
    } else if (isSupabaseConfigured()) {
      const supabase = await createClient();
      const { data: authData } = supabase
        ? await supabase.auth.getUser()
        : { data: { user: null } };
      const user = authData?.user;
      if (
        user &&
        ((booking.userId && user.id === booking.userId) ||
          (user.email && user.email.toLowerCase() === booking.requesterEmail.toLowerCase()))
      ) {
        isAuthorized = true;
        actorEmail = user.email || actorEmail;
      }
    }

    if (!isAuthorized) {
      return NextResponse.json({ error: 'Forbidden.' }, { status: 403 });
    }

    const body = await request.json().catch(() => ({}));
    const parsed = preferencesSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid notification preferences.' },
        { status: 422 }
      );
    }

    const preferences = await updateBookingNotificationPreferences(
      booking,
      parsed.data,
      actorEmail
    );

    return NextResponse.json({ success: true, preferences });
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    console.error('Update booking preferences error:', err);
    return NextResponse.json(
      { error: 'Failed to update notification preferences.' },
      { status: 500 }
    );
  }
}
