-- ============================================
-- MIGRATION: B2B Official Plans + Price Override
-- ============================================

-- 1) Add new columns to brand_plans
ALTER TABLE public.brand_plans 
ADD COLUMN IF NOT EXISTS tier text CHECK (tier IN ('starter', 'growth', 'pro')),
ADD COLUMN IF NOT EXISTS content_type text CHECK (content_type IN ('image', 'video', 'full')),
ADD COLUMN IF NOT EXISTS monthly_stories integer DEFAULT 0,
ADD COLUMN IF NOT EXISTS campaign_revenue_share_percent integer DEFAULT 40,
ADD COLUMN IF NOT EXISTS display_order integer DEFAULT 100;

-- 2) Add new columns to brand_subscriptions for price override
ALTER TABLE public.brand_subscriptions
ADD COLUMN IF NOT EXISTS agreed_monthly_price numeric(10,2),
ADD COLUMN IF NOT EXISTS revenue_share_percent integer,
ADD COLUMN IF NOT EXISTS commercial_notes text,
ADD COLUMN IF NOT EXISTS is_legacy boolean DEFAULT false;

-- 3) Mark existing plans as legacy (keep them but inactive for new signups)
UPDATE public.brand_plans 
SET is_active = false
WHERE code IN ('BASIC', 'PRO', 'ELITE');

-- 4) Insert the 9 official plans

-- STARTER TIER
INSERT INTO public.brand_plans (
  code, name, tier, content_type, 
  monthly_price_brl, included_static_posts, monthly_stories, included_videos,
  included_internal_campaign_assets, campaign_revenue_share_percent, 
  description, is_active, display_order
) VALUES 
-- Starter Photo
('STARTER_IMAGE', 'Starter – Foto/Imagem', 'starter', 'image', 
 149.00, 12, 12, 0, 
 4, 40, 
 '3 posts + 3 stories por semana. Ideal para começar com conteúdo estático.', 
 true, 10),

-- Starter Video
('STARTER_VIDEO', 'Starter – Vídeo', 'starter', 'video', 
 1200.00, 0, 0, 10, 
 4, 40, 
 '10 vídeos por mês (cinema até 8s ou talking head até 30s).', 
 true, 11),

-- Starter Complete
('STARTER_FULL', 'Starter – Completo', 'starter', 'full', 
 1349.00, 12, 12, 10, 
 4, 40, 
 'Combo Starter Foto + Vídeo com desconto.', 
 true, 12),

-- GROWTH TIER
-- Growth Photo
('GROWTH_IMAGE', 'Growth – Foto/Imagem', 'growth', 'image', 
 299.00, 20, 20, 0, 
 8, 45, 
 '5 posts + 5 stories por semana. Para marcas em crescimento.', 
 true, 20),

-- Growth Video
('GROWTH_VIDEO', 'Growth – Vídeo', 'growth', 'video', 
 1900.00, 0, 0, 20, 
 8, 45, 
 '20 vídeos por mês (cinema até 8s ou talking head até 30s).', 
 true, 21),

-- Growth Complete
('GROWTH_FULL', 'Growth – Completo', 'growth', 'full', 
 2199.00, 20, 20, 20, 
 8, 45, 
 'Combo Growth Foto + Vídeo com desconto.', 
 true, 22),

-- PRO TIER
-- Pro Photo
('PRO_IMAGE', 'Pro – Foto/Imagem', 'pro', 'image', 
 399.00, 30, 30, 0, 
 16, 50, 
 '7 posts + 7 stories por semana. Máxima frequência de conteúdo estático.', 
 true, 30),

-- Pro Video
('PRO_VIDEO', 'Pro – Vídeo', 'pro', 'video', 
 2600.00, 0, 0, 30, 
 16, 50, 
 '30 vídeos por mês (cinema até 8s ou talking head até 30s).', 
 true, 31),

-- Pro Complete
('PRO_FULL', 'Pro – Completo', 'pro', 'full', 
 2999.00, 30, 30, 30, 
 16, 50, 
 'Combo Pro Foto + Vídeo. Conteúdo máximo para marcas premium.', 
 true, 32);

-- 5) Mark existing subscriptions as legacy
UPDATE public.brand_subscriptions
SET is_legacy = true
WHERE plan_id IN (
  SELECT id FROM public.brand_plans WHERE code IN ('BASIC', 'PRO', 'ELITE')
);