
-- Fix RLS on influencers table
DROP POLICY IF EXISTS "Brand clients can view own brand influencer" ON public.influencers;
CREATE POLICY "Brand clients can view own brand influencer"
ON public.influencers FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.influencer_clients ic
    JOIN public.brand_clients bc ON bc.id = ic.client_id
    WHERE ic.influencer_id = influencers.id AND bc.user_id = auth.uid()
  )
);

-- Fix RLS on personas table
DROP POLICY IF EXISTS "Brand clients can view own influencer personas" ON public.personas;
CREATE POLICY "Brand clients can view own influencer personas"
ON public.personas FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.influencer_clients ic
    JOIN public.brand_clients bc ON bc.id = ic.client_id
    WHERE ic.influencer_id = personas.influencer_id AND bc.user_id = auth.uid()
  )
);

-- Fix RLS on content_items table
DROP POLICY IF EXISTS "Brand clients can view own influencer content" ON public.content_items;
CREATE POLICY "Brand clients can view own influencer content"
ON public.content_items FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.influencer_clients ic
    JOIN public.brand_clients bc ON bc.id = ic.client_id
    WHERE ic.influencer_id = content_items.influencer_id AND bc.user_id = auth.uid()
  )
);

-- Fix RLS on influencer_subscriptions table
DROP POLICY IF EXISTS "Brand clients can view their influencer subscriptions" ON public.influencer_subscriptions;
CREATE POLICY "Brand clients can view their influencer subscriptions"
ON public.influencer_subscriptions FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.influencer_clients ic
    JOIN public.brand_clients bc ON bc.id = ic.client_id
    WHERE ic.influencer_id = influencer_subscriptions.influencer_id AND bc.user_id = auth.uid()
  )
);

-- Fix RLS on influencer_content_schedule table
DROP POLICY IF EXISTS "Brand clients can view their influencer schedule" ON public.influencer_content_schedule;
CREATE POLICY "Brand clients can view their influencer schedule"
ON public.influencer_content_schedule FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.influencer_clients ic
    JOIN public.brand_clients bc ON bc.id = ic.client_id
    WHERE ic.influencer_id = influencer_content_schedule.influencer_id AND bc.user_id = auth.uid()
  )
);

-- Fix RLS on campaign_influencers table
DROP POLICY IF EXISTS "Campaign influencers visibility" ON public.campaign_influencers;
CREATE POLICY "Campaign influencers visibility"
ON public.campaign_influencers FOR SELECT TO authenticated
USING (
  is_admin(auth.uid())
  OR influencer_id IN (SELECT i.id FROM influencers i WHERE i.created_by = auth.uid())
  OR campaign_id IN (SELECT c.id FROM campaigns c WHERE c.b2c_user_id = auth.uid())
  OR influencer_id IN (
    SELECT ic.influencer_id FROM public.influencer_clients ic
    JOIN public.brand_clients bc ON bc.id = ic.client_id
    WHERE bc.user_id = auth.uid()
  )
);
