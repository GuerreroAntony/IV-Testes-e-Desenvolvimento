-- Tabela de auditoria de geração de conteúdo
CREATE TABLE public.content_generation_audits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  influencer_id uuid NOT NULL,
  influencer_handle text,
  influencer_name text,
  generation_type text NOT NULL DEFAULT 'manual', -- "scheduled" | "manual" | "campaign"
  content_id uuid, -- referência ao content_items se existir
  step text NOT NULL, -- "text_prompt" | "image_prompt" | "image_request" | "image_response"
  source_images jsonb DEFAULT '[]'::jsonb, -- lista de imagens consideradas
  selected_base_image text, -- url escolhida
  prompt_parts jsonb DEFAULT '{}'::jsonb, -- persona_snippet, theme, variation_directives, negatives
  final_prompt text, -- prompt final enviado ao provider
  provider text, -- ex: "lovable-ai" / "openai"
  model text,
  seed text,
  params jsonb DEFAULT '{}'::jsonb, -- size/aspect/style/temperature
  output_image_url text,
  output_text text,
  error text,
  meta jsonb DEFAULT '{}'::jsonb -- similarity scores, alerts, etc
);

-- Índices para consultas rápidas
CREATE INDEX idx_audits_influencer_id ON public.content_generation_audits(influencer_id);
CREATE INDEX idx_audits_created_at ON public.content_generation_audits(created_at DESC);
CREATE INDEX idx_audits_step ON public.content_generation_audits(step);
CREATE INDEX idx_audits_content_id ON public.content_generation_audits(content_id);

-- RLS: Apenas admin pode SELECT
ALTER TABLE public.content_generation_audits ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can view audits"
ON public.content_generation_audits
FOR SELECT
USING (is_admin(auth.uid()));

CREATE POLICY "Service role can insert audits"
ON public.content_generation_audits
FOR INSERT
WITH CHECK (true);

-- Adicionar coluna audit_mode na settings
ALTER TABLE public.settings
ADD COLUMN IF NOT EXISTS content_audit_mode boolean NOT NULL DEFAULT false;