-- Create waiting list table for launch signups
CREATE TABLE public.waiting_list (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  company_name TEXT,
  whatsapp TEXT NOT NULL,
  website_or_instagram TEXT,
  message TEXT,
  source TEXT DEFAULT 'landing', -- 'ads', 'creator', 'landing'
  status TEXT DEFAULT 'pending', -- 'pending', 'contacted', 'approved', 'rejected'
  notes TEXT, -- Admin notes
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.waiting_list ENABLE ROW LEVEL SECURITY;

-- Anyone can insert (public form)
CREATE POLICY "Anyone can submit to waiting list" 
ON public.waiting_list 
FOR INSERT 
WITH CHECK (true);

-- Only admins can view
CREATE POLICY "Admins can view waiting list" 
ON public.waiting_list 
FOR SELECT 
USING (public.is_admin(auth.uid()));

-- Only admins can update
CREATE POLICY "Admins can update waiting list" 
ON public.waiting_list 
FOR UPDATE 
USING (public.is_admin(auth.uid()));

-- Trigger for updated_at
CREATE TRIGGER update_waiting_list_updated_at
BEFORE UPDATE ON public.waiting_list
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Add index for admin queries
CREATE INDEX idx_waiting_list_created_at ON public.waiting_list(created_at DESC);
CREATE INDEX idx_waiting_list_status ON public.waiting_list(status);