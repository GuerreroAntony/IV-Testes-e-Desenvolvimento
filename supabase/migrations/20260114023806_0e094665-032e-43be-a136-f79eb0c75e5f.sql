-- Tabela de preços por influencer
CREATE TABLE IF NOT EXISTS public.influencer_pricing (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  influencer_id UUID NOT NULL UNIQUE REFERENCES public.influencers(id) ON DELETE CASCADE,
  
  -- Métricas para cálculo
  followers_count INTEGER NOT NULL DEFAULT 0,
  avg_reach_percentage DECIMAL(5,2) DEFAULT 15.00,
  engagement_rate DECIMAL(5,2) DEFAULT 3.50,
  credibility_score INTEGER DEFAULT 70 CHECK (credibility_score >= 0 AND credibility_score <= 100),
  
  -- Preços padrão (em reais)
  price_feed_post DECIMAL(10,2) NOT NULL DEFAULT 50.00,
  price_story DECIMAL(10,2) NOT NULL DEFAULT 25.00,
  price_feed_stories_pack DECIMAL(10,2) NOT NULL DEFAULT 65.00,
  
  -- Preços premium (vídeo)
  price_video_short DECIMAL(10,2) DEFAULT 150.00,
  price_video_medium DECIMAL(10,2) DEFAULT 250.00,
  price_video_long DECIMAL(10,2) DEFAULT 400.00,
  
  -- Controle de preços customizados
  is_custom_pricing BOOLEAN NOT NULL DEFAULT FALSE,
  custom_price_feed_post DECIMAL(10,2),
  custom_price_story DECIMAL(10,2),
  custom_price_feed_stories_pack DECIMAL(10,2),
  custom_price_video_short DECIMAL(10,2),
  custom_price_video_medium DECIMAL(10,2),
  custom_price_video_long DECIMAL(10,2),
  
  -- Audit
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.influencer_pricing ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Anyone can read influencer pricing" ON public.influencer_pricing;
DROP POLICY IF EXISTS "Owners can update their influencer pricing" ON public.influencer_pricing;
DROP POLICY IF EXISTS "System can insert pricing" ON public.influencer_pricing;

-- Policy: Anyone can read pricing (for campaigns)
CREATE POLICY "Anyone can read influencer pricing" 
ON public.influencer_pricing 
FOR SELECT 
USING (true);

-- Policy: Only owners can update their influencer pricing
CREATE POLICY "Owners can update their influencer pricing" 
ON public.influencer_pricing 
FOR UPDATE 
USING (
  EXISTS (
    SELECT 1 FROM public.influencers 
    WHERE influencers.id = influencer_pricing.influencer_id 
    AND (
      influencers.created_by = auth.uid() 
      OR influencers.owner_type = 'platform'
    )
  )
);

-- Policy: System can insert pricing
CREATE POLICY "System can insert pricing" 
ON public.influencer_pricing 
FOR INSERT 
WITH CHECK (true);

-- Drop existing trigger if exists
DROP TRIGGER IF EXISTS update_influencer_pricing_updated_at ON public.influencer_pricing;

-- Trigger para atualizar updated_at
CREATE TRIGGER update_influencer_pricing_updated_at
BEFORE UPDATE ON public.influencer_pricing
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();