-- Add timezone and posting window fields to influencers
ALTER TABLE public.influencers
ADD COLUMN IF NOT EXISTS timezone text DEFAULT 'America/Sao_Paulo',
ADD COLUMN IF NOT EXISTS posting_window_start time DEFAULT '08:30',
ADD COLUMN IF NOT EXISTS posting_window_end time DEFAULT '21:30';

-- Add TimezoneResolved event type if not exists
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_enum WHERE enumlabel = 'TimezoneResolved' AND enumtypid = 'event_type'::regtype) THEN
    ALTER TYPE event_type ADD VALUE 'TimezoneResolved';
  END IF;
END$$;