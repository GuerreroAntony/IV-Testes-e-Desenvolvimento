-- =====================================================
-- HOTFIX SECURITY: Views + RLS + Edge Functions Audit
-- =====================================================

-- =====================================================
-- PARTE 1: Corrigir Views SECURITY DEFINER → INVOKER
-- =====================================================

-- Drop and recreate influencer_metrics_current with SECURITY INVOKER
DROP VIEW IF EXISTS public.influencer_metrics_current;

CREATE VIEW public.influencer_metrics_current
WITH (security_invoker = true)
AS
SELECT 
  i.id AS influencer_id,
  i.name,
  i.handle,
  i.niche,
  i.status,
  i.profile_photo_url,
  i.language,
  COALESCE(m.followers_count, 0::bigint) AS followers_count,
  COALESCE(m.following_count, 0::bigint) AS following_count,
  COALESCE(m.posts_count, 0) AS posts_count,
  COALESCE(m.reach_7d, 0::bigint) AS reach_7d,
  COALESCE(m.impressions_7d, 0::bigint) AS impressions_7d,
  COALESCE(m.profile_visits_7d, 0::bigint) AS profile_visits_7d,
  COALESCE(m.saves_7d, 0::bigint) AS saves_7d,
  COALESCE(m.shares_7d, 0::bigint) AS shares_7d,
  COALESCE(m.comments_7d, 0::bigint) AS comments_7d,
  COALESCE(m.likes_7d, 0::bigint) AS likes_7d,
  COALESCE(m.engagement_rate, 0::real) AS engagement_rate,
  COALESCE(m.tier, 'micro'::text) AS tier,
  m.updated_at AS metrics_updated_at
FROM influencers i
LEFT JOIN influencer_metrics_sim m ON i.id = m.influencer_id
WHERE i.status = 'Active'::influencer_status_type 
  AND i.deleted_at IS NULL;

-- Drop and recreate pending_intents_view with SECURITY INVOKER
DROP VIEW IF EXISTS public.pending_intents_view;

CREATE VIEW public.pending_intents_view
WITH (security_invoker = true)
AS
SELECT 
  ii.id,
  ii.influencer_id,
  i.name AS influencer_name,
  i.handle AS influencer_handle,
  ii.intent_type,
  ii.status,
  ii.priority,
  ii.trigger_type,
  ii.external_username,
  ii.original_content,
  ii.suggested_text,
  ii.final_text,
  ii.expires_at,
  ii.created_at,
  ii.updated_at,
  (EXTRACT(epoch FROM (now() - ii.created_at)) / 3600::numeric) AS hours_pending,
  CASE
    WHEN ii.expires_at IS NOT NULL AND ii.expires_at < (now() + '02:00:00'::interval) THEN true
    ELSE false
  END AS expiring_soon
FROM interaction_intents ii
JOIN influencers i ON i.id = ii.influencer_id
WHERE ii.status = ANY (ARRAY['pending'::text, 'approved'::text])
ORDER BY
  CASE ii.priority
    WHEN 'urgent'::text THEN 1
    WHEN 'high'::text THEN 2
    WHEN 'medium'::text THEN 3
    WHEN 'low'::text THEN 4
    ELSE NULL::integer
  END, 
  ii.created_at;

-- Drop and recreate user_assets_summary with SECURITY INVOKER
DROP VIEW IF EXISTS public.user_assets_summary;

CREATE VIEW public.user_assets_summary
WITH (security_invoker = true)
AS
SELECT 
  COALESCE(i.user_id, c.user_id) AS user_id,
  COALESCE(i.influencers_count, 0::bigint) AS influencers_count,
  COALESCE(c.campaigns_count, 0::bigint) AS campaigns_count,
  (COALESCE(i.influencers_count, 0::bigint) > 0) AS has_influencers,
  (COALESCE(c.campaigns_count, 0::bigint) > 0) AS has_campaigns,
  c.last_campaign_created_at,
  i.last_influencer_created_at
FROM (
  SELECT 
    influencers.created_by AS user_id,
    count(*) AS influencers_count,
    max(influencers.created_at) AS last_influencer_created_at
  FROM influencers
  WHERE influencers.created_by IS NOT NULL 
    AND influencers.deleted_at IS NULL 
    AND influencers.owner_type = 'user_created'::text
  GROUP BY influencers.created_by
) i
FULL JOIN (
  SELECT 
    campaigns.b2c_user_id AS user_id,
    count(*) AS campaigns_count,
    max(campaigns.created_at) AS last_campaign_created_at
  FROM campaigns
  WHERE campaigns.b2c_user_id IS NOT NULL 
    AND campaigns.campaign_type = 'B2C'::text
  GROUP BY campaigns.b2c_user_id
) c ON i.user_id = c.user_id;

-- =====================================================
-- PARTE 2: Corrigir RLS de auth_sessions
-- =====================================================

-- Remove política pública perigosa
DROP POLICY IF EXISTS "Public access for auth_sessions" ON public.auth_sessions;

-- Apenas admins podem gerenciar sessões
CREATE POLICY "Admins can manage sessions"
ON public.auth_sessions
FOR ALL
TO authenticated
USING (public.is_admin(auth.uid()))
WITH CHECK (public.is_admin(auth.uid()));

-- =====================================================
-- PARTE 3: Corrigir RLS de influencer_credentials
-- =====================================================

-- Remove políticas públicas perigosas
DROP POLICY IF EXISTS "Public read access for credentials" ON public.influencer_credentials;
DROP POLICY IF EXISTS "Public update access for credentials" ON public.influencer_credentials;
DROP POLICY IF EXISTS "Public insert access for credentials" ON public.influencer_credentials;
DROP POLICY IF EXISTS "Public delete access for credentials" ON public.influencer_credentials;

-- Apenas admins podem gerenciar credenciais
CREATE POLICY "Admins can manage credentials"
ON public.influencer_credentials
FOR ALL
TO authenticated
USING (public.is_admin(auth.uid()))
WITH CHECK (public.is_admin(auth.uid()));

-- =====================================================
-- PARTE 4: Corrigir RLS de personas
-- =====================================================

-- Remove políticas públicas perigosas  
DROP POLICY IF EXISTS "Public read access" ON public.personas;
DROP POLICY IF EXISTS "Public update access" ON public.personas;
DROP POLICY IF EXISTS "Public insert access" ON public.personas;
DROP POLICY IF EXISTS "Public delete access" ON public.personas;

-- Admins podem gerenciar todas personas
CREATE POLICY "Admins can manage personas"
ON public.personas
FOR ALL
TO authenticated
USING (public.is_admin(auth.uid()))
WITH CHECK (public.is_admin(auth.uid()));

-- Owners podem ver personas dos seus influencers
CREATE POLICY "Owners can view own influencer personas"
ON public.personas
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM influencers i
    WHERE i.id = personas.influencer_id
    AND i.created_by = auth.uid()
  )
);

-- Brand clients podem ver personas do influencer da marca
CREATE POLICY "Brand clients can view own influencer personas"
ON public.personas
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM influencers i
    JOIN brand_clients bc ON bc.id = i.brand_client_id
    WHERE i.id = personas.influencer_id
    AND bc.user_id = auth.uid()
  )
);

-- =====================================================
-- PARTE 5: Adicionar policy para brand_clients verem influencer da marca
-- =====================================================

-- Brand clients podem ver apenas o influencer vinculado à sua marca
CREATE POLICY "Brand clients can view own brand influencer"
ON public.influencers
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM brand_clients bc
    WHERE bc.id = influencers.brand_client_id
    AND bc.user_id = auth.uid()
  )
);

-- =====================================================
-- PARTE 6: Brand clients podem ver conteúdos do influencer da marca
-- =====================================================

CREATE POLICY "Brand clients can view own influencer content"
ON public.content_items
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM influencers i
    JOIN brand_clients bc ON bc.id = i.brand_client_id
    WHERE i.id = content_items.influencer_id
    AND bc.user_id = auth.uid()
  )
);