-- Daily tasks table for Influencer Life module
CREATE TABLE public.influencer_daily_tasks (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  influencer_id UUID NOT NULL REFERENCES public.influencers(id) ON DELETE CASCADE,
  task_date DATE NOT NULL DEFAULT CURRENT_DATE,
  task_type TEXT NOT NULL DEFAULT 'suggestion',
  title TEXT NOT NULL,
  description TEXT,
  channel TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  mode TEXT NOT NULL DEFAULT 'free',
  brand_client_id UUID REFERENCES public.brand_clients(id),
  metadata_json JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Index for efficient daily queries
CREATE INDEX idx_daily_tasks_influencer_date ON public.influencer_daily_tasks(influencer_id, task_date);

-- Enable RLS
ALTER TABLE public.influencer_daily_tasks ENABLE ROW LEVEL SECURITY;

-- Admin full access
CREATE POLICY "Admins can manage daily tasks"
  ON public.influencer_daily_tasks
  FOR ALL
  USING (public.is_admin(auth.uid()));

-- Service role (edge functions) can insert
CREATE POLICY "Service role full access on daily tasks"
  ON public.influencer_daily_tasks
  FOR ALL
  USING (true)
  WITH CHECK (true);

-- Trigger for updated_at
CREATE TRIGGER update_daily_tasks_updated_at
  BEFORE UPDATE ON public.influencer_daily_tasks
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Also ensure influencer_life_modes has admin RLS if missing
CREATE POLICY "Admins can manage life modes"
  ON public.influencer_life_modes
  FOR ALL
  USING (public.is_admin(auth.uid()));
