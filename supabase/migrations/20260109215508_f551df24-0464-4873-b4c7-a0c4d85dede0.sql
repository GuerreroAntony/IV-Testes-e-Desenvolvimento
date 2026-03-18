-- Create angelica_daily_outbox table for ORA integration
CREATE TABLE public.angelica_daily_outbox (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  date DATE NOT NULL UNIQUE,
  payload JSONB NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'failed')),
  last_error TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.angelica_daily_outbox ENABLE ROW LEVEL SECURITY;

-- Allow service role full access (edge functions use service role)
CREATE POLICY "Service role has full access to angelica_daily_outbox"
ON public.angelica_daily_outbox
FOR ALL
USING (true)
WITH CHECK (true);

-- Add index for date lookups
CREATE INDEX idx_angelica_daily_outbox_date ON public.angelica_daily_outbox(date);
CREATE INDEX idx_angelica_daily_outbox_status ON public.angelica_daily_outbox(status);