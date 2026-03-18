-- Add execution settings to settings table
ALTER TABLE public.settings
ADD COLUMN IF NOT EXISTS auto_execution_enabled boolean NOT NULL DEFAULT false,
ADD COLUMN IF NOT EXISTS execution_mode text NOT NULL DEFAULT 'manual',
ADD COLUMN IF NOT EXISTS n8n_integration_enabled boolean NOT NULL DEFAULT false,
ADD COLUMN IF NOT EXISTS n8n_webhook_url text;

-- Add comment for documentation
COMMENT ON COLUMN public.settings.auto_execution_enabled IS 'When ON, jobs are sent to external executor. When OFF, jobs are created but not executed.';
COMMENT ON COLUMN public.settings.execution_mode IS 'manual or automatic';
COMMENT ON COLUMN public.settings.n8n_integration_enabled IS 'Whether n8n integration is active';
COMMENT ON COLUMN public.settings.n8n_webhook_url IS 'n8n webhook URL for job execution';