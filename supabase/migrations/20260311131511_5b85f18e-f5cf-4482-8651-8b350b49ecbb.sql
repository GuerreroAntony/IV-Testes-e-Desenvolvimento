
ALTER TABLE public.influencer_persona_expanded 
ADD COLUMN IF NOT EXISTS marcas_representadas JSONB DEFAULT '[]',
ADD COLUMN IF NOT EXISTS marcas_proibidas JSONB DEFAULT '[]',
ADD COLUMN IF NOT EXISTS categorias_sensiveis JSONB DEFAULT '[]',
ADD COLUMN IF NOT EXISTS concorrentes_diretos JSONB DEFAULT '[]',
ADD COLUMN IF NOT EXISTS collab_permitida BOOLEAN DEFAULT true,
ADD COLUMN IF NOT EXISTS whitelist_collabs JSONB DEFAULT '[]';
