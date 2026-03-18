
-- =============================================
-- PERSONA EXPANDIDA (1:1 com influencer)
-- =============================================
CREATE TABLE public.influencer_persona_expanded (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  influencer_id UUID NOT NULL REFERENCES public.influencers(id) ON DELETE CASCADE,
  identidade JSONB DEFAULT '{}'::jsonb,
  estilo_de_vida JSONB DEFAULT '{}'::jsonb,
  rotina_semanal JSONB DEFAULT '{}'::jsonb,
  relacoes JSONB DEFAULT '{}'::jsonb,
  contexto_profissional JSONB DEFAULT '{}'::jsonb,
  marcas_e_parcerias JSONB DEFAULT '{}'::jsonb,
  lugares_frequentes JSONB DEFAULT '{}'::jsonb,
  topicos_de_conteudo JSONB DEFAULT '{}'::jsonb,
  regras_de_decisao JSONB DEFAULT '{}'::jsonb,
  raw_interview_text TEXT,
  interview_answers JSONB,
  interview_status TEXT NOT NULL DEFAULT 'pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(influencer_id)
);

ALTER TABLE public.influencer_persona_expanded ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read persona expanded" ON public.influencer_persona_expanded FOR SELECT USING (true);
CREATE POLICY "Public insert persona expanded" ON public.influencer_persona_expanded FOR INSERT WITH CHECK (true);
CREATE POLICY "Public update persona expanded" ON public.influencer_persona_expanded FOR UPDATE USING (true);

-- =============================================
-- BIBLIOTECA DE ASSETS (N por influencer)
-- =============================================
CREATE TABLE public.influencer_assets (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  influencer_id UUID NOT NULL REFERENCES public.influencers(id) ON DELETE CASCADE,
  nome TEXT NOT NULL,
  categoria TEXT NOT NULL DEFAULT 'produto',
  marca TEXT,
  contexto_de_uso TEXT,
  tipo_de_conteudo TEXT,
  prioridade INTEGER NOT NULL DEFAULT 5,
  campanha_ativa BOOLEAN NOT NULL DEFAULT false,
  asset_url TEXT,
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.influencer_assets ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read assets" ON public.influencer_assets FOR SELECT USING (true);
CREATE POLICY "Public insert assets" ON public.influencer_assets FOR INSERT WITH CHECK (true);
CREATE POLICY "Public update assets" ON public.influencer_assets FOR UPDATE USING (true);
CREATE POLICY "Public delete assets" ON public.influencer_assets FOR DELETE USING (true);

CREATE INDEX idx_influencer_assets_influencer ON public.influencer_assets(influencer_id);
CREATE INDEX idx_influencer_assets_categoria ON public.influencer_assets(categoria);

-- =============================================
-- MEMÓRIA RECENTE DO AGENTE (1:1 com influencer)
-- =============================================
CREATE TABLE public.influencer_agent_memory (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  influencer_id UUID NOT NULL REFERENCES public.influencers(id) ON DELETE CASCADE,
  ultimo_post JSONB,
  ultimo_restaurante TEXT,
  ultima_marca_usada TEXT,
  ultima_viagem TEXT,
  ultimo_evento TEXT,
  memoria_eventos JSONB DEFAULT '[]'::jsonb,
  contexto_narrativo TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(influencer_id)
);

ALTER TABLE public.influencer_agent_memory ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read agent memory" ON public.influencer_agent_memory FOR SELECT USING (true);
CREATE POLICY "Public insert agent memory" ON public.influencer_agent_memory FOR INSERT WITH CHECK (true);
CREATE POLICY "Public update agent memory" ON public.influencer_agent_memory FOR UPDATE USING (true);
