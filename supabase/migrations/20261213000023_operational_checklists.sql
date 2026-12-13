-- ==============================================================================
-- CivicSpaces Community Hall Booking & Management System
-- Migration 23: Operational Checklists (Opening, Closing, Cleaning, Safety, Equipment Return)
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.operational_checklist_items (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  booking_id TEXT NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
  booking_reference TEXT NOT NULL,
  hall_id TEXT NOT NULL REFERENCES public.halls(id) ON DELETE CASCADE,
  category TEXT NOT NULL CHECK (category IN ('OPENING', 'CLOSING', 'CLEANING', 'SAFETY', 'EQUIPMENT_RETURN')),
  title TEXT NOT NULL,
  is_completed BOOLEAN NOT NULL DEFAULT FALSE,
  completed_by TEXT,
  completed_at TIMESTAMPTZ,
  has_issue BOOLEAN NOT NULL DEFAULT FALSE,
  issue_notes TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_operational_checklist_booking
  ON public.operational_checklist_items(booking_id, category, sort_order);

ALTER TABLE public.operational_checklist_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Staff and admins can manage operational checklists" ON public.operational_checklist_items;
CREATE POLICY "Staff and admins can manage operational checklists"
  ON public.operational_checklist_items FOR ALL
  USING (public.is_admin_or_staff())
  WITH CHECK (public.is_admin_or_staff());
