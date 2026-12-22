-- Add explicit check-out timestamp and staff attribution columns to booking_checkins
ALTER TABLE IF EXISTS public.booking_checkins
  ADD COLUMN IF NOT EXISTS checked_out_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS checked_out_by TEXT;
