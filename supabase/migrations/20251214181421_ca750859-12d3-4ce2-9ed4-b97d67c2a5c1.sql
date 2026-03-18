-- Create diagnostics_runs table
CREATE TABLE public.diagnostics_runs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  run_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  summary_status TEXT NOT NULL DEFAULT 'pending',
  results_json JSONB,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.diagnostics_runs ENABLE ROW LEVEL SECURITY;

-- Create public access policies
CREATE POLICY "Public read access" ON public.diagnostics_runs FOR SELECT USING (true);
CREATE POLICY "Public insert access" ON public.diagnostics_runs FOR INSERT WITH CHECK (true);
CREATE POLICY "Public update access" ON public.diagnostics_runs FOR UPDATE USING (true);
CREATE POLICY "Public delete access" ON public.diagnostics_runs FOR DELETE USING (true);