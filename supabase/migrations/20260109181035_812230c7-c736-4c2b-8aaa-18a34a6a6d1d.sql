-- Adiciona campo para múltiplas fotos âncora por influenciador
-- anchor_images armazena array de objetos: {type: 'closeup'|'medium'|'fullbody'|'profile', url: string}
COMMENT ON COLUMN public.influencers.anchor_images IS 'Array of anchor images with types: closeup, medium, fullbody, profile. Each object has {type, url} structure.';