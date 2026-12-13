-- Refundable deposit return records linked to post-event facility inspections
CREATE TABLE IF NOT EXISTS public.deposit_returns (
  id TEXT PRIMARY KEY,
  booking_id TEXT NOT NULL,
  booking_reference TEXT NOT NULL,
  required_deposit NUMERIC(12,2) NOT NULL DEFAULT 0,
  returned_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  deduction_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  refund_status TEXT NOT NULL CHECK (refund_status IN ('RETURNED', 'PARTIALLY_RETURNED', 'FORFEITED')),
  return_method TEXT NOT NULL CHECK (return_method IN ('STRIPE_REFUND', 'BANK_TRANSFER', 'CASH_DESK')),
  reference_code TEXT,
  notes TEXT,
  inspection_status TEXT,
  recorded_by TEXT NOT NULL,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_deposit_returns_booking_id
  ON public.deposit_returns (booking_id);

CREATE INDEX IF NOT EXISTS idx_deposit_returns_recorded_at
  ON public.deposit_returns (recorded_at DESC);

ALTER TABLE public.deposit_returns ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins manage deposit returns" ON public.deposit_returns;
CREATE POLICY "Admins manage deposit returns"
  ON public.deposit_returns
  FOR ALL
  USING ((SELECT auth.role()) = 'service_role')
  WITH CHECK ((SELECT auth.role()) = 'service_role');
