
-- Trigger function: auto-insert into content_queue when content is created
-- Only if the influencer has auto_publish_enabled = true
CREATE OR REPLACE FUNCTION public.auto_enqueue_content()
RETURNS TRIGGER AS $$
BEGIN
  -- Check if influencer has auto_publish_enabled
  IF EXISTS (
    SELECT 1 FROM public.influencers
    WHERE id = NEW.influencer_id
    AND auto_publish_enabled = true
  ) THEN
    -- Insert into content_queue (ignore conflicts for idempotency)
    INSERT INTO public.content_queue (content_item_id, influencer_id, platform, status)
    VALUES (NEW.id, NEW.influencer_id, 
      COALESCE(
        (SELECT auto_publish_provider FROM public.influencers WHERE id = NEW.influencer_id),
        'shareboost'
      ),
      'ready'
    )
    ON CONFLICT (content_item_id, platform) DO NOTHING;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Trigger on content_items insert
CREATE TRIGGER trg_auto_enqueue_content
  AFTER INSERT ON public.content_items
  FOR EACH ROW
  EXECUTE FUNCTION public.auto_enqueue_content();
