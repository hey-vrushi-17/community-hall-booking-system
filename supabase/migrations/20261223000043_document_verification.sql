-- Secure Document Verification: event-type document requirements,
-- per-document verification statuses, and private Storage bucket setup.

INSERT INTO storage.buckets (id, name, public)
VALUES ('booking-documents', 'booking-documents', false)
ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.event_document_requirements (
  id TEXT PRIMARY KEY,
  event_type TEXT NOT NULL,
  document_name TEXT NOT NULL,
  description TEXT,
  is_required BOOLEAN NOT NULL DEFAULT true,
  updated_by TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_event_doc_req_type
  ON public.event_document_requirements (event_type);

ALTER TABLE public.event_document_requirements ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read event document requirements" ON public.event_document_requirements;
CREATE POLICY "Public read event document requirements"
  ON public.event_document_requirements
  FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Admins manage event document requirements" ON public.event_document_requirements;
CREATE POLICY "Admins manage event document requirements"
  ON public.event_document_requirements
  FOR ALL
  TO authenticated
  USING (public.is_admin_or_staff())
  WITH CHECK (public.is_admin_or_staff());

DROP POLICY IF EXISTS "Service role manage event document requirements" ON public.event_document_requirements;
CREATE POLICY "Service role manage event document requirements"
  ON public.event_document_requirements
  FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

CREATE TABLE IF NOT EXISTS public.booking_document_verifications (
  id TEXT PRIMARY KEY,
  booking_id TEXT NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
  document_id TEXT NOT NULL,
  document_name TEXT NOT NULL,
  storage_path TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  requirement_label TEXT,
  verification_status TEXT NOT NULL DEFAULT 'PENDING_REVIEW'
    CHECK (verification_status IN ('PENDING_REVIEW', 'VERIFIED', 'REJECTED_REPLACEMENT_REQUIRED')),
  rejection_reason TEXT,
  reviewed_by TEXT,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (booking_id, document_id)
);

CREATE INDEX IF NOT EXISTS idx_booking_doc_verif_booking
  ON public.booking_document_verifications (booking_id);

ALTER TABLE public.booking_document_verifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Booking owners and staff view document verifications" ON public.booking_document_verifications;
CREATE POLICY "Booking owners and staff view document verifications"
  ON public.booking_document_verifications
  FOR SELECT
  TO authenticated
  USING (
    public.is_admin_or_staff()
    OR EXISTS (
      SELECT 1 FROM public.bookings b
      WHERE b.id = booking_id
        AND (
          b.user_id = auth.uid()
          OR LOWER(b.requester_email) = LOWER(COALESCE(auth.jwt() ->> 'email', ''))
        )
    )
  );

DROP POLICY IF EXISTS "Staff and admins manage document verifications" ON public.booking_document_verifications;
CREATE POLICY "Staff and admins manage document verifications"
  ON public.booking_document_verifications
  FOR ALL
  TO authenticated
  USING (public.is_admin_or_staff())
  WITH CHECK (public.is_admin_or_staff());

DROP POLICY IF EXISTS "Service role full access document verifications" ON public.booking_document_verifications;
CREATE POLICY "Service role full access document verifications"
  ON public.booking_document_verifications
  FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');
