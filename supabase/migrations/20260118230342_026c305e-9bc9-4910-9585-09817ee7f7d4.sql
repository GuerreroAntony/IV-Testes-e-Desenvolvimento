-- Adicionar campos para o pipeline de vídeo padronizado
-- video_script_text: roteiro gerado para fala (max 220 chars)
-- video_audio_url: URL do áudio gerado pelo ElevenLabs
-- video_audio_duration_ms: duração do áudio em milissegundos

ALTER TABLE public.content_items 
ADD COLUMN IF NOT EXISTS video_script_text TEXT,
ADD COLUMN IF NOT EXISTS video_audio_duration_ms INTEGER;

-- Comentários para documentação
COMMENT ON COLUMN public.content_items.video_script_text IS 'Roteiro em primeira pessoa para fala no vídeo (max 220 chars)';
COMMENT ON COLUMN public.content_items.video_audio_duration_ms IS 'Duração do áudio gerado em milissegundos';