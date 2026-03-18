-- Create new table for daily content schedule slots
CREATE TABLE IF NOT EXISTS public.influencer_content_schedule (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  influencer_id UUID NOT NULL REFERENCES public.influencers(id) ON DELETE CASCADE,
  subscription_id UUID REFERENCES public.influencer_subscriptions(id) ON DELETE SET NULL,
  scheduled_for TIMESTAMP WITH TIME ZONE NOT NULL,
  content_type TEXT NOT NULL CHECK (content_type IN ('feed', 'story', 'video')),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'generating', 'delivered', 'skipped_no_balance', 'skipped_disabled', 'failed')),
  delivered_content_item_id UUID REFERENCES public.content_items(id) ON DELETE SET NULL,
  skip_reason TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  
  -- Prevent duplicate slots for same time/type
  UNIQUE(influencer_id, scheduled_for, content_type)
);

-- Enable RLS
ALTER TABLE public.influencer_content_schedule ENABLE ROW LEVEL SECURITY;

-- Admin full access
CREATE POLICY "Admin full access to influencer_content_schedule"
ON public.influencer_content_schedule
FOR ALL
USING (is_admin(auth.uid()));

-- Owners can view their influencer schedule
CREATE POLICY "Owners can view their influencer schedule"
ON public.influencer_content_schedule
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM influencers i
    WHERE i.id = influencer_content_schedule.influencer_id
    AND i.created_by = auth.uid()
  )
);

-- Brand clients can view their influencer schedule
CREATE POLICY "Brand clients can view their influencer schedule"
ON public.influencer_content_schedule
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM influencers i
    JOIN brand_clients bc ON bc.id = i.brand_client_id
    WHERE i.id = influencer_content_schedule.influencer_id
    AND bc.user_id = auth.uid()
  )
);

-- Create index for efficient queries
CREATE INDEX idx_influencer_content_schedule_pending 
ON public.influencer_content_schedule(influencer_id, scheduled_for, status) 
WHERE status = 'pending';

CREATE INDEX idx_influencer_content_schedule_date 
ON public.influencer_content_schedule(scheduled_for);

-- Add trigger for updated_at
CREATE TRIGGER update_influencer_content_schedule_updated_at
BEFORE UPDATE ON public.influencer_content_schedule
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();