-- =====================================================
-- PROMPT 2: PREPARAR INTERAÇÕES DO INSTAGRAM (MODO PREPARAÇÃO)
-- =====================================================

-- 1) MAPEAMENTO DE INTERAÇÕES PERMITIDAS PELO INSTAGRAM GRAPH API
-- =====================================================

-- Tipos de interação permitidas oficialmente pela API
-- Documentação: https://developers.facebook.com/docs/instagram-api

-- PUBLICAÇÃO:
-- - Publicar Feed Post (imagem/carrossel)
-- - Publicar Story
-- - Publicar Reel
-- - Agendar publicações

-- COMENTÁRIOS:
-- - Ler comentários nos próprios posts
-- - Responder comentários nos próprios posts
-- - Deletar comentários (próprios ou de terceiros nos próprios posts)
-- - Ocultar comentários

-- MENSAGENS (DM):
-- - Ler DMs recebidas (via Instagram Messaging API)
-- - Responder DMs (via Instagram Messaging API)
-- - Enviar mensagens proativas (apenas para usuários que interagiram)

-- INSIGHTS:
-- - Ler métricas de posts
-- - Ler métricas de stories
-- - Ler métricas de reels
-- - Ler dados demográficos de seguidores

-- NÃO PERMITIDO:
-- - Curtir posts de terceiros
-- - Seguir/deixar de seguir usuários
-- - Ver stories de terceiros
-- - Enviar DMs não solicitadas

-- 2) TABELA DE INTERACTION INTENTS
-- =====================================================

-- Criar enum para tipos de intent
DO $$ BEGIN
    CREATE TYPE intent_type AS ENUM (
        -- Respostas
        'INTENT_REPLY_DM',
        'INTENT_REPLY_COMMENT',
        'INTENT_REPLY_STORY_MENTION',
        
        -- Agradecimentos
        'INTENT_THANK_FOLLOW',
        'INTENT_THANK_ENGAGEMENT',
        'INTENT_WELCOME_DM',
        
        -- Publicações
        'INTENT_PUBLISH_FEED',
        'INTENT_PUBLISH_STORY',
        'INTENT_PUBLISH_REEL',
        
        -- Moderação
        'INTENT_HIDE_COMMENT',
        'INTENT_DELETE_COMMENT',
        
        -- Escalação
        'INTENT_ESCALATE_TO_HUMAN'
    );
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- Criar enum para status do intent
DO $$ BEGIN
    CREATE TYPE intent_status AS ENUM (
        'pending',      -- Aguardando aprovação
        'approved',     -- Aprovado, aguardando execução
        'executing',    -- Em execução
        'executed',     -- Executado com sucesso
        'failed',       -- Falhou na execução
        'cancelled',    -- Cancelado manualmente
        'expired'       -- Expirou sem ação
    );
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- Criar enum para prioridade
DO $$ BEGIN
    CREATE TYPE intent_priority AS ENUM (
        'low',
        'medium',
        'high',
        'urgent'
    );
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- Tabela principal de Interaction Intents
CREATE TABLE IF NOT EXISTS public.interaction_intents (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    influencer_id UUID NOT NULL REFERENCES public.influencers(id) ON DELETE CASCADE,
    
    -- Tipo e status
    intent_type TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    priority TEXT NOT NULL DEFAULT 'medium',
    
    -- Contexto da interação original (que disparou o intent)
    trigger_type TEXT,
    trigger_interaction_id UUID REFERENCES public.interaction_history(id) ON DELETE SET NULL,
    trigger_rule_id UUID REFERENCES public.interaction_rules(id) ON DELETE SET NULL,
    
    -- Dados do usuário externo (quem interagiu)
    external_user_id TEXT,
    external_username TEXT,
    external_user_data JSONB DEFAULT '{}',
    
    -- Conteúdo original que disparou (comentário, DM, etc)
    original_content TEXT,
    original_content_id TEXT,
    original_platform TEXT DEFAULT 'instagram',
    
    -- Resposta/ação sugerida pela IA
    suggested_text TEXT,
    suggested_media_url TEXT,
    ai_reasoning TEXT,
    ai_model_used TEXT,
    ai_generated_at TIMESTAMP WITH TIME ZONE,
    
    -- Texto final (pode ser editado pelo usuário)
    final_text TEXT,
    final_media_url TEXT,
    
    -- Referência ao conteúdo (se for intent de publicação)
    content_item_id UUID REFERENCES public.content_items(id) ON DELETE SET NULL,
    
    -- Resultado da execução
    execution_result JSONB DEFAULT '{}',
    platform_response_id TEXT,
    executed_at TIMESTAMP WITH TIME ZONE,
    
    -- Aprovação
    approved_at TIMESTAMP WITH TIME ZONE,
    approved_by TEXT,
    
    -- Expiração
    expires_at TIMESTAMP WITH TIME ZONE,
    
    -- Metadata
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Índices para busca rápida
CREATE INDEX IF NOT EXISTS idx_interaction_intents_influencer_status 
ON public.interaction_intents(influencer_id, status);

CREATE INDEX IF NOT EXISTS idx_interaction_intents_type 
ON public.interaction_intents(influencer_id, intent_type);

CREATE INDEX IF NOT EXISTS idx_interaction_intents_priority 
ON public.interaction_intents(priority, status);

CREATE INDEX IF NOT EXISTS idx_interaction_intents_created 
ON public.interaction_intents(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_interaction_intents_expires 
ON public.interaction_intents(expires_at) WHERE status = 'pending';

-- RLS para interaction_intents
ALTER TABLE public.interaction_intents ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public read access for interaction_intents" 
ON public.interaction_intents FOR SELECT USING (true);

CREATE POLICY "Public insert access for interaction_intents" 
ON public.interaction_intents FOR INSERT WITH CHECK (true);

CREATE POLICY "Public update access for interaction_intents" 
ON public.interaction_intents FOR UPDATE USING (true);

CREATE POLICY "Public delete access for interaction_intents" 
ON public.interaction_intents FOR DELETE USING (true);

-- Trigger para updated_at
DROP TRIGGER IF EXISTS update_interaction_intents_updated_at ON public.interaction_intents;
CREATE TRIGGER update_interaction_intents_updated_at
BEFORE UPDATE ON public.interaction_intents
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 3) TABELA DE MAPEAMENTO: INTERAÇÕES PERMITIDAS DO INSTAGRAM
-- =====================================================

CREATE TABLE IF NOT EXISTS public.instagram_api_capabilities (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    
    -- Identificação
    capability_key TEXT NOT NULL UNIQUE,
    capability_name TEXT NOT NULL,
    capability_category TEXT NOT NULL,
    -- Categories: 'publishing', 'comments', 'messaging', 'insights', 'moderation'
    
    -- Configuração
    is_enabled BOOLEAN DEFAULT true,
    requires_approval BOOLEAN DEFAULT true,
    
    -- Limites da API
    rate_limit_per_hour INTEGER,
    rate_limit_per_day INTEGER,
    
    -- Requisitos
    required_permissions TEXT[],
    -- Ex: ['instagram_basic', 'instagram_content_publish', 'instagram_manage_comments']
    
    -- Documentação
    api_endpoint TEXT,
    documentation_url TEXT,
    notes TEXT,
    
    -- Metadata
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- RLS
ALTER TABLE public.instagram_api_capabilities ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public read access for instagram_api_capabilities" 
ON public.instagram_api_capabilities FOR SELECT USING (true);

CREATE POLICY "Public insert access for instagram_api_capabilities" 
ON public.instagram_api_capabilities FOR INSERT WITH CHECK (true);

CREATE POLICY "Public update access for instagram_api_capabilities" 
ON public.instagram_api_capabilities FOR UPDATE USING (true);

-- Seed das capabilities permitidas
INSERT INTO public.instagram_api_capabilities (
    capability_key, 
    capability_name, 
    capability_category,
    requires_approval,
    rate_limit_per_hour,
    required_permissions,
    api_endpoint,
    notes
) VALUES
    -- Publicação
    ('publish_feed_post', 'Publicar Feed Post', 'publishing', true, 25, 
     ARRAY['instagram_content_publish'], 
     '/me/media', 
     'Publica imagem ou carrossel no feed'),
    
    ('publish_story', 'Publicar Story', 'publishing', true, 50, 
     ARRAY['instagram_content_publish'], 
     '/me/media', 
     'Publica story (imagem ou vídeo de até 60s)'),
    
    ('publish_reel', 'Publicar Reel', 'publishing', true, 25, 
     ARRAY['instagram_content_publish'], 
     '/me/media', 
     'Publica reel (vídeo vertical de até 90s)'),
    
    -- Comentários
    ('read_comments', 'Ler Comentários', 'comments', false, 200, 
     ARRAY['instagram_manage_comments'], 
     '/{media-id}/comments', 
     'Lê comentários dos próprios posts'),
    
    ('reply_comment', 'Responder Comentário', 'comments', true, 60, 
     ARRAY['instagram_manage_comments'], 
     '/{comment-id}/replies', 
     'Responde a um comentário específico'),
    
    ('hide_comment', 'Ocultar Comentário', 'moderation', true, 100, 
     ARRAY['instagram_manage_comments'], 
     '/{comment-id}', 
     'Oculta um comentário'),
    
    ('delete_comment', 'Deletar Comentário', 'moderation', true, 50, 
     ARRAY['instagram_manage_comments'], 
     '/{comment-id}', 
     'Deleta um comentário'),
    
    -- Mensagens (DM)
    ('read_dms', 'Ler DMs', 'messaging', false, 100, 
     ARRAY['instagram_manage_messages'], 
     '/me/conversations', 
     'Lê mensagens diretas recebidas'),
    
    ('reply_dm', 'Responder DM', 'messaging', true, 50, 
     ARRAY['instagram_manage_messages'], 
     '/me/messages', 
     'Responde a uma DM recebida'),
    
    ('send_welcome_dm', 'Enviar DM de Boas-vindas', 'messaging', true, 30, 
     ARRAY['instagram_manage_messages'], 
     '/me/messages', 
     'Envia DM para usuários que interagiram recentemente'),
    
    -- Insights
    ('read_media_insights', 'Ler Insights de Mídia', 'insights', false, 200, 
     ARRAY['instagram_manage_insights'], 
     '/{media-id}/insights', 
     'Lê métricas de posts, stories e reels'),
    
    ('read_account_insights', 'Ler Insights da Conta', 'insights', false, 100, 
     ARRAY['instagram_manage_insights'], 
     '/me/insights', 
     'Lê métricas gerais da conta')
     
ON CONFLICT (capability_key) DO NOTHING;

-- 4) VIEW PARA PENDENTES (Influencer → Interações → Pendentes)
-- =====================================================

CREATE OR REPLACE VIEW public.pending_intents_view AS
SELECT 
    ii.id,
    ii.influencer_id,
    i.name as influencer_name,
    i.handle as influencer_handle,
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
    -- Tempo desde criação
    EXTRACT(EPOCH FROM (now() - ii.created_at)) / 3600 as hours_pending,
    -- Se está próximo de expirar
    CASE 
        WHEN ii.expires_at IS NOT NULL AND ii.expires_at < now() + interval '2 hours' 
        THEN true 
        ELSE false 
    END as expiring_soon
FROM public.interaction_intents ii
JOIN public.influencers i ON i.id = ii.influencer_id
WHERE ii.status IN ('pending', 'approved')
ORDER BY 
    CASE ii.priority 
        WHEN 'urgent' THEN 1 
        WHEN 'high' THEN 2 
        WHEN 'medium' THEN 3 
        WHEN 'low' THEN 4 
    END,
    ii.created_at ASC;