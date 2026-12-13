-- Recurring booking series for community groups (weekly, biweekly, monthly schedules)
CREATE TABLE IF NOT EXISTS public.recurring_booking_groups (
  id TEXT PRIMARY KEY,
  series_reference TEXT UNIQUE NOT NULL,
  user_id UUID,
  hall_id TEXT NOT NULL,
  hall_name TEXT NOT NULL,
  requester_name TEXT NOT NULL,
  requester_email TEXT NOT NULL,
  requester_phone TEXT NOT NULL,
  requester_org TEXT,
  event_name TEXT NOT NULL,
  event_type TEXT NOT NULL,
  expected_attendees INTEGER NOT NULL,
  frequency TEXT NOT NULL CHECK (frequency IN ('WEEKLY', 'BIWEEKLY', 'MONTHLY')),
  start_date TEXT NOT NULL,
  start_time TEXT NOT NULL,
  end_time TEXT NOT NULL,
  occurrences INTEGER NOT NULL,
  special_requests TEXT,
  items JSONB NOT NULL DEFAULT '[]'::jsonb,
  total_base_rental_fee NUMERIC(12,2) NOT NULL DEFAULT 0,
  total_security_deposit NUMERIC(12,2) NOT NULL DEFAULT 0,
  combined_estimated_total NUMERIC(12,2) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_recurring_booking_groups_ref
  ON public.recurring_booking_groups (series_reference);

CREATE INDEX IF NOT EXISTS idx_recurring_booking_groups_hall
  ON public.recurring_booking_groups (hall_id);

CREATE INDEX IF NOT EXISTS idx_recurring_booking_groups_created
  ON public.recurring_booking_groups (created_at DESC);

ALTER TABLE public.recurring_booking_groups ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins manage recurring booking groups" ON public.recurring_booking_groups;
CREATE POLICY "Admins manage recurring booking groups"
  ON public.recurring_booking_groups
  FOR ALL
  USING ((SELECT auth.role()) = 'service_role')
  WITH CHECK ((SELECT auth.role()) = 'service_role');
