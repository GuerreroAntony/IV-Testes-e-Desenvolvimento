-- Add automation control columns to settings table
ALTER TABLE public.settings
ADD COLUMN IF NOT EXISTS automation_enabled boolean NOT NULL DEFAULT true,
ADD COLUMN IF NOT EXISTS content_factory_enabled boolean NOT NULL DEFAULT true,
ADD COLUMN IF NOT EXISTS visual_factory_enabled boolean NOT NULL DEFAULT true,
ADD COLUMN IF NOT EXISTS scheduler_enabled boolean NOT NULL DEFAULT true,
ADD COLUMN IF NOT EXISTS pause_reason text,
ADD COLUMN IF NOT EXISTS paused_at timestamp with time zone;

-- Add AutomationBlocked to event_type enum
ALTER TYPE public.event_type ADD VALUE IF NOT EXISTS 'AutomationBlocked';