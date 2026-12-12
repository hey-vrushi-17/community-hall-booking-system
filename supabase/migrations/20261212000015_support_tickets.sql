-- Support tickets linked to booking references with strict access control
CREATE TABLE IF NOT EXISTS public.support_tickets (
  id TEXT PRIMARY KEY,
  ticket_reference TEXT UNIQUE NOT NULL,
  booking_reference TEXT,
  booking_id TEXT,
  user_id UUID,
  requester_name TEXT NOT NULL,
  requester_email TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('BOOKING_CHANGE', 'PAYMENT_REFUND', 'ACCESSIBILITY_SETUP', 'TECHNICAL', 'OTHER')),
  subject TEXT NOT NULL,
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'IN_REVIEW', 'RESOLVED')),
  staff_response TEXT,
  responded_by TEXT,
  responded_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_support_tickets_ref ON public.support_tickets (ticket_reference);
CREATE INDEX IF NOT EXISTS idx_support_tickets_status ON public.support_tickets (status);

ALTER TABLE public.support_tickets ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Service role manages support tickets" ON public.support_tickets;
CREATE POLICY "Service role manages support tickets"
  ON public.support_tickets
  FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');
