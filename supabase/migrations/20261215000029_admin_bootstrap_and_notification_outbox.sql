-- ==============================================================================
-- CivicSpaces Community Hall Booking & Management System
-- Migration 29: Secure Initial Admin Bootstrap & Idempotent Notification Outbox
-- ==============================================================================

-- 1. Idempotent, restricted bootstrap function for initial administrator
--    Grants 'ADMIN' role ONLY to the verified Supabase Auth user matching vrushijain1008@gmail.com.
--    Safe to run multiple times. Never callable by anon or authenticated clients.
CREATE OR REPLACE FUNCTION public.bootstrap_initial_admin()
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_user_id UUID;
  v_full_name TEXT;
BEGIN
  SELECT id, COALESCE(NULLIF(TRIM(raw_user_meta_data->>'full_name'), ''), email)
  INTO v_user_id, v_full_name
  FROM auth.users
  WHERE lower(email) = 'vrushijain1008@gmail.com'
    AND email_confirmed_at IS NOT NULL
  LIMIT 1;

  IF v_user_id IS NULL THEN
    RETURN FALSE;
  END IF;

  INSERT INTO public.profiles (id, role, full_name, updated_at)
  VALUES (v_user_id, 'ADMIN', v_full_name, NOW())
  ON CONFLICT (id) DO UPDATE
  SET role = 'ADMIN',
      updated_at = NOW();

  RETURN TRUE;
END;
$$;

REVOKE ALL ON FUNCTION public.bootstrap_initial_admin() FROM PUBLIC, anon, authenticated;

-- Execute once during migration (safe no-op if user is not yet created/verified in auth.users)
SELECT public.bootstrap_initial_admin();

-- 2. Idempotent Notification Outbox Table
--    Prevents duplicate emails on retries and tracks delivery status safely.
CREATE TABLE IF NOT EXISTS public.notification_outbox (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  event_key TEXT UNIQUE NOT NULL,
  event_type TEXT NOT NULL,
  booking_id TEXT REFERENCES public.bookings(id) ON DELETE CASCADE,
  recipient_email TEXT NOT NULL,
  reply_to_email TEXT,
  subject TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'SENT', 'FAILED')),
  attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  provider TEXT,
  last_error TEXT,
  sent_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notification_outbox_booking
  ON public.notification_outbox(booking_id, status);

ALTER TABLE public.notification_outbox ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Staff and admins can manage notification outbox" ON public.notification_outbox;
CREATE POLICY "Staff and admins can manage notification outbox"
  ON public.notification_outbox FOR ALL
  USING (public.is_admin_or_staff())
  WITH CHECK (public.is_admin_or_staff());
