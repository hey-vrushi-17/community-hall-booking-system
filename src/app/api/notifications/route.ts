import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getAdminSession } from '@/lib/auth/admin-auth';
import { createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured, rethrowNextControlFlowError } from '@/lib/supabase/config';
import {
  listAdminNotifications,
  listCitizenNotifications,
  markAllNotificationsAsRead,
  markNotificationAsRead,
} from '@/lib/services/in-app-notification-service';

const patchSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('MARK_READ'),
    id: z.string().trim().min(1),
    scope: z.enum(['citizen', 'admin']).default('citizen'),
  }),
  z.object({
    action: z.literal('MARK_ALL_READ'),
    scope: z.enum(['citizen', 'admin']).default('citizen'),
  }),
]);

export async function GET(request: NextRequest) {
  try {
    const scopeParam = new URL(request.url).searchParams.get('scope');

    if (scopeParam === 'admin') {
      const adminSession = await getAdminSession();
      if (!adminSession.isAuthenticated || !adminSession.user) {
        return NextResponse.json({ error: 'Unauthorized.' }, { status: 403 });
      }
      const notifications = await listAdminNotifications();
      const unreadCount = notifications.filter((n) => !n.isRead).length;
      return NextResponse.json(
        { notifications, unreadCount, scope: 'admin' },
        { headers: { 'Cache-Control': 'no-store' } }
      );
    }

    if (!isSupabaseConfigured()) {
      return NextResponse.json(
        { notifications: [], unreadCount: 0, scope: 'citizen' },
        { headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const supabase = await createClient();
    const { data: authData } = supabase
      ? await supabase.auth.getUser()
      : { data: { user: null } };

    if (!authData?.user?.id) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    }

    const notifications = await listCitizenNotifications(authData.user.id);
    const unreadCount = notifications.filter((n) => !n.isRead).length;

    return NextResponse.json(
      { notifications, unreadCount, scope: 'citizen' },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    console.error('Notifications GET error:', err);
    return NextResponse.json({ error: 'Failed to load notifications.' }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid notification action.' }, { status: 400 });
    }

    const payload = parsed.data;
    if (payload.scope === 'admin') {
      const adminSession = await getAdminSession();
      if (!adminSession.isAuthenticated || !adminSession.user) {
        return NextResponse.json({ error: 'Unauthorized.' }, { status: 403 });
      }
      if (payload.action === 'MARK_READ') {
        await markNotificationAsRead({ notificationId: payload.id, scope: 'admin' });
      } else {
        await markAllNotificationsAsRead({ scope: 'admin' });
      }
      return NextResponse.json({ success: true });
    }

    if (!isSupabaseConfigured()) {
      return NextResponse.json({ success: true });
    }

    const supabase = await createClient();
    const { data: authData } = supabase
      ? await supabase.auth.getUser()
      : { data: { user: null } };

    if (!authData?.user?.id) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    }

    if (payload.action === 'MARK_READ') {
      await markNotificationAsRead({
        notificationId: payload.id,
        scope: 'citizen',
        userId: authData.user.id,
      });
    } else {
      await markAllNotificationsAsRead({
        scope: 'citizen',
        userId: authData.user.id,
      });
    }

    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    console.error('Notifications PATCH error:', err);
    return NextResponse.json({ error: 'Failed to update notifications.' }, { status: 500 });
  }
}
