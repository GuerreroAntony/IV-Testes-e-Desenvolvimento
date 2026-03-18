-- =====================================================
-- PROMPT 1: CONSOLIDAR O CÉREBRO DO INFLUENCER
-- =====================================================

-- 1) PERSONA ENGINE - Adicionar campos consolidados
-- =====================================================

-- Adicionar novos campos à tabela personas
ALTER TABLE public.personas
ADD COLUMN IF NOT EXISTS personality TEXT,
ADD COLUMN IF NOT EXISTS secondary_language TEXT,
ADD COLUMN IF NOT EXISTS behavioral_limits TEXT,
ADD COLUMN IF NOT EXISTS interaction_level TEXT DEFAULT 'medium',
ADD COLUMN IF NOT EXISTS growth_strategy TEXT DEFAULT 'organic';

-- Comentários para documentar os campos
COMMENT ON COLUMN public.personas.personality IS 'Personalidade resumida do influencer (texto curto)';
COMMENT ON COLUMN public.personas.secondary_language IS 'Idioma secundário opcional (ex: en-US)';
COMMENT ON COLUMN public.personas.behavioral_limits IS 'Limites comportamentais - o que pode/não pode fazer';
COMMENT ON COLUMN public.personas.interaction_level IS 'Nível de interação: low, medium, high';
COMMENT ON COLUMN public.personas.growth_strategy IS 'Estratégia de crescimento: organic, relationship, authority';

-- 2) CONTENT BRAIN - Regras de decisão de conteúdo
-- =====================================================

-- Criar enum para objetivos de post
DO $$ BEGIN
    CREATE TYPE content_objective_type AS ENUM ('growth', 'engagement', 'relationship', 'authority', 'conversion');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- Criar tabela de regras de decisão de conteúdo
CREATE TABLE IF NOT EXISTS public.content_decision_rules (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    influencer_id UUID NOT NULL REFERENCES public.influencers(id) ON DELETE CASCADE,
    
    -- Quando postar
    preferred_days TEXT[] DEFAULT ARRAY['monday', 'tuesday', 'wednesday', 'thursday', 'friday'],
    avoid_days TEXT[] DEFAULT ARRAY[]::TEXT[],
    peak_hours_start TIME DEFAULT '08:00',
    peak_hours_end TIME DEFAULT '21:00',
    
    -- Tipo e frequência
    feed_posts_per_week INTEGER DEFAULT 5,
    stories_per_day INTEGER DEFAULT 2,
    reels_per_week INTEGER DEFAULT 2,
    
    -- Objetivos por tipo
    feed_objective TEXT DEFAULT 'engagement',
    story_objective TEXT DEFAULT 'relationship',
    reel_objective TEXT DEFAULT 'growth',
    
    -- Mix de conteúdo (percentuais)
    educational_percent INTEGER DEFAULT 30,
    personal_percent INTEGER DEFAULT 25,
    promotional_percent INTEGER DEFAULT 15,
    entertainment_percent INTEGER DEFAULT 30,
    
    -- Regras especiais
    holiday_posting BOOLEAN DEFAULT true,
    weekend_posting BOOLEAN DEFAULT true,
    birthday_special_content BOOLEAN DEFAULT true,
    
    -- Metadata
    is_active BOOLEAN DEFAULT true,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    
    CONSTRAINT unique_influencer_content_rules UNIQUE (influencer_id)
);

-- RLS para content_decision_rules
ALTER TABLE public.content_decision_rules ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public read access for content_decision_rules" 
ON public.content_decision_rules FOR SELECT USING (true);

CREATE POLICY "Public insert access for content_decision_rules" 
ON public.content_decision_rules FOR INSERT WITH CHECK (true);

CREATE POLICY "Public update access for content_decision_rules" 
ON public.content_decision_rules FOR UPDATE USING (true);

CREATE POLICY "Public delete access for content_decision_rules" 
ON public.content_decision_rules FOR DELETE USING (true);

-- 3) INTERACTION RULES - Regras de interação
-- =====================================================

-- Criar enum para tipos de trigger de interação
DO $$ BEGIN
    CREATE TYPE interaction_trigger_type AS ENUM (
        'post_like',
        'story_like', 
        'story_view',
        'new_follow',
        'unfollow',
        'dm_received',
        'comment_received',
        'mention',
        'story_reply',
        'reel_like',
        'reel_comment'
    );
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- Criar enum para ações sugeridas
DO $$ BEGIN
    CREATE TYPE suggested_action_type AS ENUM (
        'reply_dm',
        'thank_like',
        'follow_back',
        'ignore',
        'escalate',
        'reply_comment',
        'like_back',
        'view_profile',
        'send_welcome_dm',
        'add_to_close_friends'
    );
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- Tabela de regras de interação
CREATE TABLE IF NOT EXISTS public.interaction_rules (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    influencer_id UUID NOT NULL REFERENCES public.influencers(id) ON DELETE CASCADE,
    
    -- Trigger da regra
    trigger_type TEXT NOT NULL,
    
    -- Condições (JSON para flexibilidade)
    conditions JSONB DEFAULT '{}',
    -- Exemplo: {"follower_count_min": 1000, "is_verified": true, "has_previous_interaction": false}
    
    -- Ação sugerida
    suggested_action TEXT NOT NULL,
    
    -- Configurações da ação
    action_config JSONB DEFAULT '{}',
    -- Exemplo: {"message_template": "Obrigado por seguir!", "delay_hours": 2}
    
    -- Prioridade (maior = executa primeiro)
    priority INTEGER DEFAULT 0,
    
    -- Status
    is_active BOOLEAN DEFAULT true,
    
    -- Metadata
    description TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Índice para busca rápida
CREATE INDEX IF NOT EXISTS idx_interaction_rules_influencer_trigger 
ON public.interaction_rules(influencer_id, trigger_type);

-- RLS para interaction_rules
ALTER TABLE public.interaction_rules ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public read access for interaction_rules" 
ON public.interaction_rules FOR SELECT USING (true);

CREATE POLICY "Public insert access for interaction_rules" 
ON public.interaction_rules FOR INSERT WITH CHECK (true);

CREATE POLICY "Public update access for interaction_rules" 
ON public.interaction_rules FOR UPDATE USING (true);

CREATE POLICY "Public delete access for interaction_rules" 
ON public.interaction_rules FOR DELETE USING (true);

-- 4) MEMORY SYSTEM - Histórico de interações
-- =====================================================

-- Tabela de histórico de interações
CREATE TABLE IF NOT EXISTS public.interaction_history (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    influencer_id UUID NOT NULL REFERENCES public.influencers(id) ON DELETE CASCADE,
    
    -- Tipo de interação
    interaction_type TEXT NOT NULL,
    -- 'post_like', 'comment', 'dm_sent', 'dm_received', 'follow', 'story_view', etc.
    
    -- Referência ao conteúdo (se aplicável)
    content_item_id UUID REFERENCES public.content_items(id) ON DELETE SET NULL,
    
    -- Dados do usuário externo
    external_user_id TEXT,
    external_username TEXT,
    external_user_data JSONB DEFAULT '{}',
    
    -- Conteúdo da interação
    interaction_content TEXT,
    -- Para comentários, DMs, etc.
    
    -- Ação tomada (se houve)
    action_taken TEXT,
    action_taken_at TIMESTAMP WITH TIME ZONE,
    
    -- Direção: inbound (recebido) ou outbound (enviado)
    direction TEXT DEFAULT 'inbound',
    
    -- Status
    status TEXT DEFAULT 'pending',
    -- 'pending', 'processed', 'ignored', 'escalated'
    
    -- Metadata
    platform TEXT DEFAULT 'instagram',
    raw_data JSONB DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Índices para busca rápida
CREATE INDEX IF NOT EXISTS idx_interaction_history_influencer 
ON public.interaction_history(influencer_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_interaction_history_external_user 
ON public.interaction_history(influencer_id, external_username);

CREATE INDEX IF NOT EXISTS idx_interaction_history_type 
ON public.interaction_history(influencer_id, interaction_type);

-- RLS para interaction_history
ALTER TABLE public.interaction_history ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public read access for interaction_history" 
ON public.interaction_history FOR SELECT USING (true);

CREATE POLICY "Public insert access for interaction_history" 
ON public.interaction_history FOR INSERT WITH CHECK (true);

CREATE POLICY "Public update access for interaction_history" 
ON public.interaction_history FOR UPDATE USING (true);

CREATE POLICY "Public delete access for interaction_history" 
ON public.interaction_history FOR DELETE USING (true);

-- Tabela de memória de seguidores relevantes
CREATE TABLE IF NOT EXISTS public.follower_memory (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    influencer_id UUID NOT NULL REFERENCES public.influencers(id) ON DELETE CASCADE,
    
    -- Dados do seguidor
    external_user_id TEXT NOT NULL,
    external_username TEXT,
    display_name TEXT,
    profile_url TEXT,
    
    -- Métricas do seguidor
    follower_count INTEGER,
    following_count INTEGER,
    is_verified BOOLEAN DEFAULT false,
    is_business BOOLEAN DEFAULT false,
    
    -- Relacionamento
    relationship_status TEXT DEFAULT 'follower',
    -- 'follower', 'following', 'mutual', 'close_friend', 'blocked', 'muted'
    
    -- Engajamento
    total_interactions INTEGER DEFAULT 0,
    last_interaction_at TIMESTAMP WITH TIME ZONE,
    engagement_score INTEGER DEFAULT 0,
    -- Calculado baseado em frequência e tipo de interações
    
    -- Tags e notas
    tags TEXT[] DEFAULT ARRAY[]::TEXT[],
    notes TEXT,
    
    -- Flags
    is_potential_collaborator BOOLEAN DEFAULT false,
    is_brand BOOLEAN DEFAULT false,
    is_spam BOOLEAN DEFAULT false,
    
    -- Metadata
    first_seen_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    
    CONSTRAINT unique_influencer_follower UNIQUE (influencer_id, external_user_id)
);

-- Índices para busca rápida
CREATE INDEX IF NOT EXISTS idx_follower_memory_influencer 
ON public.follower_memory(influencer_id);

CREATE INDEX IF NOT EXISTS idx_follower_memory_engagement 
ON public.follower_memory(influencer_id, engagement_score DESC);

CREATE INDEX IF NOT EXISTS idx_follower_memory_username 
ON public.follower_memory(influencer_id, external_username);

-- RLS para follower_memory
ALTER TABLE public.follower_memory ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public read access for follower_memory" 
ON public.follower_memory FOR SELECT USING (true);

CREATE POLICY "Public insert access for follower_memory" 
ON public.follower_memory FOR INSERT WITH CHECK (true);

CREATE POLICY "Public update access for follower_memory" 
ON public.follower_memory FOR UPDATE USING (true);

CREATE POLICY "Public delete access for follower_memory" 
ON public.follower_memory FOR DELETE USING (true);

-- Trigger para atualizar updated_at
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

-- Aplicar triggers de updated_at
DROP TRIGGER IF EXISTS update_content_decision_rules_updated_at ON public.content_decision_rules;
CREATE TRIGGER update_content_decision_rules_updated_at
BEFORE UPDATE ON public.content_decision_rules
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS update_interaction_rules_updated_at ON public.interaction_rules;
CREATE TRIGGER update_interaction_rules_updated_at
BEFORE UPDATE ON public.interaction_rules
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS update_follower_memory_updated_at ON public.follower_memory;
CREATE TRIGGER update_follower_memory_updated_at
BEFORE UPDATE ON public.follower_memory
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 5) SEED: Criar regras padrão para influencers existentes
-- =====================================================

-- Inserir regras de conteúdo para cada influencer que não tem
INSERT INTO public.content_decision_rules (influencer_id)
SELECT id FROM public.influencers
WHERE id NOT IN (SELECT influencer_id FROM public.content_decision_rules)
ON CONFLICT (influencer_id) DO NOTHING;

-- Inserir regras de interação padrão para cada influencer
INSERT INTO public.interaction_rules (influencer_id, trigger_type, suggested_action, priority, description)
SELECT 
    i.id,
    trigger_type,
    suggested_action,
    priority,
    description
FROM public.influencers i
CROSS JOIN (VALUES
    ('new_follow', 'send_welcome_dm', 10, 'Enviar DM de boas-vindas para novos seguidores'),
    ('dm_received', 'reply_dm', 20, 'Responder DMs recebidas'),
    ('comment_received', 'reply_comment', 15, 'Responder comentários'),
    ('post_like', 'ignore', 1, 'Curtidas em posts - apenas registrar'),
    ('story_like', 'thank_like', 5, 'Agradecer curtidas em stories'),
    ('mention', 'reply_comment', 18, 'Responder menções')
) AS defaults(trigger_type, suggested_action, priority, description)
WHERE NOT EXISTS (
    SELECT 1 FROM public.interaction_rules ir 
    WHERE ir.influencer_id = i.id AND ir.trigger_type = defaults.trigger_type
);