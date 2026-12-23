-- ==============================================================================
-- Location-Based Hall Discovery: Latitude & Longitude Coordinates
-- ==============================================================================

ALTER TABLE IF EXISTS public.halls
  ADD COLUMN IF NOT EXISTS latitude DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS longitude DOUBLE PRECISION;

CREATE INDEX IF NOT EXISTS idx_halls_coordinates
  ON public.halls(latitude, longitude);
