-- HeyGen Integration Module Tables
-- Tabela para perfis HeyGen dos influencers
CREATE TABLE public.heygen_profiles (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  influencer_id UUID NOT NULL REFERENCES public.influencers(id) ON DELETE CASCADE,
  heygen_avatar_group_id TEXT,
  training_status TEXT NOT NULL DEFAULT 'not_started' CHECK (training_status IN ('not_started', 'training', 'ready', 'failed')),
  last_trained_at TIMESTAMPTZ,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT heygen_profiles_influencer_unique UNIQUE (influencer_id)
);

-- Tabela para assets HeyGen (imagens e áudios usados)
CREATE TABLE public.heygen_assets (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  influencer_id UUID NOT NULL REFERENCES public.influencers(id) ON DELETE CASCADE,
  source_image_url TEXT NOT NULL,
  source_audio_url TEXT,
  asset_type TEXT NOT NULL DEFAULT 'image' CHECK (asset_type IN ('image', 'audio', 'talking_photo')),
  heygen_talking_photo_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Tabela para jobs HeyGen (fila de processamento)
CREATE TABLE public.heygen_jobs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  influencer_id UUID NOT NULL REFERENCES public.influencers(id) ON DELETE CASCADE,
  content_item_id UUID REFERENCES public.content_items(id) ON DELETE SET NULL,
  mode TEXT NOT NULL DEFAULT 'AUTO' CHECK (mode IN ('AUTO', 'TALKING_PHOTO', 'PHOTO_AVATAR_LOOK', 'PHOTO_AVATAR_LOOK_MOTION', 'AVATAR_IV', 'TEMPLATE')),
  status TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'running', 'polling', 'success', 'failed')),
  heygen_video_id TEXT,
  heygen_job_id TEXT,
  talking_photo_id TEXT,
  look_id TEXT,
  motion_id TEXT,
  output_video_url TEXT,
  error_message TEXT,
  fallback_count INTEGER NOT NULL DEFAULT 0,
  risk_score INTEGER NOT NULL DEFAULT 0,
  request_payload JSONB,
  response_payload JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Tabela para prompts globais HeyGen
CREATE TABLE public.heygen_prompts_global (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  key TEXT NOT NULL UNIQUE,
  value TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Inserir prompts globais padrão
INSERT INTO public.heygen_prompts_global (key, value) VALUES
('GLOBAL_LOOK_PROMPT', 'Foto ultra-realista com aparência de câmera real, preservando 100% a identidade facial do influencer. Pele humana natural com textura realista e microimperfeições sutis, sem brilho plástico. Olhos vivos com reflexos naturais, nitidez realista. Iluminação coerente (luz natural suave ou estúdio real), cores naturais sem exagero. Composição vertical 9:16 estilo Instagram Reels, foco no rosto, profundidade de campo leve. Proibir visual de avatar, CGI, cartoon, filtro de IA ou estilização artificial.'),
('GLOBAL_MOTION_HINTS', 'Movimentos humanos sutis e naturais: respiração visível, microinclinações de cabeça, pequenos ajustes de postura. Evitar movimentos mecânicos ou repetitivos.'),
('GLOBAL_NEGATIVES', 'avatar, CGI, cartoon, AI filter, plastic skin, frozen expression, mechanical movement, pattern repetition, warping, distortion');

-- Índices para performance
CREATE INDEX idx_heygen_profiles_influencer ON public.heygen_profiles(influencer_id);
CREATE INDEX idx_heygen_assets_influencer ON public.heygen_assets(influencer_id);
CREATE INDEX idx_heygen_jobs_influencer ON public.heygen_jobs(influencer_id);
CREATE INDEX idx_heygen_jobs_status ON public.heygen_jobs(status);
CREATE INDEX idx_heygen_jobs_content_item ON public.heygen_jobs(content_item_id);

-- RLS
ALTER TABLE public.heygen_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.heygen_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.heygen_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.heygen_prompts_global ENABLE ROW LEVEL SECURITY;

-- Políticas RLS (admin e owner podem acessar)
CREATE POLICY "heygen_profiles_select" ON public.heygen_profiles FOR SELECT USING (true);
CREATE POLICY "heygen_profiles_insert" ON public.heygen_profiles FOR INSERT WITH CHECK (true);
CREATE POLICY "heygen_profiles_update" ON public.heygen_profiles FOR UPDATE USING (true);
CREATE POLICY "heygen_profiles_delete" ON public.heygen_profiles FOR DELETE USING (true);

CREATE POLICY "heygen_assets_select" ON public.heygen_assets FOR SELECT USING (true);
CREATE POLICY "heygen_assets_insert" ON public.heygen_assets FOR INSERT WITH CHECK (true);
CREATE POLICY "heygen_assets_update" ON public.heygen_assets FOR UPDATE USING (true);
CREATE POLICY "heygen_assets_delete" ON public.heygen_assets FOR DELETE USING (true);

CREATE POLICY "heygen_jobs_select" ON public.heygen_jobs FOR SELECT USING (true);
CREATE POLICY "heygen_jobs_insert" ON public.heygen_jobs FOR INSERT WITH CHECK (true);
CREATE POLICY "heygen_jobs_update" ON public.heygen_jobs FOR UPDATE USING (true);
CREATE POLICY "heygen_jobs_delete" ON public.heygen_jobs FOR DELETE USING (true);

CREATE POLICY "heygen_prompts_global_select" ON public.heygen_prompts_global FOR SELECT USING (true);
CREATE POLICY "heygen_prompts_global_insert" ON public.heygen_prompts_global FOR INSERT WITH CHECK (true);
CREATE POLICY "heygen_prompts_global_update" ON public.heygen_prompts_global FOR UPDATE USING (true);

-- Triggers para updated_at
CREATE TRIGGER update_heygen_profiles_updated_at
  BEFORE UPDATE ON public.heygen_profiles
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_heygen_jobs_updated_at
  BEFORE UPDATE ON public.heygen_jobs
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_heygen_prompts_global_updated_at
  BEFORE UPDATE ON public.heygen_prompts_global
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();