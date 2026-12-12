-- Waitlist entries for unavailable hall slots with limited-time claim window
CREATE TABLE IF NOT EXISTS public.booking_waitlist (
  id text PRIMARY KEY,
  hall_id text NOT NULL REFERENCES public.halls(id) ON DELETE CASCADE,
  hall_name text NOT NULL,
  user_id uuid,
  requester_name text NOT NULL,
  requester_email text NOT NULL,
  requester_phone text NOT NULL,
  booking_date text NOT NULL,
  start_time text NOT NULL,
  end_time text NOT NULL,
  status text NOT NULL CHECK (status IN ('WAITING', 'NOTIFIED', 'CONVERTED', 'EXPIRED', 'CANCELLED')),
  notified_at timestamptz,
  expires_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_booking_waitlist_hall_date
  ON public.booking_waitlist (hall_id, booking_date, status);

ALTER TABLE public.booking_waitlist ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins manage all waitlist entries" ON public.booking_waitlist;
CREATE POLICY "Admins manage all waitlist entries"
  ON public.booking_waitlist
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role = 'ADMIN'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role = 'ADMIN'
    )
  );

DROP POLICY IF EXISTS "Users view own waitlist entries" ON public.booking_waitlist;
CREATE POLICY "Users view own waitlist entries"
  ON public.booking_waitlist
  FOR SELECT
  USING (user_id = auth.uid());
