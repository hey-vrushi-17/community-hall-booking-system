-- ==============================================================================
-- CivicSpaces Community Hall Booking & Management System
-- Migration 22: Event Setup Planning Fields on Bookings
-- ==============================================================================

ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS room_layout TEXT,
  ADD COLUMN IF NOT EXISTS setup_minutes INTEGER NOT NULL DEFAULT 30 CHECK (setup_minutes >= 0 AND setup_minutes <= 240),
  ADD COLUMN IF NOT EXISTS cleanup_minutes INTEGER NOT NULL DEFAULT 30 CHECK (cleanup_minutes >= 0 AND cleanup_minutes <= 240),
  ADD COLUMN IF NOT EXISTS equipment_requests JSONB NOT NULL DEFAULT '[]'::jsonb;
