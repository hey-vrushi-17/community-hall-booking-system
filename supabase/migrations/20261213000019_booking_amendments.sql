-- Booking amendments for approved bookings (times, attendance, setup, equipment) with revised pricing and staff approval
CREATE TABLE IF NOT EXISTS public.booking_amendments (
  id TEXT PRIMARY KEY,
  amendment_reference TEXT UNIQUE NOT NULL,
  booking_id TEXT NOT NULL,
  booking_reference TEXT NOT NULL,
  hall_id TEXT NOT NULL,
  hall_name TEXT NOT NULL,
  user_id UUID,
  requester_name TEXT NOT NULL,
  requester_email TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
  reason TEXT NOT NULL,
  original_date TEXT NOT NULL,
  original_start_time TEXT NOT NULL,
  original_end_time TEXT NOT NULL,
  original_attendees INTEGER NOT NULL,
  original_special_requests TEXT,
  original_estimated_total NUMERIC(12,2) NOT NULL DEFAULT 0,
  requested_date TEXT NOT NULL,
  requested_start_time TEXT NOT NULL,
  requested_end_time TEXT NOT NULL,
  requested_attendees INTEGER NOT NULL,
  requested_room_layout TEXT,
  requested_equipment JSONB NOT NULL DEFAULT '[]'::jsonb,
  requested_notes TEXT,
  revised_base_rental_fee NUMERIC(12,2) NOT NULL DEFAULT 0,
  revised_setup_equipment_fee NUMERIC(12,2) NOT NULL DEFAULT 0,
  revised_security_deposit NUMERIC(12,2) NOT NULL DEFAULT 0,
  revised_estimated_total NUMERIC(12,2) NOT NULL DEFAULT 0,
  price_difference NUMERIC(12,2) NOT NULL DEFAULT 0,
  fee_line_items JSONB NOT NULL DEFAULT '[]'::jsonb,
  reviewed_by TEXT,
  reviewed_at TIMESTAMPTZ,
  decision_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_booking_amendments_booking_id
  ON public.booking_amendments (booking_id);

CREATE INDEX IF NOT EXISTS idx_booking_amendments_status
  ON public.booking_amendments (status);

CREATE INDEX IF NOT EXISTS idx_booking_amendments_created
  ON public.booking_amendments (created_at DESC);

ALTER TABLE public.booking_amendments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins manage booking amendments" ON public.booking_amendments;
CREATE POLICY "Admins manage booking amendments"
  ON public.booking_amendments
  FOR ALL
  USING ((SELECT auth.role()) = 'service_role')
  WITH CHECK ((SELECT auth.role()) = 'service_role');
