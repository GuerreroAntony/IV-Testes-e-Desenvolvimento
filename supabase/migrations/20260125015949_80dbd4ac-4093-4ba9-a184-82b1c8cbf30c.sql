-- =====================================================
-- IDENTITY SIMILARITY AUDIT TABLE
-- For structured logging of all face similarity checks
-- =====================================================

CREATE TABLE IF NOT EXISTS public.identity_similarity_audit (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  influencer_id uuid NOT NULL REFERENCES public.influencers(id) ON DELETE CASCADE,
  
  -- Source images
  anchor_face_url text NOT NULL,
  candidate_image_url text NOT NULL,
  
  -- Face detection results
  face_detected_anchor boolean DEFAULT true,
  face_detected_candidate boolean DEFAULT true,
  number_of_faces_detected_candidate integer DEFAULT 1,
  face_bbox_anchor jsonb,
  face_bbox_candidate jsonb,
  
  -- Model info
  embedding_model_name text DEFAULT 'gemini-2.5-pro',
  embedding_model_version text,
  preprocess_steps jsonb,
  
  -- Similarity scoring
  similarity_raw numeric,
  similarity_final numeric NOT NULL,
  threshold_used numeric NOT NULL DEFAULT 0.92,
  feature_scores jsonb,
  
  -- Decision
  decision text NOT NULL CHECK (decision IN ('accepted', 'rejected')),
  rejection_reason text CHECK (rejection_reason IN ('no_face', 'multi_face', 'low_similarity', 'wrong_identity', NULL)),
  
  -- Hashes for deduplication
  image_hash_anchor text,
  image_hash_candidate text,
  
  -- Source context
  source_function text,
  content_id uuid,
  job_id uuid,
  
  -- Full analysis for debugging
  analysis_text text
);

-- Create indexes for efficient querying
CREATE INDEX idx_identity_audit_influencer ON public.identity_similarity_audit(influencer_id);
CREATE INDEX idx_identity_audit_created ON public.identity_similarity_audit(created_at DESC);
CREATE INDEX idx_identity_audit_decision ON public.identity_similarity_audit(decision);

-- Enable RLS
ALTER TABLE public.identity_similarity_audit ENABLE ROW LEVEL SECURITY;

-- Admin-only access (via service role)
CREATE POLICY "Service role has full access to identity audits"
  ON public.identity_similarity_audit
  FOR ALL
  USING (true)
  WITH CHECK (true);

-- =====================================================
-- ADD anchor_face_url COLUMN TO INFLUENCERS
-- This becomes the SINGLE source of truth for identity
-- =====================================================

ALTER TABLE public.influencers 
ADD COLUMN IF NOT EXISTS anchor_face_url text;

-- Migrate existing identity_reference_url to anchor_face_url
UPDATE public.influencers 
SET anchor_face_url = identity_reference_url
WHERE anchor_face_url IS NULL AND identity_reference_url IS NOT NULL;

-- =====================================================
-- ADD SETTINGS FLAGS FOR AUDIT AND GUARDRAILS
-- =====================================================

ALTER TABLE public.settings
ADD COLUMN IF NOT EXISTS identity_audit_enabled boolean DEFAULT false;

ALTER TABLE public.settings
ADD COLUMN IF NOT EXISTS identity_guardrails_enabled boolean DEFAULT true;

-- Add comments for documentation
COMMENT ON TABLE public.identity_similarity_audit IS 'Structured audit log for all face similarity checks. Used for debugging identity drift issues.';
COMMENT ON COLUMN public.influencers.anchor_face_url IS 'The SINGLE source of truth for facial identity. All generated content must match this face with >= 92% similarity.';
COMMENT ON COLUMN public.settings.identity_audit_enabled IS 'When true, logs all similarity checks to identity_similarity_audit table';
COMMENT ON COLUMN public.settings.identity_guardrails_enabled IS 'When true, enforces strict face gate and 92% threshold for all content generation';