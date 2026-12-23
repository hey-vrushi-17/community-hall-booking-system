-- Booking Buffer Management: per-hall setup & cleaning buffer minutes
-- and transaction-safe buffer-aware overlap validation in approve_booking_tx.

ALTER TABLE public.halls
  ADD COLUMN IF NOT EXISTS setup_buffer_minutes INTEGER NOT NULL DEFAULT 0
    CHECK (setup_buffer_minutes >= 0 AND setup_buffer_minutes <= 240),
  ADD COLUMN IF NOT EXISTS cleaning_buffer_minutes INTEGER NOT NULL DEFAULT 0
    CHECK (cleaning_buffer_minutes >= 0 AND cleaning_buffer_minutes <= 240);

COMMENT ON COLUMN public.halls.setup_buffer_minutes IS
  'Minutes blocked before each approved booking start_time for hall setup/preparation.';
COMMENT ON COLUMN public.halls.cleaning_buffer_minutes IS
  'Minutes blocked after each approved booking end_time for hall cleaning/reset.';

DROP FUNCTION IF EXISTS public.approve_booking_tx(TEXT, UUID, TEXT, TEXT);

CREATE OR REPLACE FUNCTION public.approve_booking_tx(
  p_booking_id TEXT,
  p_admin_id UUID DEFAULT NULL,
  p_notes TEXT DEFAULT NULL,
  p_actor_email TEXT DEFAULT NULL
)
RETURNS public.bookings
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_booking public.bookings%ROWTYPE;
  v_setup_buffer INTEGER := 0;
  v_cleaning_buffer INTEGER := 0;
  v_conflict_count INTEGER;
  v_effective_admin_id UUID;
  v_effective_email TEXT;
BEGIN
  -- Authorize caller: must be service_role, postgres, or authenticated STAFF/ADMIN
  IF NOT (
    COALESCE((auth.jwt() ->> 'role'), '') = 'service_role'
    OR current_user IN ('postgres', 'supabase_admin')
    OR public.is_admin_or_staff()
  ) THEN
    RAISE EXCEPTION 'UNAUTHORIZED: Staff or Administrator privileges are required to approve bookings';
  END IF;

  v_effective_admin_id := COALESCE(p_admin_id, (SELECT auth.uid()));

  IF p_actor_email IS NOT NULL AND LENGTH(TRIM(p_actor_email)) > 0 THEN
    v_effective_email := TRIM(p_actor_email);
  ELSIF v_effective_admin_id IS NOT NULL THEN
    SELECT email INTO v_effective_email FROM auth.users WHERE id = v_effective_admin_id;
  END IF;
  v_effective_email := COALESCE(v_effective_email, 'admin@civic.example');

  -- Lock the booking row for update
  SELECT * INTO v_booking
  FROM public.bookings
  WHERE id = p_booking_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'BOOKING_NOT_FOUND: Booking with id % does not exist', p_booking_id;
  END IF;

  IF v_booking.status = 'CANCELLED' THEN
    RAISE EXCEPTION 'CANNOT_APPROVE_CANCELLED: Cancelled booking requests cannot be approved';
  END IF;

  IF v_booking.status = 'APPROVED' THEN
    RETURN v_booking;
  END IF;

  -- Lock the hall row and read configured setup/cleaning buffer periods
  SELECT
    COALESCE(setup_buffer_minutes, 0),
    COALESCE(cleaning_buffer_minutes, 0)
  INTO v_setup_buffer, v_cleaning_buffer
  FROM public.halls
  WHERE id = v_booking.hall_id
  FOR UPDATE;

  -- Verify no approved booking (including its setup & cleaning buffer period) overlaps
  SELECT COUNT(*) INTO v_conflict_count
  FROM public.bookings
  WHERE hall_id = v_booking.hall_id
    AND id <> v_booking.id
    AND status = 'APPROVED'
    AND tstzrange(
      start_time - make_interval(mins => v_setup_buffer),
      end_time + make_interval(mins => v_cleaning_buffer)
    ) && tstzrange(v_booking.start_time, v_booking.end_time);

  IF v_conflict_count > 0 THEN
    RAISE EXCEPTION 'CANNOT_APPROVE_OVERLAP: Hall already has an approved event or buffer period in this time interval';
  END IF;

  -- Verify no active maintenance window overlaps
  SELECT COUNT(*) INTO v_conflict_count
  FROM public.maintenance_windows
  WHERE hall_id = v_booking.hall_id
    AND status IN ('SCHEDULED', 'IN_PROGRESS')
    AND tstzrange(start_time, end_time) && tstzrange(v_booking.start_time, v_booking.end_time);

  IF v_conflict_count > 0 THEN
    RAISE EXCEPTION 'CANNOT_APPROVE_MAINTENANCE: Hall is reserved for maintenance in this time interval';
  END IF;

  -- Update booking to APPROVED
  UPDATE public.bookings
  SET status = 'APPROVED',
      reviewed_by = v_effective_admin_id,
      reviewed_at = NOW(),
      decision_notes = COALESCE(NULLIF(TRIM(p_notes), ''), 'Approved by municipal facility administrator.'),
      updated_at = NOW()
  WHERE id = p_booking_id
  RETURNING * INTO v_booking;

  -- Log audit record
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
    'APPROVE_BOOKING',
    'Booking',
    p_booking_id,
    'Approved booking reference ' || v_booking.reference_number,
    jsonb_build_object(
      'hall_id', v_booking.hall_id,
      'start_time', v_booking.start_time,
      'end_time', v_booking.end_time,
      'setup_buffer_minutes', v_setup_buffer,
      'cleaning_buffer_minutes', v_cleaning_buffer,
      'notes', v_booking.decision_notes
    )
  );

  RETURN v_booking;
END;
$$;

REVOKE ALL ON FUNCTION public.approve_booking_tx(TEXT, UUID, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.approve_booking_tx(TEXT, UUID, TEXT, TEXT) TO authenticated, service_role;
