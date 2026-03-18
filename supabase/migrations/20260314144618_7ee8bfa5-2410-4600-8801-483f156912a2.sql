-- Allow Character Studio operations for public sessions following existing influencer ownership model
-- (owner via auth.uid() OR legacy/unowned records with created_by IS NULL)

-- character_profiles (public session compatible)
CREATE POLICY "Public can view own or unowned character profiles"
ON public.character_profiles FOR SELECT TO public
USING (
  EXISTS (
    SELECT 1 FROM public.influencers i
    WHERE i.id = character_profiles.influencer_id
      AND (i.created_by = auth.uid() OR i.created_by IS NULL)
  )
);

CREATE POLICY "Public can create own or unowned character profiles"
ON public.character_profiles FOR INSERT TO public
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.influencers i
    WHERE i.id = character_profiles.influencer_id
      AND (i.created_by = auth.uid() OR i.created_by IS NULL)
  )
);

CREATE POLICY "Public can update own or unowned character profiles"
ON public.character_profiles FOR UPDATE TO public
USING (
  EXISTS (
    SELECT 1 FROM public.influencers i
    WHERE i.id = character_profiles.influencer_id
      AND (i.created_by = auth.uid() OR i.created_by IS NULL)
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.influencers i
    WHERE i.id = character_profiles.influencer_id
      AND (i.created_by = auth.uid() OR i.created_by IS NULL)
  )
);

CREATE POLICY "Public can delete own or unowned character profiles"
ON public.character_profiles FOR DELETE TO public
USING (
  EXISTS (
    SELECT 1 FROM public.influencers i
    WHERE i.id = character_profiles.influencer_id
      AND (i.created_by = auth.uid() OR i.created_by IS NULL)
  )
);

-- character_reference_assets
CREATE POLICY "Public can view own or unowned character assets"
ON public.character_reference_assets FOR SELECT TO public
USING (
  EXISTS (
    SELECT 1
    FROM public.character_profiles cp
    JOIN public.influencers i ON i.id = cp.influencer_id
    WHERE cp.id = character_reference_assets.character_profile_id
      AND (i.created_by = auth.uid() OR i.created_by IS NULL)
  )
);

CREATE POLICY "Public can create own or unowned character assets"
ON public.character_reference_assets FOR INSERT TO public
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.character_profiles cp
    JOIN public.influencers i ON i.id = cp.influencer_id
    WHERE cp.id = character_reference_assets.character_profile_id
      AND (i.created_by = auth.uid() OR i.created_by IS NULL)
  )
);

CREATE POLICY "Public can update own or unowned character assets"
ON public.character_reference_assets FOR UPDATE TO public
USING (
  EXISTS (
    SELECT 1
    FROM public.character_profiles cp
    JOIN public.influencers i ON i.id = cp.influencer_id
    WHERE cp.id = character_reference_assets.character_profile_id
      AND (i.created_by = auth.uid() OR i.created_by IS NULL)
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.character_profiles cp
    JOIN public.influencers i ON i.id = cp.influencer_id
    WHERE cp.id = character_reference_assets.character_profile_id
      AND (i.created_by = auth.uid() OR i.created_by IS NULL)
  )
);

CREATE POLICY "Public can delete own or unowned character assets"
ON public.character_reference_assets FOR DELETE TO public
USING (
  EXISTS (
    SELECT 1
    FROM public.character_profiles cp
    JOIN public.influencers i ON i.id = cp.influencer_id
    WHERE cp.id = character_reference_assets.character_profile_id
      AND (i.created_by = auth.uid() OR i.created_by IS NULL)
  )
);

-- character_generation_jobs
CREATE POLICY "Public can view own or unowned character jobs"
ON public.character_generation_jobs FOR SELECT TO public
USING (
  EXISTS (
    SELECT 1
    FROM public.character_profiles cp
    JOIN public.influencers i ON i.id = cp.influencer_id
    WHERE cp.id = character_generation_jobs.character_profile_id
      AND (i.created_by = auth.uid() OR i.created_by IS NULL)
  )
);

CREATE POLICY "Public can create own or unowned character jobs"
ON public.character_generation_jobs FOR INSERT TO public
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.character_profiles cp
    JOIN public.influencers i ON i.id = cp.influencer_id
    WHERE cp.id = character_generation_jobs.character_profile_id
      AND (i.created_by = auth.uid() OR i.created_by IS NULL)
  )
);

CREATE POLICY "Public can update own or unowned character jobs"
ON public.character_generation_jobs FOR UPDATE TO public
USING (
  EXISTS (
    SELECT 1
    FROM public.character_profiles cp
    JOIN public.influencers i ON i.id = cp.influencer_id
    WHERE cp.id = character_generation_jobs.character_profile_id
      AND (i.created_by = auth.uid() OR i.created_by IS NULL)
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.character_profiles cp
    JOIN public.influencers i ON i.id = cp.influencer_id
    WHERE cp.id = character_generation_jobs.character_profile_id
      AND (i.created_by = auth.uid() OR i.created_by IS NULL)
  )
);

CREATE POLICY "Public can delete own or unowned character jobs"
ON public.character_generation_jobs FOR DELETE TO public
USING (
  EXISTS (
    SELECT 1
    FROM public.character_profiles cp
    JOIN public.influencers i ON i.id = cp.influencer_id
    WHERE cp.id = character_generation_jobs.character_profile_id
      AND (i.created_by = auth.uid() OR i.created_by IS NULL)
  )
);

-- character_scene_memory
CREATE POLICY "Public can view own or unowned scene memory"
ON public.character_scene_memory FOR SELECT TO public
USING (
  EXISTS (
    SELECT 1
    FROM public.character_profiles cp
    JOIN public.influencers i ON i.id = cp.influencer_id
    WHERE cp.id = character_scene_memory.character_profile_id
      AND (i.created_by = auth.uid() OR i.created_by IS NULL)
  )
);

CREATE POLICY "Public can create own or unowned scene memory"
ON public.character_scene_memory FOR INSERT TO public
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.character_profiles cp
    JOIN public.influencers i ON i.id = cp.influencer_id
    WHERE cp.id = character_scene_memory.character_profile_id
      AND (i.created_by = auth.uid() OR i.created_by IS NULL)
  )
);

CREATE POLICY "Public can update own or unowned scene memory"
ON public.character_scene_memory FOR UPDATE TO public
USING (
  EXISTS (
    SELECT 1
    FROM public.character_profiles cp
    JOIN public.influencers i ON i.id = cp.influencer_id
    WHERE cp.id = character_scene_memory.character_profile_id
      AND (i.created_by = auth.uid() OR i.created_by IS NULL)
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.character_profiles cp
    JOIN public.influencers i ON i.id = cp.influencer_id
    WHERE cp.id = character_scene_memory.character_profile_id
      AND (i.created_by = auth.uid() OR i.created_by IS NULL)
  )
);

CREATE POLICY "Public can delete own or unowned scene memory"
ON public.character_scene_memory FOR DELETE TO public
USING (
  EXISTS (
    SELECT 1
    FROM public.character_profiles cp
    JOIN public.influencers i ON i.id = cp.influencer_id
    WHERE cp.id = character_scene_memory.character_profile_id
      AND (i.created_by = auth.uid() OR i.created_by IS NULL)
  )
);

-- character_episode_memory
CREATE POLICY "Public can view own or unowned episode memory"
ON public.character_episode_memory FOR SELECT TO public
USING (
  EXISTS (
    SELECT 1
    FROM public.character_profiles cp
    JOIN public.influencers i ON i.id = cp.influencer_id
    WHERE cp.id = character_episode_memory.character_profile_id
      AND (i.created_by = auth.uid() OR i.created_by IS NULL)
  )
);

CREATE POLICY "Public can create own or unowned episode memory"
ON public.character_episode_memory FOR INSERT TO public
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.character_profiles cp
    JOIN public.influencers i ON i.id = cp.influencer_id
    WHERE cp.id = character_episode_memory.character_profile_id
      AND (i.created_by = auth.uid() OR i.created_by IS NULL)
  )
);

CREATE POLICY "Public can update own or unowned episode memory"
ON public.character_episode_memory FOR UPDATE TO public
USING (
  EXISTS (
    SELECT 1
    FROM public.character_profiles cp
    JOIN public.influencers i ON i.id = cp.influencer_id
    WHERE cp.id = character_episode_memory.character_profile_id
      AND (i.created_by = auth.uid() OR i.created_by IS NULL)
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.character_profiles cp
    JOIN public.influencers i ON i.id = cp.influencer_id
    WHERE cp.id = character_episode_memory.character_profile_id
      AND (i.created_by = auth.uid() OR i.created_by IS NULL)
  )
);

CREATE POLICY "Public can delete own or unowned episode memory"
ON public.character_episode_memory FOR DELETE TO public
USING (
  EXISTS (
    SELECT 1
    FROM public.character_profiles cp
    JOIN public.influencers i ON i.id = cp.influencer_id
    WHERE cp.id = character_episode_memory.character_profile_id
      AND (i.created_by = auth.uid() OR i.created_by IS NULL)
  )
);