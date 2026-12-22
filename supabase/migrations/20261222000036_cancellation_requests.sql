-- ==============================================================================
-- Booking Cancellation Requests (with RLS & Admin Review Workflow)
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.booking_cancellation_requests (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  request_reference TEXT NOT NULL UNIQUE,
  booking_id UUID NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
  booking_reference TEXT NOT NULL,
  hall_id UUID NOT NULL REFERENCES public.halls(id) ON DELETE CASCADE,
  hall_name TEXT NOT NULL,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  requester_name TEXT NOT NULL,
  requester_email TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
  reason TEXT NOT NULL,
  within_cancellation_window BOOLEAN NOT NULL DEFAULT TRUE,
  cancellation_window_hours INTEGER NOT NULL DEFAULT 48,
  decision_notes TEXT,
  decided_by TEXT,
  decided_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_cancellation_requests_booking
  ON public.booking_cancellation_requests(booking_id);

CREATE INDEX IF NOT EXISTS idx_cancellation_requests_user
  ON public.booking_cancellation_requests(user_id);

CREATE INDEX IF NOT EXISTS idx_cancellation_requests_status
  ON public.booking_cancellation_requests(status);

ALTER TABLE public.booking_cancellation_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Customers can view own cancellation requests and admins view all" ON public.booking_cancellation_requests;
CREATE POLICY "Customers can view own cancellation requests and admins view all"
  ON public.booking_cancellation_requests FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = user_id OR public.is_admin());

DROP POLICY IF EXISTS "Customers can create cancellation requests for own bookings" ON public.booking_cancellation_requests;
CREATE POLICY "Customers can create cancellation requests for own bookings"
  ON public.booking_cancellation_requests FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "Only admins can review cancellation requests" ON public.booking_cancellation_requests;
CREATE POLICY "Only admins can review cancellation requests"
  ON public.booking_cancellation_requests FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());
