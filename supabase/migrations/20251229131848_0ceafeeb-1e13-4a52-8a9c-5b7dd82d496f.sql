-- Corrigir a view para usar SECURITY INVOKER (padrão mais seguro)
DROP VIEW IF EXISTS public.pending_intents_view;

CREATE VIEW public.pending_intents_view
WITH (security_invoker = true)
AS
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
    EXTRACT(EPOCH FROM (now() - ii.created_at)) / 3600 as hours_pending,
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