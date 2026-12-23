-- Configurable Multi-Stage Booking Approval Workflows

CREATE TABLE IF NOT EXISTS public.approval_workflow_stages (
  id TEXT PRIMARY KEY,
  stage_order INTEGER NOT NULL CHECK (stage_order >= 1),
  name TEXT NOT NULL,
  description TEXT,
  allowed_roles TEXT[] NOT NULL DEFAULT ARRAY['ADMIN']::TEXT[],
  reviewer_emails TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  updated_by TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_approval_workflow_stages_order
  ON public.approval_workflow_stages (stage_order);

ALTER TABLE public.approval_workflow_stages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public and users view workflow stages" ON public.approval_workflow_stages;
CREATE POLICY "Public and users view workflow stages"
  ON public.approval_workflow_stages
  FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Admins manage workflow stages" ON public.approval_workflow_stages;
CREATE POLICY "Admins manage workflow stages"
  ON public.approval_workflow_stages
  FOR ALL
  TO authenticated
  USING (public.is_admin_or_staff())
  WITH CHECK (public.is_admin_or_staff());

DROP POLICY IF EXISTS "Service role manage workflow stages" ON public.approval_workflow_stages;
CREATE POLICY "Service role manage workflow stages"
  ON public.approval_workflow_stages
  FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

CREATE TABLE IF NOT EXISTS public.booking_approval_steps (
  id TEXT PRIMARY KEY,
  booking_id TEXT NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
  stage_id TEXT NOT NULL,
  stage_order INTEGER NOT NULL,
  stage_name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
  reviewer_id UUID,
  reviewer_email TEXT,
  decision_notes TEXT,
  decided_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (booking_id, stage_order)
);

CREATE INDEX IF NOT EXISTS idx_booking_approval_steps_booking
  ON public.booking_approval_steps (booking_id, stage_order);

ALTER TABLE public.booking_approval_steps ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Owners and staff view booking approval steps" ON public.booking_approval_steps;
CREATE POLICY "Owners and staff view booking approval steps"
  ON public.booking_approval_steps
  FOR SELECT
  TO authenticated
  USING (
    public.is_admin_or_staff()
    OR EXISTS (
      SELECT 1 FROM public.bookings b
      WHERE b.id = booking_id
        AND (
          b.user_id = auth.uid()
          OR LOWER(b.requester_email) = LOWER(COALESCE(auth.jwt() ->> 'email', ''))
        )
    )
  );

DROP POLICY IF EXISTS "Staff and admins manage booking approval steps" ON public.booking_approval_steps;
CREATE POLICY "Staff and admins manage booking approval steps"
  ON public.booking_approval_steps
  FOR ALL
  TO authenticated
  USING (public.is_admin_or_staff())
  WITH CHECK (public.is_admin_or_staff());

DROP POLICY IF EXISTS "Service role full access booking approval steps" ON public.booking_approval_steps;
CREATE POLICY "Service role full access booking approval steps"
  ON public.booking_approval_steps
  FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');
