import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export interface CharacterProfile {
  id: string;
  influencer_id: string;
  character_name: string;
  internal_name: string | null;
  category: string;
  short_description: string | null;
  public_bio: string | null;
  universe_name: string | null;
  backstory: string | null;
  language: string;
  audience: string | null;
  personality_json: any;
  visual_identity_json: any;
  style_lock_json: any;
  story_universe_json: any;
  content_modes_json: any;
  continuity_preset: string;
  continuity_controls_json: any;
  identity_prompt: string | null;
  advanced_settings_json: any;
  status: string;
  created_at: string;
  updated_at: string;
}

export interface CharacterWithInfluencer extends CharacterProfile {
  influencer?: {
    id: string;
    name: string;
    handle: string;
    profile_photo_url: string | null;
    status: string;
  };
}

export function useCharacterProfiles() {
  return useQuery({
    queryKey: ["character-profiles"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("character_profiles")
        .select(`
          *,
          influencer:influencers(id, name, handle, profile_photo_url, status)
        `)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return (data || []) as unknown as CharacterWithInfluencer[];
    },
  });
}

export function useCharacterProfile(id: string | undefined) {
  return useQuery({
    queryKey: ["character-profile", id],
    enabled: !!id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("character_profiles")
        .select(`
          *,
          influencer:influencers(id, name, handle, profile_photo_url, status)
        `)
        .eq("id", id!)
        .maybeSingle();

      if (error) throw error;
      return data as unknown as CharacterWithInfluencer | null;
    },
  });
}

export function useCharacterReferenceAssets(characterProfileId: string | undefined) {
  return useQuery({
    queryKey: ["character-reference-assets", characterProfileId],
    enabled: !!characterProfileId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("character_reference_assets")
        .select("*")
        .eq("character_profile_id", characterProfileId!)
        .order("sort_order");

      if (error) throw error;
      return data || [];
    },
  });
}

export function useCharacterSceneMemory(characterProfileId: string | undefined) {
  return useQuery({
    queryKey: ["character-scene-memory", characterProfileId],
    enabled: !!characterProfileId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("character_scene_memory")
        .select("*")
        .eq("character_profile_id", characterProfileId!)
        .order("created_at", { ascending: false })
        .limit(50);

      if (error) throw error;
      return data || [];
    },
  });
}

export function useCharacterEpisodeMemory(characterProfileId: string | undefined) {
  return useQuery({
    queryKey: ["character-episode-memory", characterProfileId],
    enabled: !!characterProfileId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("character_episode_memory")
        .select("*")
        .eq("character_profile_id", characterProfileId!)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data || [];
    },
  });
}

export function useCreateCharacter() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: {
      character_name: string;
      internal_name?: string;
      category: string;
      short_description?: string;
      public_bio?: string;
      universe_name?: string;
      backstory?: string;
      language?: string;
      audience?: string;
      personality_json?: any;
      visual_identity_json?: any;
      style_lock_json?: any;
      story_universe_json?: any;
      content_modes_json?: any;
      continuity_preset?: string;
      continuity_controls_json?: any;
      identity_prompt?: string;
    }) => {
      const normalizedHandle = `@${(data.internal_name || data.character_name)
        .toLowerCase()
        .replace(/\s+/g, "_")}`;

      // 1) Reuse existing influencer by handle when it already exists (idempotent wizard saves)
      const { data: existingInfluencer, error: existingInfluencerError } = await supabase
        .from("influencers")
        .select("id, influencer_type")
        .eq("handle", normalizedHandle)
        .maybeSingle();

      if (existingInfluencerError) throw existingInfluencerError;

      if (existingInfluencer && existingInfluencer.influencer_type !== "character") {
        throw new Error("Esse @handle já está em uso por outro tipo de influenciador.");
      }

      let influencerId = existingInfluencer?.id;

      if (!influencerId) {
        const {
          data: { user },
        } = await supabase.auth.getUser();

        const { data: newInfluencer, error: infError } = await supabase
          .from("influencers")
          .insert({
            name: data.character_name,
            handle: normalizedHandle,
            niche: "Lifestyle" as any,
            posting_frequency: "3xWeek" as any,
            status: "Active" as any,
            risk_level: "Low" as any,
            language: data.language || "pt-BR",
            country_focus: "BR",
            influencer_type: "character" as any,
            created_by: user?.id ?? null,
          })
          .select("id")
          .single();

        if (infError) throw infError;
        influencerId = newInfluencer.id;
      }

      if (!influencerId) throw new Error("Não foi possível criar ou recuperar o influenciador.");

      // 2) Upsert character profile by influencer_id (prevents duplicate draft failures)
      const { data: profile, error: profileError } = await supabase
        .from("character_profiles")
        .upsert(
          {
            influencer_id: influencerId,
            character_name: data.character_name,
            internal_name: data.internal_name,
            category: data.category as any,
            short_description: data.short_description,
            public_bio: data.public_bio,
            universe_name: data.universe_name,
            backstory: data.backstory,
            language: data.language || "pt-BR",
            audience: data.audience,
            personality_json: data.personality_json || {},
            visual_identity_json: data.visual_identity_json || {},
            style_lock_json: data.style_lock_json || {},
            story_universe_json: data.story_universe_json || {},
            content_modes_json: data.content_modes_json || [],
            continuity_preset: data.continuity_preset || "ultra_consistent",
            continuity_controls_json: data.continuity_controls_json || {},
            identity_prompt: data.identity_prompt,
          },
          { onConflict: "influencer_id" }
        )
        .select()
        .single();

      if (profileError) throw profileError;

      return { influencer: { id: influencerId }, profile };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["character-profiles"] });
      queryClient.invalidateQueries({ queryKey: ["influencers"] });
      toast.success("Personagem criado com sucesso!");
    },
    onError: (error) => {
      console.error("Error creating character:", error);
      toast.error(error instanceof Error ? error.message : "Erro ao criar personagem");
    },
  });
}

export function useUpdateCharacterProfile() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, ...updates }: Partial<CharacterProfile> & { id: string }) => {
      const { category, ...rest } = updates;
      const payload: any = { ...rest, updated_at: new Date().toISOString() };
      if (category) payload.category = category;
      const { data, error } = await supabase
        .from("character_profiles")
        .update(payload)
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["character-profiles"] });
      queryClient.invalidateQueries({ queryKey: ["character-profile", data.id] });
      toast.success("Personagem atualizado!");
    },
    onError: () => {
      toast.error("Erro ao atualizar personagem");
    },
  });
}

export function useUploadCharacterAsset() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      characterProfileId,
      file,
      assetType,
      sortOrder = 0,
    }: {
      characterProfileId: string;
      file: File;
      assetType: string;
      sortOrder?: number;
    }) => {
      const ext = file.name.split(".").pop();
      const path = `${characterProfileId}/${assetType}_${Date.now()}.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from("character-assets")
        .upload(path, file);

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from("character-assets")
        .getPublicUrl(path);

      const { data, error } = await supabase
        .from("character_reference_assets")
        .insert({
          character_profile_id: characterProfileId,
          asset_type: assetType,
          file_url: publicUrl,
          sort_order: sortOrder,
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: ["character-reference-assets", variables.characterProfileId],
      });
      toast.success("Referência visual adicionada!");
    },
    onError: () => {
      toast.error("Erro ao fazer upload");
    },
  });
}
