
-- 1) Add auto_approve_enabled to influencers
ALTER TABLE public.influencers
  ADD COLUMN IF NOT EXISTS auto_approve_enabled boolean NOT NULL DEFAULT true;

-- 2) For influencers WITH a brand_client_id, default to true (admin can turn off)
-- No action needed since default is already true

-- 3) Update the auto_enqueue trigger to fire on UPDATE to Approved (not INSERT)
-- Drop old INSERT trigger
DROP TRIGGER IF EXISTS trg_auto_enqueue_content ON public.content_items;

-- Rewrite function to handle BOTH insert (if already Approved) and update (transition to Approved)
CREATE OR REPLACE FUNCTION public.auto_enqueue_content()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $function$
BEGIN
  -- Only enqueue when status becomes 'Approved'
  -- On INSERT: check if NEW.status = 'Approved'
  -- On UPDATE: check if status changed TO 'Approved'
  IF NEW.status = 'Approved' AND (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM 'Approved') THEN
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

      -- Update publish_pipeline_status
      NEW.publish_pipeline_status := 'queued';
    END IF;
  END IF;

  RETURN NEW;
END;
$function$;

-- Create trigger for both INSERT and UPDATE
CREATE TRIGGER trg_auto_enqueue_content
  BEFORE INSERT OR UPDATE OF status ON public.content_items
  FOR EACH ROW
  EXECUTE FUNCTION public.auto_enqueue_content();

-- 4) Create function for auto-approve on content creation
-- This is called by generate-content edge function after inserting content
CREATE OR REPLACE FUNCTION public.auto_approve_content(_content_id uuid, _influencer_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  _auto_approve boolean;
  _updated_status text;
BEGIN
  -- Check if influencer has auto_approve_enabled
  SELECT auto_approve_enabled INTO _auto_approve
  FROM public.influencers
  WHERE id = _influencer_id;

  IF _auto_approve IS TRUE THEN
    -- Auto-approve: transition from Draft to Approved
    UPDATE public.content_items
    SET status = 'Approved',
        approval_status = 'AutoApproved'
    WHERE id = _content_id
      AND status = 'Draft';

    GET DIAGNOSTICS _updated_status = ROW_COUNT;

    RETURN jsonb_build_object(
      'approved', true,
      'method', 'auto',
      'rows_updated', _updated_status
    );
  ELSE
    -- Leave as Draft, pending client/admin approval
    RETURN jsonb_build_object(
      'approved', false,
      'method', 'pending_client_approval'
    );
  END IF;
END;
$$;
