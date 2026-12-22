-- ==============================================================================
-- In-App Notification Center with Deduplication & Row Level Security
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.in_app_notifications (
  id TEXT PRIMARY KEY,
  event_key TEXT UNIQUE NOT NULL,
  recipient_user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  recipient_role TEXT NOT NULL DEFAULT 'CITIZEN' CHECK (recipient_role IN ('CITIZEN', 'ADMIN')),
  notification_type TEXT NOT NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  link_href TEXT NOT NULL,
  booking_id TEXT,
  reference_number TEXT,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_in_app_notifications_user
  ON public.in_app_notifications (recipient_user_id, is_read, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_in_app_notifications_role
  ON public.in_app_notifications (recipient_role, is_read, created_at DESC);

ALTER TABLE public.in_app_notifications ENABLE ROW LEVEL SECURITY;

-- Citizens can view only their own notifications
DROP POLICY IF EXISTS "Users can view their own notifications" ON public.in_app_notifications;
CREATE POLICY "Users can view their own notifications"
  ON public.in_app_notifications
  FOR SELECT
  TO authenticated
  USING (recipient_user_id = auth.uid());

-- Citizens can mark only their own notifications as read
DROP POLICY IF EXISTS "Users can update their own notifications" ON public.in_app_notifications;
CREATE POLICY "Users can update their own notifications"
  ON public.in_app_notifications
  FOR UPDATE
  TO authenticated
  USING (recipient_user_id = auth.uid())
  WITH CHECK (recipient_user_id = auth.uid());

-- Admins and staff can view admin-scoped notifications
DROP POLICY IF EXISTS "Staff can view admin notifications" ON public.in_app_notifications;
CREATE POLICY "Staff can view admin notifications"
  ON public.in_app_notifications
  FOR SELECT
  TO authenticated
  USING (
    recipient_role = 'ADMIN'
    AND EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role IN ('ADMIN', 'STAFF')
    )
  );

-- Admins and staff can mark admin-scoped notifications as read
DROP POLICY IF EXISTS "Staff can update admin notifications" ON public.in_app_notifications;
CREATE POLICY "Staff can update admin notifications"
  ON public.in_app_notifications
  FOR UPDATE
  TO authenticated
  USING (
    recipient_role = 'ADMIN'
    AND EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role IN ('ADMIN', 'STAFF')
    )
  )
  WITH CHECK (
    recipient_role = 'ADMIN'
    AND EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role IN ('ADMIN', 'STAFF')
    )
  );

-- Only trusted server-side service_role inserts notifications
DROP POLICY IF EXISTS "Service role manages notifications" ON public.in_app_notifications;
CREATE POLICY "Service role manages notifications"
  ON public.in_app_notifications
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);
