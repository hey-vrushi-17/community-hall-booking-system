-- ==============================================================================
-- CivicSpaces Community Hall Booking & Management System
-- Migration 28: Event Reminder Preferences & Dispatch Tracking
-- ==============================================================================

ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS reminder_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS reminder_lead_hours INTEGER CHECK (reminder_lead_hours IS NULL OR (reminder_lead_hours >= 1 AND reminder_lead_hours <= 168)),
  ADD COLUMN IF NOT EXISTS reminder_sent_at TIMESTAMPTZ;
