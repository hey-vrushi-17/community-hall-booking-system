-- ==============================================================================
-- CivicSpaces Community Hall Booking & Management System
-- Migration 24: Structured Venue Accessibility Details on Halls
-- ==============================================================================

ALTER TABLE public.halls
  ADD COLUMN IF NOT EXISTS accessibility_details JSONB;
