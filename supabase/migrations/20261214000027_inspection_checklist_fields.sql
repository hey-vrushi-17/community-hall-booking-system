-- ==============================================================================
-- CivicSpaces Community Hall Booking & Management System
-- Migration 27: Cleanliness, Equipment Condition & Before/After Inspection Checklist
-- ==============================================================================

ALTER TABLE public.damage_reports
  ADD COLUMN IF NOT EXISTS cleanliness_rating TEXT DEFAULT 'GOOD' CHECK (cleanliness_rating IN ('GOOD', 'FAIR', 'NEEDS_CLEANING')),
  ADD COLUMN IF NOT EXISTS equipment_condition TEXT DEFAULT 'INTACT' CHECK (equipment_condition IN ('INTACT', 'MINOR_WEAR', 'DAMAGED')),
  ADD COLUMN IF NOT EXISTS inspection_checklist JSONB NOT NULL DEFAULT '[]'::jsonb;
