-- ==============================================================================
-- CivicSpaces Community Hall Booking & Management System
-- Migration 26: Data Retention Controls & Policy Configuration
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.data_retention_policy (
  id TEXT PRIMARY KEY DEFAULT 'default',
  approved_booking_retention_days INTEGER NOT NULL DEFAULT 730 CHECK (approved_booking_retention_days >= 30 AND approved_booking_retention_days <= 3650),
  closed_booking_retention_days INTEGER NOT NULL DEFAULT 365 CHECK (closed_booking_retention_days >= 7 AND closed_booking_retention_days <= 3650),
  document_retention_days INTEGER NOT NULL DEFAULT 180 CHECK (document_retention_days >= 7 AND document_retention_days <= 3650),
  auto_archive_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  policy_version TEXT NOT NULL DEFAULT '2026.1',
  updated_by TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.data_retention_policy (id)
VALUES ('default')
ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.data_retention_policy ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Staff and admins can manage retention policy" ON public.data_retention_policy;
CREATE POLICY "Staff and admins can manage retention policy"
  ON public.data_retention_policy FOR ALL
  USING (public.is_admin_or_staff())
  WITH CHECK (public.is_admin_or_staff());

ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS retention_status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (retention_status IN ('ACTIVE', 'ARCHIVED', 'REMOVED')),
  ADD COLUMN IF NOT EXISTS retention_reviewed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS retention_reviewed_by TEXT,
  ADD COLUMN IF NOT EXISTS retention_notes TEXT;
