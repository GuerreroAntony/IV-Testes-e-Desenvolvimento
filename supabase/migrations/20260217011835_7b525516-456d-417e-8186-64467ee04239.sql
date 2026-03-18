
-- Add 'content_delivery' and 'video_import' and 'backfill' to allowed origins
ALTER TABLE public.influencer_credits_ledger 
DROP CONSTRAINT influencer_credits_ledger_origin_check;

ALTER TABLE public.influencer_credits_ledger 
ADD CONSTRAINT influencer_credits_ledger_origin_check 
CHECK (origin = ANY (ARRAY['manual', 'plan_grant', 'content_factory', 'refund', 'adjustment', 'content_delivery', 'video_import', 'backfill']));

-- Also clean up the usage events that were inserted but failed to debit
-- (the unique constraint prevented the debit but events were created)
DELETE FROM public.content_usage_events WHERE source = 'backfill';
