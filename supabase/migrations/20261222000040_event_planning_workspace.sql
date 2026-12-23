-- ==============================================================================
-- Event Planning Workspace: Checklist Templates & Booking Tasks
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.event_planning_templates (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  event_type TEXT NOT NULL DEFAULT 'DEFAULT',
  title TEXT NOT NULL,
  category TEXT NOT NULL CHECK (
    category IN ('SEATING', 'CATERING', 'DECORATION', 'EQUIPMENT', 'FACILITY_PREP', 'OTHER')
  ),
  days_before_event INTEGER NOT NULL DEFAULT 3,
  is_staff_prep BOOLEAN NOT NULL DEFAULT FALSE,
  created_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.booking_planning_tasks (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  booking_id UUID NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  category TEXT NOT NULL CHECK (
    category IN ('SEATING', 'CATERING', 'DECORATION', 'EQUIPMENT', 'FACILITY_PREP', 'OTHER')
  ),
  due_date DATE,
  completed BOOLEAN NOT NULL DEFAULT FALSE,
  completed_at TIMESTAMPTZ,
  is_custom BOOLEAN NOT NULL DEFAULT FALSE,
  assigned_staff_email TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_booking_planning_tasks_booking
  ON public.booking_planning_tasks(booking_id);

ALTER TABLE public.event_planning_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.booking_planning_tasks ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated users can view planning templates" ON public.event_planning_templates;
CREATE POLICY "Authenticated users can view planning templates"
  ON public.event_planning_templates FOR SELECT
  TO authenticated
  USING (TRUE);

DROP POLICY IF EXISTS "Only admins can manage planning templates" ON public.event_planning_templates;
CREATE POLICY "Only admins can manage planning templates"
  ON public.event_planning_templates FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Booking owners and staff can manage planning tasks" ON public.booking_planning_tasks;
CREATE POLICY "Booking owners and staff can manage planning tasks"
  ON public.booking_planning_tasks FOR ALL
  TO authenticated
  USING ((SELECT auth.uid()) = user_id OR public.is_admin_or_staff())
  WITH CHECK ((SELECT auth.uid()) = user_id OR public.is_admin_or_staff());
