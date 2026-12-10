-- Per-user saved/favorite halls with duplicate prevention and strict RLS
CREATE TABLE IF NOT EXISTS public.user_favorite_halls (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  hall_id text NOT NULL REFERENCES public.halls(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT user_favorite_halls_unique_pair UNIQUE (user_id, hall_id)
);

CREATE INDEX IF NOT EXISTS idx_user_favorite_halls_user_id
  ON public.user_favorite_halls (user_id);

ALTER TABLE public.user_favorite_halls ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own favorite halls" ON public.user_favorite_halls;
CREATE POLICY "Users can view own favorite halls"
  ON public.user_favorite_halls
  FOR SELECT
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can save own favorite halls" ON public.user_favorite_halls;
CREATE POLICY "Users can save own favorite halls"
  ON public.user_favorite_halls
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can remove own favorite halls" ON public.user_favorite_halls;
CREATE POLICY "Users can remove own favorite halls"
  ON public.user_favorite_halls
  FOR DELETE
  USING (auth.uid() = user_id);
