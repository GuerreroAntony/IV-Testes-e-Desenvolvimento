
-- Update the auto_enqueue_content trigger function to also set publish_pipeline_status
CREATE OR REPLACE FUNCTION public.auto_enqueue_content()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
  -- Check if influencer has auto_publish_enabled
  IF EXISTS (
    SELECT 1 FROM public.influencers
    WHERE id = NEW.influencer_id
    AND auto_publish_enabled = true
  ) THEN
    -- Insert into content_queue
    INSERT INTO public.content_queue (content_item_id, influencer_id, platform, status, client_id)
    VALUES (
      NEW.id,
      NEW.influencer_id,
      COALESCE(
        (SELECT auto_publish_provider FROM public.influencers WHERE id = NEW.influencer_id),
        'shareboost'
      ),
      'ready',
      COALESCE(NEW.target_client_id, '00000000-0000-0000-0000-000000000001')
    )
    ON CONFLICT (content_item_id, platform) DO NOTHING;

    -- Update the content_item's publish_pipeline_status so the Fábrica reflects it
    NEW.publish_pipeline_status := 'queued';
  END IF;
  
  RETURN NEW;
END;
$function$;

-- Also fix existing Sofia items that are already in queue but show NotConnected
UPDATE public.content_items
SET publish_pipeline_status = 'queued'
WHERE id IN (
  SELECT content_item_id FROM public.content_queue 
  WHERE status IN ('ready', 'queued') 
  AND influencer_id = '04ce6480-6804-429b-af08-d21b2170b120'
)
AND publish_pipeline_status = 'NotConnected';
