
-- =============================================
-- INFLUENCER LIFE V2 — Agent Infrastructure
-- =============================================

-- 1. influencer_agents (central agent config, replaces influencer_life_modes for new flow)
CREATE TABLE public.influencer_agents (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  influencer_id UUID NOT NULL REFERENCES public.influencers(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'inactive',
  autonomy_level INTEGER NOT NULL DEFAULT 50 CHECK (autonomy_level >= 0 AND autonomy_level <= 100),
  mode TEXT NOT NULL DEFAULT 'free',
  brand_client_id UUID REFERENCES public.brand_clients(id),
  active_brand_guide_id UUID REFERENCES public.brand_guides(id),
  personality_snapshot JSONB,
  last_active_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(influencer_id)
);

ALTER TABLE public.influencer_agents ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admin full access on influencer_agents" ON public.influencer_agents FOR ALL USING (true) WITH CHECK (true);

CREATE INDEX idx_influencer_agents_influencer ON public.influencer_agents(influencer_id);

-- 2. influencer_memory_short (ephemeral context, auto-expires)
CREATE TABLE public.influencer_memory_short (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  influencer_id UUID NOT NULL REFERENCES public.influencers(id) ON DELETE CASCADE,
  memory_type TEXT NOT NULL DEFAULT 'context',
  content TEXT NOT NULL,
  source TEXT,
  relevance_score NUMERIC(3,2) DEFAULT 1.00,
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (now() + interval '24 hours'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.influencer_memory_short ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admin full access on influencer_memory_short" ON public.influencer_memory_short FOR ALL USING (true) WITH CHECK (true);

CREATE INDEX idx_memory_short_influencer ON public.influencer_memory_short(influencer_id);
CREATE INDEX idx_memory_short_expires ON public.influencer_memory_short(expires_at);

-- 3. influencer_memory_long (persistent knowledge, grouped by category)
CREATE TABLE public.influencer_memory_long (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  influencer_id UUID NOT NULL REFERENCES public.influencers(id) ON DELETE CASCADE,
  category TEXT NOT NULL DEFAULT 'general',
  summary TEXT NOT NULL,
  evidence_refs JSONB,
  importance INTEGER DEFAULT 5 CHECK (importance >= 1 AND importance <= 10),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.influencer_memory_long ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admin full access on influencer_memory_long" ON public.influencer_memory_long FOR ALL USING (true) WITH CHECK (true);

CREATE INDEX idx_memory_long_influencer ON public.influencer_memory_long(influencer_id);
CREATE INDEX idx_memory_long_category ON public.influencer_memory_long(influencer_id, category);

-- 4. influencer_channels (simulated channel inbox)
CREATE TABLE public.influencer_channels (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  influencer_id UUID NOT NULL REFERENCES public.influencers(id) ON DELETE CASCADE,
  channel TEXT NOT NULL,
  direction TEXT NOT NULL DEFAULT 'inbound',
  sender_name TEXT,
  message_text TEXT NOT NULL,
  simulated BOOLEAN NOT NULL DEFAULT true,
  response_text TEXT,
  responded_at TIMESTAMPTZ,
  decision_log_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.influencer_channels ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admin full access on influencer_channels" ON public.influencer_channels FOR ALL USING (true) WITH CHECK (true);

CREATE INDEX idx_channels_influencer ON public.influencer_channels(influencer_id);
CREATE INDEX idx_channels_channel ON public.influencer_channels(influencer_id, channel);

-- 5. influencer_decision_logs
CREATE TABLE public.influencer_decision_logs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  influencer_id UUID NOT NULL REFERENCES public.influencers(id) ON DELETE CASCADE,
  decision_type TEXT NOT NULL,
  trigger_source TEXT,
  context_summary TEXT,
  decision TEXT NOT NULL,
  justification TEXT,
  suggested_action TEXT,
  simulated BOOLEAN NOT NULL DEFAULT true,
  executed BOOLEAN NOT NULL DEFAULT false,
  metadata_json JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.influencer_decision_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admin full access on influencer_decision_logs" ON public.influencer_decision_logs FOR ALL USING (true) WITH CHECK (true);

CREATE INDEX idx_decision_logs_influencer ON public.influencer_decision_logs(influencer_id);
CREATE INDEX idx_decision_logs_created ON public.influencer_decision_logs(influencer_id, created_at DESC);

-- 6. Admin feature flags table
CREATE TABLE public.admin_feature_flags (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  flag_key TEXT NOT NULL UNIQUE,
  enabled BOOLEAN NOT NULL DEFAULT false,
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.admin_feature_flags ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admin full access on admin_feature_flags" ON public.admin_feature_flags FOR ALL USING (true) WITH CHECK (true);

-- Seed admin flags (all OFF by default)
INSERT INTO public.admin_feature_flags (flag_key, enabled, description) VALUES
  ('feature_influencer_agents', false, 'Ativa o sistema de agentes de influenciadores'),
  ('feature_influencer_simulation', false, 'Ativa o motor de decisão simulada'),
  ('feature_influencer_channels', false, 'Ativa as caixas de entrada de canais simulados');

-- FK for channels → decision_logs
ALTER TABLE public.influencer_channels
  ADD CONSTRAINT fk_channels_decision_log
  FOREIGN KEY (decision_log_id) REFERENCES public.influencer_decision_logs(id);

-- Trigger for updated_at on agents
CREATE TRIGGER update_influencer_agents_updated_at
  BEFORE UPDATE ON public.influencer_agents
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_influencer_memory_long_updated_at
  BEFORE UPDATE ON public.influencer_memory_long
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_admin_feature_flags_updated_at
  BEFORE UPDATE ON public.admin_feature_flags
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
