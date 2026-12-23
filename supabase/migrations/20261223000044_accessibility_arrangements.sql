-- Private customer accessibility / accommodation requests on bookings
ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS accessibility_request TEXT;

COMMENT ON COLUMN public.bookings.accessibility_request IS
  'Optional private accessibility or accommodation arrangement notes visible only to the booking owner and authorized facility staff.';
