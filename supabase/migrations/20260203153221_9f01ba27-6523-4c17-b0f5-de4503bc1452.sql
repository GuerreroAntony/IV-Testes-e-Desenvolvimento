-- =====================================================
-- ETAPA 3: CAMPANHA INTERNA B2B - MODELO DE DADOS
-- =====================================================

-- 1) Adicionar coluna owner_brand_client_id na campaigns
ALTER TABLE public.campaigns 
ADD COLUMN IF NOT EXISTS owner_brand_client_id uuid REFERENCES public.brand_clients(id);

-- 2) Criar tabela campaign_assets para armazenar peças geradas
CREATE TABLE public.campaign_assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id uuid NOT NULL REFERENCES public.campaigns(id) ON DELETE CASCADE,
  influencer_id uuid NOT NULL REFERENCES public.influencers(id),
  brand_client_id uuid NOT NULL REFERENCES public.brand_clients(id),
  format text NOT NULL CHECK (format IN ('feed', 'story', 'reels')),
  aspect_ratio text DEFAULT '1:1',
  status text NOT NULL DEFAULT 'preview' CHECK (status IN ('preview', 'approved', 'failed')),
  image_url text,
  caption_text text,
  retries_text integer NOT NULL DEFAULT 0,
  retries_visual integer NOT NULL DEFAULT 0,
  content_item_id uuid REFERENCES public.content_items(id),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  approved_at timestamptz
);

-- 3) Enable RLS
ALTER TABLE public.campaign_assets ENABLE ROW LEVEL SECURITY;

-- 4) RLS Policies for campaign_assets

-- Admins can manage all
CREATE POLICY "Admins can manage campaign_assets"
ON public.campaign_assets
FOR ALL
TO authenticated
USING (public.is_admin(auth.uid()))
WITH CHECK (public.is_admin(auth.uid()));

-- Brand clients can view their own assets
CREATE POLICY "Brand clients can view own campaign_assets"
ON public.campaign_assets
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM brand_clients bc
    WHERE bc.id = campaign_assets.brand_client_id
    AND bc.user_id = auth.uid()
  )
);

-- Brand clients can insert their own assets (via edge function or directly)
CREATE POLICY "Brand clients can insert own campaign_assets"
ON public.campaign_assets
FOR INSERT
TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1 FROM brand_clients bc
    WHERE bc.id = campaign_assets.brand_client_id
    AND bc.user_id = auth.uid()
  )
);

-- Brand clients can update their own assets
CREATE POLICY "Brand clients can update own campaign_assets"
ON public.campaign_assets
FOR UPDATE
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM brand_clients bc
    WHERE bc.id = campaign_assets.brand_client_id
    AND bc.user_id = auth.uid()
  )
);

-- 5) Add index for performance
CREATE INDEX idx_campaign_assets_brand_client ON public.campaign_assets(brand_client_id);
CREATE INDEX idx_campaign_assets_campaign ON public.campaign_assets(campaign_id);

-- 6) Update campaigns RLS to allow brand clients to manage their own internal campaigns
CREATE POLICY "Brand clients can view own internal campaigns"
ON public.campaigns
FOR SELECT
TO authenticated
USING (
  campaign_type = 'internal_b2b' AND
  EXISTS (
    SELECT 1 FROM brand_clients bc
    WHERE bc.id = campaigns.owner_brand_client_id
    AND bc.user_id = auth.uid()
  )
);

CREATE POLICY "Brand clients can insert own internal campaigns"
ON public.campaigns
FOR INSERT
TO authenticated
WITH CHECK (
  campaign_type = 'internal_b2b' AND
  EXISTS (
    SELECT 1 FROM brand_clients bc
    WHERE bc.id = owner_brand_client_id
    AND bc.user_id = auth.uid()
  )
);

CREATE POLICY "Brand clients can update own internal campaigns"
ON public.campaigns
FOR UPDATE
TO authenticated
USING (
  campaign_type = 'internal_b2b' AND
  EXISTS (
    SELECT 1 FROM brand_clients bc
    WHERE bc.id = campaigns.owner_brand_client_id
    AND bc.user_id = auth.uid()
  )
);

-- 7) Add content_source column to content_items for tracking origin
ALTER TABLE public.content_items 
ADD COLUMN IF NOT EXISTS content_source text DEFAULT 'organic';

-- Comment: content_source can be 'organic', 'internal_campaign', 'external_campaign'