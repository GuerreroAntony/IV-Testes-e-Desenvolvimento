-- Create settings table for global configuration
CREATE TABLE public.settings (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  platform_language TEXT NOT NULL DEFAULT 'pt-BR',
  default_influencer_language TEXT NOT NULL DEFAULT 'pt-BR',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.settings ENABLE ROW LEVEL SECURITY;

-- Create policies for public access (no auth in this app)
CREATE POLICY "Public read access" ON public.settings FOR SELECT USING (true);
CREATE POLICY "Public insert access" ON public.settings FOR INSERT WITH CHECK (true);
CREATE POLICY "Public update access" ON public.settings FOR UPDATE USING (true);
CREATE POLICY "Public delete access" ON public.settings FOR DELETE USING (true);

-- Create trigger for updated_at
CREATE TRIGGER update_settings_updated_at
BEFORE UPDATE ON public.settings
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Insert default settings
INSERT INTO public.settings (platform_language, default_influencer_language) VALUES ('pt-BR', 'pt-BR');

-- Add language fields to influencers
ALTER TABLE public.influencers ADD COLUMN language TEXT DEFAULT NULL;
ALTER TABLE public.influencers ADD COLUMN country_focus TEXT DEFAULT 'BR';

-- Add language fields to personas
ALTER TABLE public.personas ADD COLUMN language TEXT DEFAULT 'pt-BR';
ALTER TABLE public.personas ADD COLUMN locale_notes TEXT DEFAULT NULL;

-- Add language fields to content_items
ALTER TABLE public.content_items ADD COLUMN language TEXT DEFAULT 'pt-BR';
ALTER TABLE public.content_items ADD COLUMN locale_notes TEXT DEFAULT NULL;

-- Add campaign_language_mode to campaigns
ALTER TABLE public.campaigns ADD COLUMN campaign_language_mode TEXT DEFAULT 'PerInfluencer';

-- Update existing influencers to pt-BR
UPDATE public.influencers SET language = 'pt-BR' WHERE language IS NULL;