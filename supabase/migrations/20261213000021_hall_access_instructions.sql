-- ==============================================================================
-- CivicSpaces Community Hall Booking & Management System
-- Migration 21: Hall-Specific Venue Access Instructions (Private to Approved Bookers)
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.hall_access_instructions (
  hall_id TEXT PRIMARY KEY REFERENCES public.halls(id) ON DELETE CASCADE,
  arrival_details TEXT NOT NULL,
  entry_instructions TEXT NOT NULL,
  setup_minutes_before INTEGER NOT NULL DEFAULT 30 CHECK (setup_minutes_before >= 0 AND setup_minutes_before <= 240),
  teardown_minutes_after INTEGER NOT NULL DEFAULT 30 CHECK (teardown_minutes_after >= 0 AND teardown_minutes_after <= 240),
  setup_notes TEXT NOT NULL DEFAULT '',
  staff_contact_name TEXT NOT NULL,
  staff_contact_role TEXT NOT NULL DEFAULT 'Facility Duty Supervisor',
  staff_contact_phone TEXT NOT NULL,
  staff_contact_email TEXT NOT NULL,
  updated_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.hall_access_instructions ENABLE ROW LEVEL SECURITY;

-- Only admins/staff OR authenticated users with an APPROVED booking for that hall may read access instructions
DROP POLICY IF EXISTS "Approved bookers and staff can view hall access instructions" ON public.hall_access_instructions;
CREATE POLICY "Approved bookers and staff can view hall access instructions"
  ON public.hall_access_instructions FOR SELECT
  USING (
    public.is_admin_or_staff()
    OR EXISTS (
      SELECT 1
      FROM public.bookings b
      WHERE b.hall_id = hall_access_instructions.hall_id
        AND b.status = 'APPROVED'
        AND (
          (b.user_id IS NOT NULL AND b.user_id = (SELECT auth.uid()))
          OR lower(b.requester_email) = lower(COALESCE((SELECT auth.jwt() ->> 'email'), ''))
        )
    )
  );

-- Only administrative staff can insert, update, or delete hall access instructions
DROP POLICY IF EXISTS "Admins can manage hall access instructions" ON public.hall_access_instructions;
CREATE POLICY "Admins can manage hall access instructions"
  ON public.hall_access_instructions FOR ALL
  USING (public.is_admin_or_staff())
  WITH CHECK (public.is_admin_or_staff());
