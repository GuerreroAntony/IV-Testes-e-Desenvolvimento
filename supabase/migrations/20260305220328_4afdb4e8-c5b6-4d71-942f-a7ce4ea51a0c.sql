-- Remove the problematic BEFORE trigger that causes FK violations
-- The AFTER trigger (auto_enqueue_content_trigger) is the correct one
DROP TRIGGER IF EXISTS trg_auto_enqueue_content ON public.content_items;