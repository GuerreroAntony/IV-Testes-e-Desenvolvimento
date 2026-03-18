import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Influencer, NicheType } from "@/types/database";
import { toast } from "sonner";
import { resolveTimezoneFromLanguage, resolvePostingWindow } from "@/lib/timezoneUtils";
import { normalizeHandle } from "@/lib/handleUtils";
import { useCreatorAuth } from "@/contexts/CreatorAuthContext";

export interface CreateUserInfluencerInput {
  name: string;
  handle: string;
  niche: NicheType;
  language?: string;
  gender?: string;
  userDescription?: string;
}

/**
 * Hook to get influencers created by the current authenticated user
 */
export function useUserInfluencers() {
  const { user, isLoading: authLoading } = useCreatorAuth();
  
  return useQuery({
    queryKey: ["user-influencers", user?.id],
    queryFn: async () => {
      if (!user) return [];
      
      const { data, error } = await supabase
        .from("influencers")
        .select("*")
        .eq("created_by", user.id)
        .is("deleted_at", null)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data as Influencer[];
    },
    enabled: !!user && !authLoading,
  });
}

/**
 * Hook to get a single influencer owned by the current user
 */
export function useUserInfluencer(id: string) {
  const { user, isLoading: authLoading } = useCreatorAuth();
  
  return useQuery({
    queryKey: ["user-influencer", id, user?.id],
    queryFn: async () => {
      if (!user) return null;
      
      const { data, error } = await supabase
        .from("influencers")
        .select("*")
        .eq("id", id)
        .eq("created_by", user.id)
        .maybeSingle();

      if (error) throw error;
      return data as Influencer | null;
    },
    enabled: !!id && !!user && !authLoading,
  });
}

/**
 * Hook to create an influencer linked to the current authenticated user
 */
export function useCreateUserInfluencer() {
  const queryClient = useQueryClient();
  const { user } = useCreatorAuth();

  return useMutation({
    mutationFn: async (input: CreateUserInfluencerInput): Promise<Influencer> => {
      if (!user) {
        throw new Error("Você precisa estar logado para criar um influenciador");
      }
      
      console.log("[useCreateUserInfluencer] Starting creation for user:", user.id);
      
      // Normalize handle (remove @, lowercase, trim)
      const normalizedHandle = normalizeHandle(input.handle);
      
      // Validate inputs
      if (!input.name.trim()) {
        throw new Error("Nome é obrigatório");
      }
      if (!normalizedHandle) {
        throw new Error("Handle é obrigatório");
      }
      if (!input.niche) {
        throw new Error("Nicho é obrigatório");
      }

      // Check for duplicate handle
      const { data: existing } = await supabase
        .from("influencers")
        .select("id")
        .eq("handle", normalizedHandle)
        .is("deleted_at", null)
        .maybeSingle();

      if (existing) {
        throw new Error(`O handle "@${normalizedHandle}" já está em uso`);
      }

      // Resolve timezone and posting window from language
      const language = input.language || "pt-BR";
      const timezone = resolveTimezoneFromLanguage(language);
      const postingWindow = resolvePostingWindow("FeedPost");

      console.log("[useCreateUserInfluencer] Creating influencer with:", {
        name: input.name.trim(),
        handle: normalizedHandle,
        niche: input.niche,
        language,
        timezone,
        created_by: user.id,
      });

      // Create influencer with created_by set to current user
      const { data: influencer, error: influencerError } = await supabase
        .from("influencers")
        .insert({
          name: input.name.trim(),
          handle: normalizedHandle,
          niche: input.niche,
          language,
          timezone,
          gender: input.gender || null,
          user_description: input.userDescription || null,
          posting_frequency: "Daily",
          status: "Active",
          risk_level: "Low",
          posting_window_start: postingWindow.start,
          posting_window_end: postingWindow.end,
          profile_photo_status: "None",
          identity_pack_status: "None",
          owner_type: "user",
          created_by: user.id,
        })
        .select()
        .single();

      if (influencerError) {
        console.error("[useCreateUserInfluencer] Error creating influencer:", influencerError);
        throw new Error("Erro ao criar influenciador. Tente novamente.");
      }

      console.log("[useCreateUserInfluencer] Influencer created:", influencer.id);

      // Create empty persona record
      const { error: personaError } = await supabase
        .from("personas")
        .insert({
          influencer_id: influencer.id,
          language,
        });

      if (personaError) {
        console.error("[useCreateUserInfluencer] Error creating persona:", personaError);
      }

      // Create content decision rules
      const { error: rulesError } = await supabase
        .from("content_decision_rules")
        .insert({
          influencer_id: influencer.id,
          is_active: true,
        });

      if (rulesError) {
        console.error("[useCreateUserInfluencer] Error creating content rules:", rulesError);
      }

      // Create safety rules
      const { error: safetyError } = await supabase
        .from("safety_rules")
        .insert({
          influencer_id: influencer.id,
        });

      if (safetyError) {
        console.error("[useCreateUserInfluencer] Error creating safety rules:", safetyError);
      }

      // Log the creation
      await supabase.from("activity_logs").insert({
        influencer_id: influencer.id,
        event_type: "Published" as const,
        message: `Novo influenciador criado por usuário: ${influencer.name}`,
        payload: {
          action: "user_influencer_created",
          handle: normalizedHandle,
          niche: input.niche,
          language,
          timezone,
          user_id: user.id,
        },
      });

      console.log("[useCreateUserInfluencer] All records created successfully");
      return influencer as Influencer;
    },
    onSuccess: (influencer) => {
      queryClient.invalidateQueries({ queryKey: ["user-influencers"] });
      queryClient.invalidateQueries({ queryKey: ["influencers"] });
      toast.success(`Influenciador "${influencer.name}" criado!`);
    },
    onError: (error: Error) => {
      console.error("[useCreateUserInfluencer] Mutation error:", error);
      toast.error(error.message || "Falha ao criar influenciador");
    },
  });
}

/**
 * Hook to count user's influencers (for subscription limits)
 */
export function useUserInfluencerCount() {
  const { user, isLoading: authLoading } = useCreatorAuth();
  
  return useQuery({
    queryKey: ["user-influencer-count", user?.id],
    queryFn: async () => {
      if (!user) return 0;
      
      const { count, error } = await supabase
        .from("influencers")
        .select("id", { count: "exact", head: true })
        .eq("created_by", user.id)
        .is("deleted_at", null);

      if (error) throw error;
      return count || 0;
    },
    enabled: !!user && !authLoading,
  });
}
