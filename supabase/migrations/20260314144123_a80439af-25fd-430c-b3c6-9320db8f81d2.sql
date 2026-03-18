-- character_profiles: owners can SELECT, INSERT, UPDATE, DELETE
CREATE POLICY "Owners can view own character profiles"
ON public.character_profiles FOR SELECT TO authenticated
USING (EXISTS (
  SELECT 1 FROM public.influencers i
  WHERE i.id = character_profiles.influencer_id
    AND i.created_by = auth.uid()
));

CREATE POLICY "Owners can create character profiles"
ON public.character_profiles FOR INSERT TO authenticated
WITH CHECK (EXISTS (
  SELECT 1 FROM public.influencers i
  WHERE i.id = character_profiles.influencer_id
    AND (i.created_by = auth.uid() OR i.created_by IS NULL)
));

CREATE POLICY "Owners can update own character profiles"
ON public.character_profiles FOR UPDATE TO authenticated
USING (EXISTS (
  SELECT 1 FROM public.influencers i
  WHERE i.id = character_profiles.influencer_id
    AND i.created_by = auth.uid()
));

CREATE POLICY "Owners can delete own character profiles"
ON public.character_profiles FOR DELETE TO authenticated
USING (EXISTS (
  SELECT 1 FROM public.influencers i
  WHERE i.id = character_profiles.influencer_id
    AND i.created_by = auth.uid()
));

-- character_reference_assets: owners can CRUD
CREATE POLICY "Owners can view own character assets"
ON public.character_reference_assets FOR SELECT TO authenticated
USING (EXISTS (
  SELECT 1 FROM public.character_profiles cp
  JOIN public.influencers i ON i.id = cp.influencer_id
  WHERE cp.id = character_reference_assets.character_profile_id
    AND i.created_by = auth.uid()
));

CREATE POLICY "Owners can create character assets"
ON public.character_reference_assets FOR INSERT TO authenticated
WITH CHECK (EXISTS (
  SELECT 1 FROM public.character_profiles cp
  JOIN public.influencers i ON i.id = cp.influencer_id
  WHERE cp.id = character_reference_assets.character_profile_id
    AND (i.created_by = auth.uid() OR i.created_by IS NULL)
));

CREATE POLICY "Owners can update own character assets"
ON public.character_reference_assets FOR UPDATE TO authenticated
USING (EXISTS (
  SELECT 1 FROM public.character_profiles cp
  JOIN public.influencers i ON i.id = cp.influencer_id
  WHERE cp.id = character_reference_assets.character_profile_id
    AND i.created_by = auth.uid()
));

CREATE POLICY "Owners can delete own character assets"
ON public.character_reference_assets FOR DELETE TO authenticated
USING (EXISTS (
  SELECT 1 FROM public.character_profiles cp
  JOIN public.influencers i ON i.id = cp.influencer_id
  WHERE cp.id = character_reference_assets.character_profile_id
    AND i.created_by = auth.uid()
));

-- character_generation_jobs: owners can CRUD
CREATE POLICY "Owners can view own character jobs"
ON public.character_generation_jobs FOR SELECT TO authenticated
USING (EXISTS (
  SELECT 1 FROM public.character_profiles cp
  JOIN public.influencers i ON i.id = cp.influencer_id
  WHERE cp.id = character_generation_jobs.character_profile_id
    AND i.created_by = auth.uid()
));

CREATE POLICY "Owners can create character jobs"
ON public.character_generation_jobs FOR INSERT TO authenticated
WITH CHECK (EXISTS (
  SELECT 1 FROM public.character_profiles cp
  JOIN public.influencers i ON i.id = cp.influencer_id
  WHERE cp.id = character_generation_jobs.character_profile_id
    AND (i.created_by = auth.uid() OR i.created_by IS NULL)
));

CREATE POLICY "Owners can update own character jobs"
ON public.character_generation_jobs FOR UPDATE TO authenticated
USING (EXISTS (
  SELECT 1 FROM public.character_profiles cp
  JOIN public.influencers i ON i.id = cp.influencer_id
  WHERE cp.id = character_generation_jobs.character_profile_id
    AND i.created_by = auth.uid()
));

-- character_scene_memory: owners can CRUD
CREATE POLICY "Owners can view own scene memory"
ON public.character_scene_memory FOR SELECT TO authenticated
USING (EXISTS (
  SELECT 1 FROM public.character_profiles cp
  JOIN public.influencers i ON i.id = cp.influencer_id
  WHERE cp.id = character_scene_memory.character_profile_id
    AND i.created_by = auth.uid()
));

CREATE POLICY "Owners can create scene memory"
ON public.character_scene_memory FOR INSERT TO authenticated
WITH CHECK (EXISTS (
  SELECT 1 FROM public.character_profiles cp
  JOIN public.influencers i ON i.id = cp.influencer_id
  WHERE cp.id = character_scene_memory.character_profile_id
    AND (i.created_by = auth.uid() OR i.created_by IS NULL)
));

-- character_episode_memory: owners can CRUD
CREATE POLICY "Owners can view own episode memory"
ON public.character_episode_memory FOR SELECT TO authenticated
USING (EXISTS (
  SELECT 1 FROM public.character_profiles cp
  JOIN public.influencers i ON i.id = cp.influencer_id
  WHERE cp.id = character_episode_memory.character_profile_id
    AND i.created_by = auth.uid()
));

CREATE POLICY "Owners can create episode memory"
ON public.character_episode_memory FOR INSERT TO authenticated
WITH CHECK (EXISTS (
  SELECT 1 FROM public.character_profiles cp
  JOIN public.influencers i ON i.id = cp.influencer_id
  WHERE cp.id = character_episode_memory.character_profile_id
    AND (i.created_by = auth.uid() OR i.created_by IS NULL)
));