-- =====================================================
-- INFLUENCER SUBSCRIPTION SYSTEM
-- Plans are per-influencer, not per-client
-- =====================================================

-- 1. Influencer Subscriptions (links influencer to a plan)
CREATE TABLE public.influencer_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  influencer_id UUID NOT NULL REFERENCES public.influencers(id) ON DELETE CASCADE,
  brand_client_id UUID REFERENCES public.brand_clients(id) ON DELETE SET NULL,
  plan_id UUID NOT NULL REFERENCES public.brand_plans(id),
  
  -- Pricing
  agreed_monthly_price NUMERIC(10,2),
  
  -- Cycle management
  cycle_start DATE NOT NULL DEFAULT CURRENT_DATE,
  cycle_end DATE NOT NULL DEFAULT (CURRENT_DATE + INTERVAL '30 days'),
  
  -- Cadence: weekly limits per content type
  weekly_posts_limit INTEGER NOT NULL DEFAULT 3,
  weekly_stories_limit INTEGER NOT NULL DEFAULT 5,
  weekly_videos_limit INTEGER NOT NULL DEFAULT 2,
  
  -- Status
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'grace', 'suspended', 'cancelled')),
  is_manual_payment BOOLEAN DEFAULT true,
  last_payment_at TIMESTAMPTZ,
  
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  
  UNIQUE(influencer_id)
);

-- 2. Influencer Credits Ledger (per-influencer credit tracking)
CREATE TYPE public.influencer_credit_type AS ENUM ('static_post', 'story', 'video');

CREATE TABLE public.influencer_credits_ledger (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  influencer_id UUID NOT NULL REFERENCES public.influencers(id) ON DELETE CASCADE,
  subscription_id UUID REFERENCES public.influencer_subscriptions(id) ON DELETE SET NULL,
  
  credit_type public.influencer_credit_type NOT NULL,
  delta INTEGER NOT NULL, -- positive = grant, negative = consume
  
  cycle_key TEXT NOT NULL, -- YYYY-MM format
  reason TEXT NOT NULL,
  origin TEXT NOT NULL DEFAULT 'manual' CHECK (origin IN ('manual', 'plan_grant', 'content_factory', 'refund', 'adjustment')),
  
  ref_table TEXT,
  ref_id UUID,
  
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. Weekly Slots Tracker (tracks usage per week)
CREATE TABLE public.influencer_weekly_slots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  influencer_id UUID NOT NULL REFERENCES public.influencers(id) ON DELETE CASCADE,
  
  week_key TEXT NOT NULL, -- YYYY-WW format (ISO week)
  
  posts_used INTEGER NOT NULL DEFAULT 0,
  posts_limit INTEGER NOT NULL DEFAULT 3,
  stories_used INTEGER NOT NULL DEFAULT 0,
  stories_limit INTEGER NOT NULL DEFAULT 5,
  videos_used INTEGER NOT NULL DEFAULT 0,
  videos_limit INTEGER NOT NULL DEFAULT 2,
  
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  
  UNIQUE(influencer_id, week_key)
);

-- 4. Add cadence fields to brand_plans (if not exists)
ALTER TABLE public.brand_plans 
ADD COLUMN IF NOT EXISTS weekly_posts INTEGER DEFAULT 3,
ADD COLUMN IF NOT EXISTS weekly_stories INTEGER DEFAULT 5,
ADD COLUMN IF NOT EXISTS weekly_videos INTEGER DEFAULT 2;

-- Update existing plans with default cadences
UPDATE public.brand_plans SET
  weekly_posts = CASE 
    WHEN code LIKE 'STARTER%' THEN 3
    WHEN code LIKE 'GROWTH%' THEN 5
    WHEN code LIKE 'PRO%' THEN 7
    ELSE 3
  END,
  weekly_stories = CASE 
    WHEN code LIKE 'STARTER%' THEN 3
    WHEN code LIKE 'GROWTH%' THEN 5
    WHEN code LIKE 'PRO%' THEN 7
    ELSE 3
  END,
  weekly_videos = CASE 
    WHEN code LIKE '%VIDEO%' OR code LIKE '%FULL%' THEN 
      CASE 
        WHEN code LIKE 'STARTER%' THEN 2
        WHEN code LIKE 'GROWTH%' THEN 5
        WHEN code LIKE 'PRO%' THEN 7
        ELSE 2
      END
    ELSE 0
  END
WHERE weekly_posts IS NULL OR weekly_stories IS NULL OR weekly_videos IS NULL;

-- 5. Function to get influencer credit balance
CREATE OR REPLACE FUNCTION public.get_influencer_credit_balance(
  _influencer_id UUID,
  _credit_type TEXT,
  _cycle_key TEXT DEFAULT NULL
)
RETURNS INTEGER
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT COALESCE(SUM(delta), 0)::INTEGER
  FROM public.influencer_credits_ledger
  WHERE influencer_id = _influencer_id
    AND credit_type::TEXT = _credit_type
    AND (_cycle_key IS NULL OR cycle_key = _cycle_key)
$$;

-- 6. Function to check if weekly slot is available
CREATE OR REPLACE FUNCTION public.check_weekly_slot_available(
  _influencer_id UUID,
  _content_type TEXT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  current_week TEXT;
  slot_record RECORD;
BEGIN
  -- Get current ISO week key
  current_week := to_char(CURRENT_DATE, 'IYYY-IW');
  
  -- Get or check weekly slots
  SELECT * INTO slot_record
  FROM public.influencer_weekly_slots
  WHERE influencer_id = _influencer_id
    AND week_key = current_week;
  
  -- If no record exists, slot is available
  IF slot_record IS NULL THEN
    RETURN TRUE;
  END IF;
  
  -- Check based on content type
  IF _content_type = 'FeedPost' OR _content_type = 'static_post' THEN
    RETURN slot_record.posts_used < slot_record.posts_limit;
  ELSIF _content_type = 'Story' OR _content_type = 'story' THEN
    RETURN slot_record.stories_used < slot_record.stories_limit;
  ELSIF _content_type = 'VideoShort' OR _content_type = 'video' THEN
    RETURN slot_record.videos_used < slot_record.videos_limit;
  ELSE
    RETURN TRUE;
  END IF;
END;
$$;

-- 7. Function to consume weekly slot
CREATE OR REPLACE FUNCTION public.consume_weekly_slot(
  _influencer_id UUID,
  _content_type TEXT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  current_week TEXT;
  sub_record RECORD;
BEGIN
  -- Get current ISO week key
  current_week := to_char(CURRENT_DATE, 'IYYY-IW');
  
  -- Get subscription for limits
  SELECT * INTO sub_record
  FROM public.influencer_subscriptions
  WHERE influencer_id = _influencer_id
    AND status = 'active';
  
  -- Create or update weekly slots record
  INSERT INTO public.influencer_weekly_slots (
    influencer_id, week_key, 
    posts_limit, stories_limit, videos_limit
  )
  VALUES (
    _influencer_id, current_week,
    COALESCE(sub_record.weekly_posts_limit, 3),
    COALESCE(sub_record.weekly_stories_limit, 5),
    COALESCE(sub_record.weekly_videos_limit, 2)
  )
  ON CONFLICT (influencer_id, week_key) DO NOTHING;
  
  -- Increment the appropriate counter
  IF _content_type = 'FeedPost' OR _content_type = 'static_post' THEN
    UPDATE public.influencer_weekly_slots
    SET posts_used = posts_used + 1, updated_at = now()
    WHERE influencer_id = _influencer_id AND week_key = current_week
      AND posts_used < posts_limit;
  ELSIF _content_type = 'Story' OR _content_type = 'story' THEN
    UPDATE public.influencer_weekly_slots
    SET stories_used = stories_used + 1, updated_at = now()
    WHERE influencer_id = _influencer_id AND week_key = current_week
      AND stories_used < stories_limit;
  ELSIF _content_type = 'VideoShort' OR _content_type = 'video' THEN
    UPDATE public.influencer_weekly_slots
    SET videos_used = videos_used + 1, updated_at = now()
    WHERE influencer_id = _influencer_id AND week_key = current_week
      AND videos_used < videos_limit;
  END IF;
  
  RETURN FOUND;
END;
$$;

-- 8. Triggers for updated_at
CREATE TRIGGER update_influencer_subscriptions_updated_at
  BEFORE UPDATE ON public.influencer_subscriptions
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_influencer_weekly_slots_updated_at
  BEFORE UPDATE ON public.influencer_weekly_slots
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- 9. RLS Policies
ALTER TABLE public.influencer_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.influencer_credits_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.influencer_weekly_slots ENABLE ROW LEVEL SECURITY;

-- Admin full access
CREATE POLICY "Admin full access to influencer_subscriptions"
  ON public.influencer_subscriptions FOR ALL
  USING (public.is_admin(auth.uid()));

CREATE POLICY "Admin full access to influencer_credits_ledger"
  ON public.influencer_credits_ledger FOR ALL
  USING (public.is_admin(auth.uid()));

CREATE POLICY "Admin full access to influencer_weekly_slots"
  ON public.influencer_weekly_slots FOR ALL
  USING (public.is_admin(auth.uid()));

-- Owners can view their influencer data
CREATE POLICY "Owners can view their influencer subscriptions"
  ON public.influencer_subscriptions FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.influencers i
      WHERE i.id = influencer_subscriptions.influencer_id
        AND i.created_by = auth.uid()
    )
  );

CREATE POLICY "Owners can view their influencer credits"
  ON public.influencer_credits_ledger FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.influencers i
      WHERE i.id = influencer_credits_ledger.influencer_id
        AND i.created_by = auth.uid()
    )
  );

CREATE POLICY "Owners can view their influencer weekly slots"
  ON public.influencer_weekly_slots FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.influencers i
      WHERE i.id = influencer_weekly_slots.influencer_id
        AND i.created_by = auth.uid()
    )
  );

-- Brand clients can view their influencer data
CREATE POLICY "Brand clients can view their influencer subscriptions"
  ON public.influencer_subscriptions FOR SELECT
  USING (
    brand_client_id IN (
      SELECT id FROM public.brand_clients WHERE user_id = auth.uid()
    )
  );

-- 10. Indexes for performance
CREATE INDEX idx_influencer_subscriptions_influencer ON public.influencer_subscriptions(influencer_id);
CREATE INDEX idx_influencer_subscriptions_status ON public.influencer_subscriptions(status);
CREATE INDEX idx_influencer_credits_ledger_influencer ON public.influencer_credits_ledger(influencer_id);
CREATE INDEX idx_influencer_credits_ledger_cycle ON public.influencer_credits_ledger(cycle_key);
CREATE INDEX idx_influencer_weekly_slots_influencer_week ON public.influencer_weekly_slots(influencer_id, week_key);