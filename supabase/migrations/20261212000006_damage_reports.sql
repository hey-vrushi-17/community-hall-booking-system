-- Secure post-booking hall inspection & damage reports with RLS
CREATE TABLE IF NOT EXISTS public.damage_reports (
  id text PRIMARY KEY,
  booking_id text NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
  booking_reference text NOT NULL,
  hall_id text NOT NULL REFERENCES public.halls(id) ON DELETE CASCADE,
  hall_name text NOT NULL,
  inspection_date timestamptz NOT NULL,
  status text NOT NULL CHECK (status IN ('NO_DAMAGE', 'UNDER_REVIEW', 'PENALTY_ASSESSED')),
  damage_description text NOT NULL,
  repair_cost numeric NOT NULL DEFAULT 0 CHECK (repair_cost >= 0),
  evidence jsonb NOT NULL DEFAULT '[]'::jsonb,
  inspector_id uuid,
  inspector_email text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_damage_reports_booking_id ON public.damage_reports (booking_id);
CREATE INDEX IF NOT EXISTS idx_damage_reports_hall_id ON public.damage_reports (hall_id);

ALTER TABLE public.damage_reports ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins manage all damage reports" ON public.damage_reports;
CREATE POLICY "Admins manage all damage reports"
  ON public.damage_reports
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

DROP POLICY IF EXISTS "Booking owners can view own damage reports" ON public.damage_reports;
CREATE POLICY "Booking owners can view own damage reports"
  ON public.damage_reports
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.bookings b
      WHERE b.id = booking_id AND b.user_id = auth.uid()
    )
  );
