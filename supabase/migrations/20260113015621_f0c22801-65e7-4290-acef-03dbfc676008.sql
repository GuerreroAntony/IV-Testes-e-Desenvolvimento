-- Extend campaign_influencers to track approval status per influencer
ALTER TABLE public.campaign_influencers
ADD COLUMN IF NOT EXISTS owner_approval_status text DEFAULT 'not_required' CHECK (owner_approval_status IN ('not_required', 'pending', 'approved', 'rejected')),
ADD COLUMN IF NOT EXISTS owner_approved_at timestamp with time zone,
ADD COLUMN IF NOT EXISTS owner_rejected_at timestamp with time zone,
ADD COLUMN IF NOT EXISTS rejection_reason text,
ADD COLUMN IF NOT EXISTS token_cost integer DEFAULT 0,
ADD COLUMN IF NOT EXISTS owner_revenue integer DEFAULT 0,
ADD COLUMN IF NOT EXISTS revenue_paid_at timestamp with time zone;

-- Create owner_earnings table to track influencer owner earnings
CREATE TABLE IF NOT EXISTS public.owner_earnings (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  influencer_id uuid NOT NULL REFERENCES public.influencers(id) ON DELETE CASCADE,
  campaign_id uuid NOT NULL REFERENCES public.campaigns(id) ON DELETE CASCADE,
  campaign_influencer_id uuid NOT NULL REFERENCES public.campaign_influencers(id) ON DELETE CASCADE,
  amount integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'credited', 'paid', 'cancelled')),
  credited_at timestamp with time zone,
  paid_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

-- Enable RLS on owner_earnings
ALTER TABLE public.owner_earnings ENABLE ROW LEVEL SECURITY;

-- Create RLS policies for owner_earnings
CREATE POLICY "Public read access for owner_earnings" ON public.owner_earnings FOR SELECT USING (true);
CREATE POLICY "Public insert access for owner_earnings" ON public.owner_earnings FOR INSERT WITH CHECK (true);
CREATE POLICY "Public update access for owner_earnings" ON public.owner_earnings FOR UPDATE USING (true);
CREATE POLICY "Public delete access for owner_earnings" ON public.owner_earnings FOR DELETE USING (true);

-- Add indexes for performance
CREATE INDEX IF NOT EXISTS idx_campaign_influencers_owner_approval ON public.campaign_influencers(owner_approval_status);
CREATE INDEX IF NOT EXISTS idx_owner_earnings_influencer ON public.owner_earnings(influencer_id);
CREATE INDEX IF NOT EXISTS idx_owner_earnings_campaign ON public.owner_earnings(campaign_id);
CREATE INDEX IF NOT EXISTS idx_owner_earnings_status ON public.owner_earnings(status);

-- Add comments for documentation
COMMENT ON COLUMN public.campaign_influencers.owner_approval_status IS 'not_required = internal influencer, pending/approved/rejected = user-created influencer';
COMMENT ON COLUMN public.campaign_influencers.token_cost IS 'Token cost for this influencer participation';
COMMENT ON COLUMN public.campaign_influencers.owner_revenue IS 'Revenue share for the influencer owner';
COMMENT ON TABLE public.owner_earnings IS 'Tracks earnings for owners of user-created influencers from campaigns';