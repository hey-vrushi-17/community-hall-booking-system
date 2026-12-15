-- ==============================================================================
-- CivicSpaces Community Hall Booking & Management System
-- Migration 25: Preferred Language for Booking Notices & Emails
-- ==============================================================================

ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS preferred_language TEXT NOT NULL DEFAULT 'en'
  CHECK (preferred_language IN ('en', 'kn'));
