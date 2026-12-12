-- Booking payments, deposits, balances, and refunds with RLS
CREATE TABLE IF NOT EXISTS public.booking_payments (
  id text PRIMARY KEY,
  booking_id text NOT NULL UNIQUE REFERENCES public.bookings(id) ON DELETE CASCADE,
  booking_reference text NOT NULL,
  total_amount numeric NOT NULL CHECK (total_amount >= 0),
  deposit_amount numeric NOT NULL DEFAULT 0 CHECK (deposit_amount >= 0),
  rental_amount numeric NOT NULL DEFAULT 0 CHECK (rental_amount >= 0),
  amount_paid numeric NOT NULL DEFAULT 0 CHECK (amount_paid >= 0),
  refunded_amount numeric NOT NULL DEFAULT 0 CHECK (refunded_amount >= 0),
  balance_due numeric NOT NULL DEFAULT 0 CHECK (balance_due >= 0),
  payment_status text NOT NULL CHECK (
    payment_status IN ('UNPAID', 'DEPOSIT_PAID', 'PAID', 'PARTIALLY_REFUNDED', 'REFUNDED')
  ),
  payment_method text,
  provider text,
  provider_session_id text,
  provider_payment_intent_id text,
  last_refund_id text,
  paid_at timestamptz,
  refunded_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_booking_payments_booking_id ON public.booking_payments (booking_id);

ALTER TABLE public.booking_payments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins manage all booking payments" ON public.booking_payments;
CREATE POLICY "Admins manage all booking payments"
  ON public.booking_payments
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role = 'ADMIN'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role = 'ADMIN'
    )
  );

DROP POLICY IF EXISTS "Booking owners can view own payment records" ON public.booking_payments;
CREATE POLICY "Booking owners can view own payment records"
  ON public.booking_payments
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.bookings b
      WHERE b.id = booking_id AND b.user_id = auth.uid()
    )
  );
