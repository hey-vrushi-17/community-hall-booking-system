-- ==============================================================================
-- Smart Waitlist Enhancements: Attendance, Duplicate Prevention & User RLS
-- ==============================================================================

ALTER TABLE public.booking_waitlist
  ADD COLUMN IF NOT EXISTS expected_attendees INTEGER CHECK (expected_attendees IS NULL OR expected_attendees > 0);

-- Prevent duplicate active (WAITING or NOTIFIED) waitlist entries for the same slot and email
CREATE UNIQUE INDEX IF NOT EXISTS idx_booking_waitlist_no_duplicate_active
  ON public.booking_waitlist (hall_id, booking_date, start_time, end_time, lower(requester_email))
  WHERE status IN ('WAITING', 'NOTIFIED');

-- Allow authenticated users to insert their own waitlist entries
DROP POLICY IF EXISTS "Users insert own waitlist entries" ON public.booking_waitlist;
CREATE POLICY "Users insert own waitlist entries"
  ON public.booking_waitlist
  FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

-- Allow authenticated users to update (leave/cancel) their own waitlist entries
DROP POLICY IF EXISTS "Users update own waitlist entries" ON public.booking_waitlist;
CREATE POLICY "Users update own waitlist entries"
  ON public.booking_waitlist
  FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- Expand admin/staff policy to include STAFF role as well as ADMIN
DROP POLICY IF EXISTS "Admins manage all waitlist entries" ON public.booking_waitlist;
CREATE POLICY "Admins manage all waitlist entries"
  ON public.booking_waitlist
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role IN ('ADMIN', 'STAFF')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role IN ('ADMIN', 'STAFF')
    )
  );
