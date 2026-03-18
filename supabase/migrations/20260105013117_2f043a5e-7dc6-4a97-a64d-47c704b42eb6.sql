-- Add content_plan fields to influencers table
ALTER TABLE public.influencers 
ADD COLUMN IF NOT EXISTS content_plan JSONB DEFAULT NULL,
ADD COLUMN IF NOT EXISTS content_plan_source TEXT DEFAULT 'ai_default' CHECK (content_plan_source IN ('ai_default', 'custom')),
ADD COLUMN IF NOT EXISTS content_plan_generated_at TIMESTAMPTZ DEFAULT NULL;

-- Add comment explaining the structure
COMMENT ON COLUMN public.influencers.content_plan IS 'JSON structure: {weekly_mix: {StaticPhoto: 2, SelfiePhoto: 1, Reel: 1, Carousel: 1, Story: 2}, posting_days: [1,2,3,4,5], best_times: {feed: {start: "08:30", end: "21:30"}, story: {start: "07:00", end: "22:30"}}, pillars_rotation: ["pillar1", "pillar2", ...]}';

-- Create index for faster queries
CREATE INDEX IF NOT EXISTS idx_influencers_content_plan_source ON public.influencers(content_plan_source);