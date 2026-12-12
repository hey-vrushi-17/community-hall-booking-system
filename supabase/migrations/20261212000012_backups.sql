-- System backup snapshots for scheduled & manual disaster recovery
CREATE TABLE IF NOT EXISTS public.system_backups (
  id TEXT PRIMARY KEY,
  snapshot_code TEXT UNIQUE NOT NULL,
  trigger_type TEXT NOT NULL CHECK (trigger_type IN ('MANUAL', 'SCHEDULED')),
  created_by TEXT NOT NULL,
  record_counts JSONB NOT NULL DEFAULT '{}'::jsonb,
  size_bytes INTEGER NOT NULL DEFAULT 0,
  checksum_sha256 TEXT NOT NULL,
  storage_path TEXT,
  snapshot_payload JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_system_backups_created_at
  ON public.system_backups (created_at DESC);

ALTER TABLE public.system_backups ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Service role manages system backups" ON public.system_backups;
CREATE POLICY "Service role manages system backups"
  ON public.system_backups
  FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');
