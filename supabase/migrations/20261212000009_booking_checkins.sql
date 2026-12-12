-- Check-in, event completion, hall inspection, and follow-up tasks
CREATE TABLE IF NOT EXISTS public.booking_checkins (
  booking_id TEXT PRIMARY KEY,
  reference_number TEXT NOT NULL,
  hall_id TEXT NOT NULL,
  hall_name TEXT NOT NULL,
  event_name TEXT NOT NULL,
  requester_name TEXT NOT NULL,
  requester_email TEXT NOT NULL,
  start_time TIMESTAMPTZ NOT NULL,
  end_time TIMESTAMPTZ NOT NULL,
  status TEXT NOT NULL DEFAULT 'NOT_CHECKED_IN' CHECK (status IN ('NOT_CHECKED_IN', 'CHECKED_IN', 'COMPLETED')),
  checked_in_at TIMESTAMPTZ,
  checked_in_by TEXT,
  check_in_notes TEXT,
  verified_via TEXT,
  hall_inspected BOOLEAN NOT NULL DEFAULT FALSE,
  inspected_at TIMESTAMPTZ,
  inspected_by TEXT,
  inspection_summary TEXT,
  follow_up_tasks JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_booking_checkins_ref
  ON public.booking_checkins (reference_number);

CREATE INDEX IF NOT EXISTS idx_booking_checkins_status
  ON public.booking_checkins (status);

ALTER TABLE public.booking_checkins ENABLE ROW LEVEL SECURITY;

-- Service role / admin API manages check-in records; authenticated owners can view their own booking check-in
DROP POLICY IF EXISTS "Admins manage booking checkins" ON public.booking_checkins;
CREATE POLICY "Admins manage booking checkins"
  ON public.booking_checkins
  FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');
