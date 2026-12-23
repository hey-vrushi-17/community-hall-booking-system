-- ==============================================================================
-- Interactive Hall Preview: Panoramic Images, Floor Plans & Storage Security
-- ==============================================================================

ALTER TABLE IF EXISTS public.halls
  ADD COLUMN IF NOT EXISTS panoramic_images JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS floor_plan_url TEXT,
  ADD COLUMN IF NOT EXISTS floor_plan_zones JSONB NOT NULL DEFAULT '[]'::jsonb;

-- Restrict hall-images storage mutations strictly to Administrators
DROP POLICY IF EXISTS "Admins can upload hall images" ON storage.objects;
CREATE POLICY "Admins can upload hall images"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'hall-images' AND public.is_admin());

DROP POLICY IF EXISTS "Admins can update hall images" ON storage.objects;
CREATE POLICY "Admins can update hall images"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (bucket_id = 'hall-images' AND public.is_admin())
  WITH CHECK (bucket_id = 'hall-images' AND public.is_admin());

DROP POLICY IF EXISTS "Admins can delete hall images" ON storage.objects;
CREATE POLICY "Admins can delete hall images"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket_id = 'hall-images' AND public.is_admin());
