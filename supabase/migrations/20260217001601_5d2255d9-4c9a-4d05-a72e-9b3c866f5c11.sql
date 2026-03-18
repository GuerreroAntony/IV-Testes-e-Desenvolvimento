
-- Add is_backlog flag to content_items
ALTER TABLE public.content_items ADD COLUMN IF NOT EXISTS is_backlog boolean NOT NULL DEFAULT false;

-- Add backlog fields to posting_rules
ALTER TABLE public.posting_rules ADD COLUMN IF NOT EXISTS backlog_mode_enabled boolean NOT NULL DEFAULT false;
ALTER TABLE public.posting_rules ADD COLUMN IF NOT EXISTS backlog_posts_per_day integer NOT NULL DEFAULT 1;
ALTER TABLE public.posting_rules ADD COLUMN IF NOT EXISTS backlog_stories_per_day integer NOT NULL DEFAULT 1;
ALTER TABLE public.posting_rules ADD COLUMN IF NOT EXISTS backlog_reels_per_week integer NOT NULL DEFAULT 0;
ALTER TABLE public.posting_rules ADD COLUMN IF NOT EXISTS backlog_window_start time NOT NULL DEFAULT '09:00:00';
ALTER TABLE public.posting_rules ADD COLUMN IF NOT EXISTS backlog_window_end time NOT NULL DEFAULT '21:00:00';
ALTER TABLE public.posting_rules ADD COLUMN IF NOT EXISTS backlog_only boolean NOT NULL DEFAULT false;

-- Index for efficient backlog queries
CREATE INDEX IF NOT EXISTS idx_content_items_backlog ON public.content_items (influencer_id, is_backlog, status) WHERE is_backlog = true;
