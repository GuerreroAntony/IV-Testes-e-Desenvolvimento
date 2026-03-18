-- Adicionar coluna parent_content_id para vincular VideoShort ao conteúdo pai
ALTER TABLE public.content_items 
ADD COLUMN IF NOT EXISTS parent_content_id UUID REFERENCES public.content_items(id) ON DELETE SET NULL;

-- Criar índice para consultas eficientes
CREATE INDEX IF NOT EXISTS idx_content_items_parent_content_id 
ON public.content_items(parent_content_id) WHERE parent_content_id IS NOT NULL;

-- Comentário explicativo
COMMENT ON COLUMN public.content_items.parent_content_id IS 'Referência ao conteúdo pai quando este é um VideoShort derivado de um FeedPost ou Story';