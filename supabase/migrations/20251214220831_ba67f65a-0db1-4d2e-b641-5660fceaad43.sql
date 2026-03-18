-- Add automation settings fields
ALTER TABLE public.settings
ADD COLUMN IF NOT EXISTS auto_generate_content boolean NOT NULL DEFAULT true,
ADD COLUMN IF NOT EXISTS auto_generate_visual boolean NOT NULL DEFAULT true,
ADD COLUMN IF NOT EXISTS auto_schedule_posts boolean NOT NULL DEFAULT true,
ADD COLUMN IF NOT EXISTS visual_provider_default text NOT NULL DEFAULT 'LovableAI',
ADD COLUMN IF NOT EXISTS max_visual_jobs_per_run integer NOT NULL DEFAULT 10;