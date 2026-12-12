-- Staff task assignments (inspections, setup, cleaning, maintenance)
CREATE TABLE IF NOT EXISTS public.staff_tasks (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('INSPECTION', 'SETUP', 'CLEANING', 'MAINTENANCE')),
  hall_id TEXT,
  hall_name TEXT,
  booking_id TEXT,
  booking_reference TEXT,
  assigned_to TEXT NOT NULL,
  due_date TEXT NOT NULL,
  notes TEXT,
  status TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'IN_PROGRESS', 'COMPLETED')),
  created_by TEXT NOT NULL,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_staff_tasks_status ON public.staff_tasks (status);
CREATE INDEX IF NOT EXISTS idx_staff_tasks_due_date ON public.staff_tasks (due_date);
CREATE INDEX IF NOT EXISTS idx_staff_tasks_assigned_to ON public.staff_tasks (assigned_to);

ALTER TABLE public.staff_tasks ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Service role manages staff tasks" ON public.staff_tasks;
CREATE POLICY "Service role manages staff tasks"
  ON public.staff_tasks
  FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');
