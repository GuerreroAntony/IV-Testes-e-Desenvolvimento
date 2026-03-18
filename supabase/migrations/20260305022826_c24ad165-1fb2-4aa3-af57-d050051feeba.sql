
-- Drop existing trigger if it exists
DROP TRIGGER IF EXISTS auto_enqueue_content_trigger ON public.content_items;

-- Recreate the function as AFTER trigger compatible
CREATE OR REPLACE FUNCTION public.auto_enqueue_content()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.status = 'Approved' AND (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM 'Approved') THEN
    IF EXISTS (
      SELECT 1 FROM public.influencers
      WHERE id = NEW.influencer_id
      AND auto_publish_enabled = true
    ) THEN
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

      UPDATE public.content_items
      SET publish_pipeline_status = 'queued'
      WHERE id = NEW.id
        AND (publish_pipeline_status IS DISTINCT FROM 'queued');
    END IF;
  END IF;

  RETURN NEW;
END;
$function$;

-- Create as AFTER trigger so the content_items row exists when content_queue FK is checked
CREATE TRIGGER auto_enqueue_content_trigger
  AFTER INSERT OR UPDATE ON public.content_items
  FOR EACH ROW
  EXECUTE FUNCTION public.auto_enqueue_content();
