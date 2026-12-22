-- ==============================================================================
-- Role-Based Staff Management & Hall Assignments
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.staff_hall_assignments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  staff_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  staff_email TEXT NOT NULL,
  hall_id UUID NOT NULL REFERENCES public.halls(id) ON DELETE CASCADE,
  assigned_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  assigned_by_email TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (staff_user_id, hall_id)
);

CREATE INDEX IF NOT EXISTS idx_staff_hall_assignments_user
  ON public.staff_hall_assignments(staff_user_id);

CREATE INDEX IF NOT EXISTS idx_staff_hall_assignments_hall
  ON public.staff_hall_assignments(hall_id);

-- Helper: true only for ADMIN profiles or trusted server roles
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
BEGIN
  IF COALESCE((auth.jwt() ->> 'role'), '') = 'service_role'
     OR current_user IN ('postgres', 'supabase_admin') THEN
    RETURN TRUE;
  END IF;

  RETURN EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = (SELECT auth.uid())
      AND role = 'ADMIN'
  );
END;
$$;

-- Helper: true for ADMIN or for STAFF explicitly assigned to the target hall
CREATE OR REPLACE FUNCTION public.is_staff_assigned_to_hall(target_hall_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
BEGIN
  IF public.is_admin() THEN
    RETURN TRUE;
  END IF;

  RETURN EXISTS (
    SELECT 1
    FROM public.profiles p
    JOIN public.staff_hall_assignments sha ON sha.staff_user_id = p.id
    WHERE p.id = (SELECT auth.uid())
      AND p.role = 'STAFF'
      AND sha.hall_id = target_hall_id
  );
END;
$$;

ALTER TABLE public.staff_hall_assignments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Staff can view own hall assignments and admins view all" ON public.staff_hall_assignments;
CREATE POLICY "Staff can view own hall assignments and admins view all"
  ON public.staff_hall_assignments FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = staff_user_id OR public.is_admin());

DROP POLICY IF EXISTS "Only admins can manage staff hall assignments" ON public.staff_hall_assignments;
CREATE POLICY "Only admins can manage staff hall assignments"
  ON public.staff_hall_assignments FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- Allow administrators to update profile roles via RLS (trigger prevent_profile_role_escalation still enforces ADMIN-only role changes)
DROP POLICY IF EXISTS "Admins can update profile roles" ON public.profiles;
CREATE POLICY "Admins can update profile roles"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- Restrict staff booking_checkins access to assigned halls (admins retain full access)
DROP POLICY IF EXISTS "Staff can manage check-ins for assigned halls" ON public.booking_checkins;
CREATE POLICY "Staff can manage check-ins for assigned halls"
  ON public.booking_checkins FOR ALL
  TO authenticated
  USING (public.is_staff_assigned_to_hall(hall_id))
  WITH CHECK (public.is_staff_assigned_to_hall(hall_id));
