-- Add persona_core immutability fields to personas table
ALTER TABLE public.personas
ADD COLUMN IF NOT EXISTS persona_core_locked boolean DEFAULT false,
ADD COLUMN IF NOT EXISTS persona_core_locked_at timestamp with time zone DEFAULT NULL,
ADD COLUMN IF NOT EXISTS persona_adjustments jsonb DEFAULT '[]'::jsonb,
ADD COLUMN IF NOT EXISTS adjustment_count integer DEFAULT 0;

-- Add comment explaining the fields
COMMENT ON COLUMN public.personas.persona_core_locked IS 'When true, core persona fields cannot be overwritten, only adjustments can be added';
COMMENT ON COLUMN public.personas.persona_core_locked_at IS 'Timestamp when persona_core was locked (first generation)';
COMMENT ON COLUMN public.personas.persona_adjustments IS 'Array of incremental adjustments with timestamp, reason, and origin';
COMMENT ON COLUMN public.personas.adjustment_count IS 'Number of adjustments made to this persona';