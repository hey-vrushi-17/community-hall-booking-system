-- ==============================================================================
-- Customer Hall Reviews with One-Per-Booking Constraint & Row Level Security
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.hall_reviews (
  id TEXT PRIMARY KEY,
  hall_id TEXT NOT NULL REFERENCES public.halls(id) ON DELETE CASCADE,
  booking_id TEXT UNIQUE NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  reviewer_display_name TEXT NOT NULL,
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment TEXT NOT NULL,
  moderation_status TEXT NOT NULL DEFAULT 'PUBLISHED'
    CHECK (moderation_status IN ('PUBLISHED', 'HIDDEN', 'FLAGGED')),
  moderation_note TEXT,
  moderated_by TEXT,
  moderated_at TIMESTAMPTZ,
  is_edited BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_hall_reviews_hall_published
  ON public.hall_reviews (hall_id, moderation_status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_hall_reviews_user
  ON public.hall_reviews (user_id, created_at DESC);

ALTER TABLE public.hall_reviews ENABLE ROW LEVEL SECURITY;

-- Public can read published reviews; owners can read their own reviews
DROP POLICY IF EXISTS "Public can view published hall reviews" ON public.hall_reviews;
CREATE POLICY "Public can view published hall reviews"
  ON public.hall_reviews
  FOR SELECT
  USING (
    moderation_status = 'PUBLISHED'
    OR auth.uid() = user_id
    OR EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role IN ('ADMIN', 'STAFF')
    )
  );

-- Authenticated users can insert one review for their own ended, approved booking
DROP POLICY IF EXISTS "Customers can insert review for completed booking" ON public.hall_reviews;
CREATE POLICY "Customers can insert review for completed booking"
  ON public.hall_reviews
  FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.bookings b
      WHERE b.id = booking_id
        AND b.hall_id = hall_id
        AND b.user_id = auth.uid()
        AND b.status = 'APPROVED'
        AND b.end_time <= NOW()
    )
  );

-- Customers can edit their own review rating/comment
DROP POLICY IF EXISTS "Customers can update their own reviews" ON public.hall_reviews;
CREATE POLICY "Customers can update their own reviews"
  ON public.hall_reviews
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Administrators and staff can moderate any review
DROP POLICY IF EXISTS "Admins can moderate hall reviews" ON public.hall_reviews;
CREATE POLICY "Admins can moderate hall reviews"
  ON public.hall_reviews
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role IN ('ADMIN', 'STAFF')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role IN ('ADMIN', 'STAFF')
    )
  );
