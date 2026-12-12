-- Venue data quality & verification records
CREATE TABLE IF NOT EXISTS public.venue_verifications (
  hall_id TEXT PRIMARY KEY,
  hall_name TEXT NOT NULL,
  address_verified BOOLEAN NOT NULL DEFAULT FALSE,
  rates_verified BOOLEAN NOT NULL DEFAULT FALSE,
  amenities_verified BOOLEAN NOT NULL DEFAULT FALSE,
  accessibility_verified BOOLEAN NOT NULL DEFAULT FALSE,
  photos_verified BOOLEAN NOT NULL DEFAULT FALSE,
  status TEXT NOT NULL DEFAULT 'UNVERIFIED' CHECK (status IN ('VERIFIED', 'NEEDS_UPDATE', 'UNVERIFIED')),
  notes TEXT,
  verified_by TEXT NOT NULL,
  verified_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.venue_verifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Service role manages venue verifications" ON public.venue_verifications;
CREATE POLICY "Service role manages venue verifications"
  ON public.venue_verifications
  FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');
