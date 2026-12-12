-- Application document templates (event rules, setup instructions, required forms)
CREATE TABLE IF NOT EXISTS public.document_templates (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('EVENT_RULES', 'SETUP_INSTRUCTIONS', 'REQUIRED_FORM', 'OTHER')),
  description TEXT,
  target_type TEXT NOT NULL CHECK (target_type IN ('HALL', 'BOOKING')),
  target_id TEXT NOT NULL,
  target_label TEXT,
  content_text TEXT,
  file_name TEXT,
  file_path TEXT,
  mime_type TEXT,
  file_size INTEGER,
  attached_by TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_document_templates_target
  ON public.document_templates (target_type, target_id);

ALTER TABLE public.document_templates ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Service role manages document templates" ON public.document_templates;
CREATE POLICY "Service role manages document templates"
  ON public.document_templates
  FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');
