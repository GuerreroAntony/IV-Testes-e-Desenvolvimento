-- Add B2C Sandbox Mode setting
ALTER TABLE public.settings 
ADD COLUMN IF NOT EXISTS b2c_sandbox_mode boolean NOT NULL DEFAULT false;

-- Create table for simulated metrics per influencer
CREATE TABLE public.influencer_simulated_metrics (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  influencer_id uuid NOT NULL UNIQUE,
  follower_count_simulated integer NOT NULL DEFAULT 0,
  avg_reach_simulated integer NOT NULL DEFAULT 0,
  avg_views_simulated integer NOT NULL DEFAULT 0,
  engagement_rate_simulated numeric(5,2) NOT NULL DEFAULT 0,
  tier text NOT NULL DEFAULT 'micro', -- 'micro', 'medium', 'super'
  is_simulated boolean NOT NULL DEFAULT true,
  variation_seed integer NOT NULL DEFAULT floor(random() * 1000)::integer,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT fk_influencer FOREIGN KEY (influencer_id) REFERENCES public.influencers(id) ON DELETE CASCADE
);

-- Enable RLS
ALTER TABLE public.influencer_simulated_metrics ENABLE ROW LEVEL SECURITY;

-- Create RLS policies
CREATE POLICY "Public read access for simulated_metrics" 
ON public.influencer_simulated_metrics 
FOR SELECT 
USING (true);

CREATE POLICY "Public insert access for simulated_metrics" 
ON public.influencer_simulated_metrics 
FOR INSERT 
WITH CHECK (true);

CREATE POLICY "Public update access for simulated_metrics" 
ON public.influencer_simulated_metrics 
FOR UPDATE 
USING (true);

CREATE POLICY "Public delete access for simulated_metrics" 
ON public.influencer_simulated_metrics 
FOR DELETE 
USING (true);

-- Create function to update timestamp
CREATE OR REPLACE FUNCTION public.update_simulated_metrics_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

-- Create trigger
CREATE TRIGGER update_simulated_metrics_timestamp
BEFORE UPDATE ON public.influencer_simulated_metrics
FOR EACH ROW
EXECUTE FUNCTION public.update_simulated_metrics_updated_at();