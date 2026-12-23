-- Multi-hall group booking enhancements: combined_capacity, status, RLS for owners/admins,
-- and transaction-safe atomic approval function approve_multi_booking_group_tx.

ALTER TABLE public.multi_booking_groups
  ADD COLUMN IF NOT EXISTS combined_capacity INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'PENDING'
    CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
  ADD COLUMN IF NOT EXISTS reviewed_by UUID,
  ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS decision_notes TEXT;

-- Expand RLS so owners can view their own multi-booking groups and admins/staff can manage all
DROP POLICY IF EXISTS "Admins manage multi booking groups" ON public.multi_booking_groups;
DROP POLICY IF EXISTS "Users view own multi booking groups" ON public.multi_booking_groups;
DROP POLICY IF EXISTS "Staff and admins manage multi booking groups" ON public.multi_booking_groups;

CREATE POLICY "Users view own multi booking groups"
  ON public.multi_booking_groups
  FOR SELECT
  TO authenticated
  USING (
    auth.uid() = user_id
    OR LOWER(requester_email) = LOWER(COALESCE(auth.jwt() ->> 'email', ''))
    OR public.is_admin_or_staff()
  );

CREATE POLICY "Staff and admins manage multi booking groups"
  ON public.multi_booking_groups
  FOR ALL
  TO authenticated
  USING (public.is_admin_or_staff())
  WITH CHECK (public.is_admin_or_staff());

CREATE POLICY "Service role full access multi booking groups"
  ON public.multi_booking_groups
  FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

DROP FUNCTION IF EXISTS public.approve_multi_booking_group_tx(TEXT, UUID, TEXT, TEXT);

CREATE OR REPLACE FUNCTION public.approve_multi_booking_group_tx(
  p_group_id TEXT,
  p_admin_id UUID DEFAULT NULL,
  p_notes TEXT DEFAULT NULL,
  p_actor_email TEXT DEFAULT NULL
)
RETURNS public.multi_booking_groups
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_group public.multi_booking_groups%ROWTYPE;
  v_booking public.bookings%ROWTYPE;
  v_child_ids TEXT[];
  v_setup_buffer INTEGER := 0;
  v_cleaning_buffer INTEGER := 0;
  v_conflict_count INTEGER;
  v_effective_admin_id UUID;
  v_effective_email TEXT;
  v_notes TEXT;
  v_updated_items JSONB := '[]'::jsonb;
  v_item JSONB;
BEGIN
  IF NOT (
    COALESCE((auth.jwt() ->> 'role'), '') = 'service_role'
    OR current_user IN ('postgres', 'supabase_admin')
    OR public.is_admin_or_staff()
  ) THEN
    RAISE EXCEPTION 'UNAUTHORIZED: Staff or Administrator privileges are required to approve multi-hall bookings';
  END IF;

  v_effective_admin_id := COALESCE(p_admin_id, (SELECT auth.uid()));
  IF p_actor_email IS NOT NULL AND LENGTH(TRIM(p_actor_email)) > 0 THEN
    v_effective_email := TRIM(p_actor_email);
  ELSIF v_effective_admin_id IS NOT NULL THEN
    SELECT email INTO v_effective_email FROM auth.users WHERE id = v_effective_admin_id;
  END IF;
  v_effective_email := COALESCE(v_effective_email, 'admin@civic.example');
  v_notes := COALESCE(NULLIF(TRIM(p_notes), ''), 'Approved atomically as multi-hall group application.');

  SELECT * INTO v_group
  FROM public.multi_booking_groups
  WHERE id = p_group_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'GROUP_NOT_FOUND: Multi-hall booking group % does not exist', p_group_id;
  END IF;

  SELECT ARRAY(
    SELECT DISTINCT elem ->> 'bookingId'
    FROM jsonb_array_elements(COALESCE(v_group.items, '[]'::jsonb)) AS elem
    WHERE elem ->> 'bookingId' IS NOT NULL
  ) INTO v_child_ids;

  IF v_child_ids IS NULL OR array_length(v_child_ids, 1) IS NULL THEN
    RAISE EXCEPTION 'GROUP_EMPTY: Multi-hall booking group has no child bookings';
  END IF;

  -- Lock all involved halls first in deterministic order to avoid deadlocks
  PERFORM 1
  FROM public.halls
  WHERE id IN (
    SELECT DISTINCT b.hall_id
    FROM public.bookings b
    WHERE b.id = ANY(v_child_ids)
  )
  ORDER BY id
  FOR UPDATE;

  -- Validate every child booking before approving any
  FOR v_booking IN
    SELECT *
    FROM public.bookings
    WHERE id = ANY(v_child_ids)
    ORDER BY id
    FOR UPDATE
  LOOP
    IF v_booking.status = 'CANCELLED' THEN
      RAISE EXCEPTION 'CANNOT_APPROVE_CANCELLED: Booking % has been cancelled', v_booking.reference_number;
    END IF;

    IF v_booking.status = 'REJECTED' THEN
      RAISE EXCEPTION 'CANNOT_APPROVE_REJECTED: Booking % was already declined', v_booking.reference_number;
    END IF;

    SELECT
      COALESCE(setup_buffer_minutes, 0),
      COALESCE(cleaning_buffer_minutes, 0)
    INTO v_setup_buffer, v_cleaning_buffer
    FROM public.halls
    WHERE id = v_booking.hall_id;

    -- Check against existing approved bookings outside this group (including buffer periods)
    SELECT COUNT(*) INTO v_conflict_count
    FROM public.bookings
    WHERE hall_id = v_booking.hall_id
      AND id <> ALL(v_child_ids)
      AND status = 'APPROVED'
      AND tstzrange(
        start_time - make_interval(mins => v_setup_buffer),
        end_time + make_interval(mins => v_cleaning_buffer)
      ) && tstzrange(v_booking.start_time, v_booking.end_time);

    IF v_conflict_count > 0 THEN
      RAISE EXCEPTION 'CANNOT_APPROVE_MULTI_CONFLICT: Hall slot % (%) conflicts with an approved booking or buffer period', v_booking.reference_number, v_booking.hall_id;
    END IF;

    -- Check against active maintenance windows
    SELECT COUNT(*) INTO v_conflict_count
    FROM public.maintenance_windows
    WHERE hall_id = v_booking.hall_id
      AND status IN ('SCHEDULED', 'IN_PROGRESS')
      AND tstzrange(start_time, end_time) && tstzrange(v_booking.start_time, v_booking.end_time);

    IF v_conflict_count > 0 THEN
      RAISE EXCEPTION 'CANNOT_APPROVE_MULTI_MAINTENANCE: Hall slot % conflicts with scheduled maintenance', v_booking.reference_number;
    END IF;
  END LOOP;

  -- All slots verified clear: approve all child bookings atomically
  UPDATE public.bookings
  SET status = 'APPROVED',
      reviewed_by = v_effective_admin_id,
      reviewed_at = NOW(),
      decision_notes = v_notes,
      updated_at = NOW()
  WHERE id = ANY(v_child_ids)
    AND status <> 'APPROVED';

  -- Update item statuses inside items JSONB
  FOR v_item IN
    SELECT elem FROM jsonb_array_elements(COALESCE(v_group.items, '[]'::jsonb)) AS elem
  LOOP
    v_updated_items := v_updated_items || jsonb_build_array(
      jsonb_set(v_item, '{status}', '"APPROVED"'::jsonb)
    );
  END LOOP;

  UPDATE public.multi_booking_groups
  SET status = 'APPROVED',
      items = v_updated_items,
      reviewed_by = v_effective_admin_id,
      reviewed_at = NOW(),
      decision_notes = v_notes,
      updated_at = NOW()
  WHERE id = p_group_id
  RETURNING * INTO v_group;

  INSERT INTO public.audit_events (
    actor_id,
    actor_email,
    action,
    entity_type,
    entity_id,
    summary,
    metadata
  ) VALUES (
    v_effective_admin_id,
    v_effective_email,
    'APPROVE_MULTI_BOOKING_GROUP',
    'MultiBooking',
    p_group_id,
    'Atomically approved multi-hall group ' || v_group.group_reference,
    jsonb_build_object(
      'group_reference', v_group.group_reference,
      'booking_ids', v_child_ids,
      'notes', v_notes
    )
  );

  RETURN v_group;
END;
$$;

REVOKE ALL ON FUNCTION public.approve_multi_booking_group_tx(TEXT, UUID, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.approve_multi_booking_group_tx(TEXT, UUID, TEXT, TEXT) TO authenticated, service_role;
