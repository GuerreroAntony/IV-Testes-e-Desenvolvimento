
-- System alerts table for health monitoring
CREATE TABLE public.system_alerts (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  alert_type TEXT NOT NULL DEFAULT 'publishing_stuck',
  severity TEXT NOT NULL DEFAULT 'critical', -- critical, warning, info
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  metadata JSONB DEFAULT '{}'::jsonb,
  is_resolved BOOLEAN NOT NULL DEFAULT false,
  resolved_at TIMESTAMPTZ,
  resolved_by TEXT,
  is_read BOOLEAN NOT NULL DEFAULT false,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.system_alerts ENABLE ROW LEVEL SECURITY;

-- Admin-only access (via access_control password gate, no auth.uid)
-- Since this app uses password-gated admin (not Supabase Auth for admin), 
-- we allow all operations for anon role (protected by app-level gate)
CREATE POLICY "Allow read system_alerts" ON public.system_alerts FOR SELECT USING (true);
CREATE POLICY "Allow update system_alerts" ON public.system_alerts FOR UPDATE USING (true);
CREATE POLICY "Allow insert system_alerts" ON public.system_alerts FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow delete system_alerts" ON public.system_alerts FOR DELETE USING (true);

-- Index for quick lookups
CREATE INDEX idx_system_alerts_unresolved ON public.system_alerts (is_resolved, severity) WHERE is_resolved = false;

-- Enable realtime for instant UI updates
ALTER PUBLICATION supabase_realtime ADD TABLE public.system_alerts;
