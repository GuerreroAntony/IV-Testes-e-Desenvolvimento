-- Create creative memory table to track last 3 contents per influencer
CREATE TABLE public.influencer_creative_memory (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  influencer_id UUID NOT NULL REFERENCES public.influencers(id) ON DELETE CASCADE,
  content_item_id UUID NOT NULL REFERENCES public.content_items(id) ON DELETE CASCADE,
  
  -- Visual metadata
  body_direction TEXT NOT NULL, -- frente, esquerda, direita, 3/4
  framing_type TEXT NOT NULL, -- close, meio_corpo, ambiente
  
  -- Emotional/narrative metadata
  dominant_emotion TEXT NOT NULL, -- confiante, acolhedor, inspirador, energético, reflexivo
  text_structure TEXT NOT NULL, -- afirmacao, pergunta, mini_historia, convite_direto, frase_curta_cta
  
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  
  UNIQUE(content_item_id)
);

-- Create index for efficient querying of last 3 by influencer
CREATE INDEX idx_creative_memory_influencer_recent 
ON public.influencer_creative_memory(influencer_id, created_at DESC);

-- Enable RLS
ALTER TABLE public.influencer_creative_memory ENABLE ROW LEVEL SECURITY;

-- Allow service role full access (edge functions)
CREATE POLICY "Service role full access to creative memory"
ON public.influencer_creative_memory
FOR ALL
USING (true)
WITH CHECK (true);

-- Add comment explaining purpose
COMMENT ON TABLE public.influencer_creative_memory IS 
'Tracks creative metadata of last 3 contents per influencer to enforce non-repetition rules in generation';