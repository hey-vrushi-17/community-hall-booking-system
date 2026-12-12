-- Post-event user feedback & admin responses
CREATE TABLE IF NOT EXISTS public.event_feedback (
  id TEXT PRIMARY KEY,
  booking_id TEXT UNIQUE NOT NULL,
  reference_number TEXT NOT NULL,
  hall_id TEXT NOT NULL,
  hall_name TEXT NOT NULL,
  event_name TEXT NOT NULL,
  user_id UUID,
  requester_name TEXT NOT NULL,
  requester_email TEXT NOT NULL,
  cleanliness_rating SMALLINT NOT NULL CHECK (cleanliness_rating BETWEEN 1 AND 5),
  accessibility_rating SMALLINT NOT NULL CHECK (accessibility_rating BETWEEN 1 AND 5),
  facilities_rating SMALLINT NOT NULL CHECK (facilities_rating BETWEEN 1 AND 5),
  booking_process_rating SMALLINT NOT NULL CHECK (booking_process_rating BETWEEN 1 AND 5),
  overall_rating NUMERIC(3,2) NOT NULL,
  comments TEXT,
  admin_response TEXT,
  responded_by TEXT,
  responded_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_event_feedback_ref
  ON public.event_feedback (reference_number);

CREATE INDEX IF NOT EXISTS idx_event_feedback_hall
  ON public.event_feedback (hall_id);

ALTER TABLE public.event_feedback ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins manage event feedback" ON public.event_feedback;
CREATE POLICY "Admins manage event feedback"
  ON public.event_feedback
  FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');
