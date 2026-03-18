-- Create enums for select fields
CREATE TYPE public.niche_type AS ENUM ('Food', 'Fitness', 'Parenthood', 'Fashion', 'Lifestyle');
CREATE TYPE public.posting_frequency_type AS ENUM ('Daily', '5xWeek', '3xWeek');
CREATE TYPE public.influencer_status_type AS ENUM ('Active', 'Paused');
CREATE TYPE public.risk_level_type AS ENUM ('Low', 'Medium', 'High');
CREATE TYPE public.content_type AS ENUM ('FeedPost', 'Story', 'ReplySuggestion');
CREATE TYPE public.content_status_type AS ENUM ('Draft', 'Approved', 'Scheduled', 'Published', 'Failed');
CREATE TYPE public.campaign_status_type AS ENUM ('Draft', 'Active', 'Completed', 'Paused');
CREATE TYPE public.event_type AS ENUM ('PersonaGenerated', 'ContentGenerated', 'Scheduled', 'Published', 'ReplyPosted', 'Paused', 'Error');

-- Create Influencers table
CREATE TABLE public.influencers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  handle TEXT NOT NULL UNIQUE,
  niche niche_type NOT NULL,
  tone TEXT,
  posting_frequency posting_frequency_type NOT NULL DEFAULT 'Daily',
  status influencer_status_type NOT NULL DEFAULT 'Active',
  risk_level risk_level_type NOT NULL DEFAULT 'Low',
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create Personas table (1:1 with Influencers)
CREATE TABLE public.personas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  influencer_id UUID NOT NULL UNIQUE REFERENCES public.influencers(id) ON DELETE CASCADE,
  bio TEXT,
  voice_style TEXT,
  content_pillars JSONB,
  do_list TEXT,
  dont_list TEXT,
  forbidden_topics TEXT,
  hashtag_rules TEXT,
  cta_style TEXT,
  visual_guidelines TEXT,
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create Campaigns table
CREATE TABLE public.campaigns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  objective TEXT,
  cta TEXT,
  start_date DATE,
  end_date DATE,
  status campaign_status_type NOT NULL DEFAULT 'Draft',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create Campaign-Influencer junction table (N:M)
CREATE TABLE public.campaign_influencers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES public.campaigns(id) ON DELETE CASCADE,
  influencer_id UUID NOT NULL REFERENCES public.influencers(id) ON DELETE CASCADE,
  UNIQUE(campaign_id, influencer_id)
);

-- Create ContentItems table
CREATE TABLE public.content_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  influencer_id UUID NOT NULL REFERENCES public.influencers(id) ON DELETE CASCADE,
  type content_type NOT NULL,
  topic TEXT,
  hook_a TEXT,
  hook_b TEXT,
  caption_v1 TEXT,
  caption_v2 TEXT,
  caption_v3 TEXT,
  media_prompt TEXT,
  hashtags TEXT,
  cta TEXT,
  status content_status_type NOT NULL DEFAULT 'Draft',
  scheduled_window_start TIME,
  scheduled_window_end TIME,
  scheduled_at TIMESTAMP WITH TIME ZONE,
  published_at TIMESTAMP WITH TIME ZONE,
  campaign_id UUID REFERENCES public.campaigns(id) ON DELETE SET NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create SafetyRules table (1:1 with Influencers)
CREATE TABLE public.safety_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  influencer_id UUID NOT NULL UNIQUE REFERENCES public.influencers(id) ON DELETE CASCADE,
  max_posts_per_day INTEGER NOT NULL DEFAULT 1,
  max_replies_per_day INTEGER NOT NULL DEFAULT 10,
  reply_delay_min_seconds INTEGER NOT NULL DEFAULT 40,
  reply_delay_max_seconds INTEGER NOT NULL DEFAULT 220,
  cooldown_on_spike BOOLEAN NOT NULL DEFAULT true,
  spike_threshold_percent INTEGER NOT NULL DEFAULT 200,
  pause_reason TEXT,
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create ActivityLogs table
CREATE TABLE public.activity_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  influencer_id UUID REFERENCES public.influencers(id) ON DELETE SET NULL,
  event_type event_type NOT NULL,
  message TEXT,
  payload JSONB,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS on all tables (making them publicly readable for this MVP without auth)
ALTER TABLE public.influencers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.personas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campaign_influencers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.content_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.safety_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;

-- Create public access policies for MVP (no auth required)
CREATE POLICY "Public read access" ON public.influencers FOR SELECT USING (true);
CREATE POLICY "Public insert access" ON public.influencers FOR INSERT WITH CHECK (true);
CREATE POLICY "Public update access" ON public.influencers FOR UPDATE USING (true);
CREATE POLICY "Public delete access" ON public.influencers FOR DELETE USING (true);

CREATE POLICY "Public read access" ON public.personas FOR SELECT USING (true);
CREATE POLICY "Public insert access" ON public.personas FOR INSERT WITH CHECK (true);
CREATE POLICY "Public update access" ON public.personas FOR UPDATE USING (true);
CREATE POLICY "Public delete access" ON public.personas FOR DELETE USING (true);

CREATE POLICY "Public read access" ON public.campaigns FOR SELECT USING (true);
CREATE POLICY "Public insert access" ON public.campaigns FOR INSERT WITH CHECK (true);
CREATE POLICY "Public update access" ON public.campaigns FOR UPDATE USING (true);
CREATE POLICY "Public delete access" ON public.campaigns FOR DELETE USING (true);

CREATE POLICY "Public read access" ON public.campaign_influencers FOR SELECT USING (true);
CREATE POLICY "Public insert access" ON public.campaign_influencers FOR INSERT WITH CHECK (true);
CREATE POLICY "Public update access" ON public.campaign_influencers FOR UPDATE USING (true);
CREATE POLICY "Public delete access" ON public.campaign_influencers FOR DELETE USING (true);

CREATE POLICY "Public read access" ON public.content_items FOR SELECT USING (true);
CREATE POLICY "Public insert access" ON public.content_items FOR INSERT WITH CHECK (true);
CREATE POLICY "Public update access" ON public.content_items FOR UPDATE USING (true);
CREATE POLICY "Public delete access" ON public.content_items FOR DELETE USING (true);

CREATE POLICY "Public read access" ON public.safety_rules FOR SELECT USING (true);
CREATE POLICY "Public insert access" ON public.safety_rules FOR INSERT WITH CHECK (true);
CREATE POLICY "Public update access" ON public.safety_rules FOR UPDATE USING (true);
CREATE POLICY "Public delete access" ON public.safety_rules FOR DELETE USING (true);

CREATE POLICY "Public read access" ON public.activity_logs FOR SELECT USING (true);
CREATE POLICY "Public insert access" ON public.activity_logs FOR INSERT WITH CHECK (true);
CREATE POLICY "Public update access" ON public.activity_logs FOR UPDATE USING (true);
CREATE POLICY "Public delete access" ON public.activity_logs FOR DELETE USING (true);

-- Create updated_at trigger function
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Add triggers for updated_at
CREATE TRIGGER update_personas_updated_at
  BEFORE UPDATE ON public.personas
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_safety_rules_updated_at
  BEFORE UPDATE ON public.safety_rules
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();