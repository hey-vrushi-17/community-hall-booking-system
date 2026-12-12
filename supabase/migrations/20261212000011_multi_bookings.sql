-- Multi-hall / consecutive-date grouped booking applications
CREATE TABLE IF NOT EXISTS public.multi_booking_groups (
  id TEXT PRIMARY KEY,
  group_reference TEXT UNIQUE NOT NULL,
  user_id UUID,
  requester_name TEXT NOT NULL,
  requester_email TEXT NOT NULL,
  requester_phone TEXT NOT NULL,
  requester_org TEXT,
  event_name TEXT NOT NULL,
  event_type TEXT NOT NULL,
  expected_attendees INTEGER NOT NULL,
  items JSONB NOT NULL DEFAULT '[]'::jsonb,
  total_base_rental_fee NUMERIC(12,2) NOT NULL DEFAULT 0,
  total_security_deposit NUMERIC(12,2) NOT NULL DEFAULT 0,
  combined_estimated_total NUMERIC(12,2) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_multi_booking_groups_ref
  ON public.multi_booking_groups (group_reference);

ALTER TABLE public.multi_booking_groups ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins manage multi booking groups" ON public.multi_booking_groups;
CREATE POLICY "Admins manage multi booking groups"
  ON public.multi_booking_groups
  FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');
