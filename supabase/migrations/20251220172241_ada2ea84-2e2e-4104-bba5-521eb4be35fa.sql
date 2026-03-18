-- Add identity_rules_version to content_items for versioning
ALTER TABLE public.content_items 
ADD COLUMN IF NOT EXISTS identity_rules_version integer DEFAULT 1;

-- Set version 2 as default for new items going forward
ALTER TABLE public.content_items 
ALTER COLUMN identity_rules_version SET DEFAULT 2;

-- Add IdentityPackGenerated event type
ALTER TYPE public.event_type ADD VALUE IF NOT EXISTS 'IdentityPackGenerated';