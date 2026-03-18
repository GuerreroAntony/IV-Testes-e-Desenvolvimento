import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Influencer, InfluencerStatusType, NicheType } from "@/types/database";
import { toast } from "sonner";
import { resolveTimezoneFromLanguage, resolvePostingWindow } from "@/lib/timezoneUtils";
import { normalizeHandle } from "@/lib/handleUtils";
import { getAdminSessionToken } from "@/lib/adminSession";

export interface CreateInfluencerInput {
  name: string;
  handle: string;
  niche: NicheType;
  language?: string;
  gender?: 'male' | 'female';
}

export function useInfluencers() {
  return useQuery({
    queryKey: ["influencers"],
    queryFn: async () => {
      // Admin dashboard uses an extra password gate (not standard user auth).
      // When that gate is active, requests from the browser are anonymous, so RLS would hide
      // any influencer with created_by != null. For the admin dashboard, fetch via a
      // server-side function validated by the admin gate session.
      const sessionToken = getAdminSessionToken();
      if (sessionToken) {
        const { data, error } = await supabase.functions.invoke("admin-influencers", {
          body: { action: "list", sessionToken },
        });

        if (error) throw error;
        if ((data as any)?.error) throw new Error((data as any).error);
        return ((data as any)?.influencers ?? []) as Influencer[];
      }

      const { data, error } = await supabase
        .from("influencers")
        .select("*")
        .is("deleted_at", null)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data as Influencer[];
    },
    refetchOnMount: "always",
    refetchOnWindowFocus: true,
    staleTime: 0,
  });
}

// Hook for public pages - only returns influencers marked as public for Instagram cards
export function usePublicInfluencers() {
  return useQuery({
    queryKey: ["influencers", "public"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("influencers")
        .select("*")
        .is("deleted_at", null)
        .eq("is_public", true)
        .eq("show_in_instagram_cards", true)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data as Influencer[];
    },
  });
}

// Hook for public content factory - only returns influencers visible in content factory
export function usePublicInfluencersForContentFactory() {
  return useQuery({
    queryKey: ["influencers", "public-content-factory"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("influencers")
        .select("*")
        .is("deleted_at", null)
        .eq("is_public", true)
        .eq("show_in_content_factory", true)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data as Influencer[];
    },
  });
}

export function useInfluencer(id: string) {
  return useQuery({
    queryKey: ["influencer", id],
    queryFn: async () => {
      const sessionToken = getAdminSessionToken();
      if (sessionToken) {
        const { data, error } = await supabase.functions.invoke("admin-influencers", {
          body: { action: "get", sessionToken, influencerId: id },
        });
        if (error) throw error;
        if ((data as any)?.error) throw new Error((data as any).error);
        return (((data as any)?.influencer ?? null) as Influencer | null);
      }

      const { data, error } = await supabase
        .from("influencers")
        .select("*")
        .eq("id", id)
        .maybeSingle();

      if (error) throw error;
      return data as Influencer | null;
    },
    enabled: !!id,
    staleTime: 0,
    refetchOnMount: "always",
    refetchOnWindowFocus: true,
  });
}

export function useUpdateInfluencerStatus() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, status }: { id: string; status: InfluencerStatusType }) => {
      const sessionToken = getAdminSessionToken();
      
      const { data, error } = await supabase.functions.invoke("admin-update-influencer-status", {
        body: { sessionToken, influencerId: id, status },
      });

      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      
      return data;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["influencers"] });
      queryClient.invalidateQueries({ queryKey: ["influencer", variables.id] });
      toast.success("Status updated successfully");
    },
    onError: (error: Error) => {
      toast.error(error.message || "Failed to update status");
      console.error("[useUpdateInfluencerStatus] Error:", error);
    },
  });
}

export function useUpdateInfluencerLanguage() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, language }: { id: string; language: string | null }) => {
      // Auto-resolve timezone from language
      const timezone = resolveTimezoneFromLanguage(language);
      const postingWindow = resolvePostingWindow('FeedPost');
      
      const { error } = await supabase
        .from("influencers")
        .update({ 
          language,
          timezone,
          posting_window_start: postingWindow.start,
          posting_window_end: postingWindow.end,
        })
        .eq("id", id);

      if (error) throw error;

      // Log timezone resolution
      const { data: influencer } = await supabase
        .from("influencers")
        .select("handle")
        .eq("id", id)
        .single();

      await supabase.from("activity_logs").insert({
        influencer_id: id,
        event_type: "GenderResolved", // Using existing type, closest match
        message: `Timezone auto-resolved to ${timezone}`,
        payload: { 
          influencer_handle: influencer?.handle,
          language: language || 'default',
          timezone 
        },
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["influencers"] });
      queryClient.invalidateQueries({ queryKey: ["influencer"] });
      toast.success("Language and timezone updated");
    },
    onError: (error) => {
      toast.error("Failed to update language");
      console.error(error);
    },
  });
}

export function useUpdateInfluencerVisibility() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ 
      id, 
      showInInstagramCards, 
      showInContentFactory 
    }: { 
      id: string; 
      showInInstagramCards?: boolean; 
      showInContentFactory?: boolean;
    }) => {
      const sessionToken = getAdminSessionToken();
      if (!sessionToken) {
        throw new Error("Sessão não encontrada. Faça login novamente.");
      }

      const { data, error } = await supabase.functions.invoke(
        "admin-update-influencer-visibility",
        {
          body: {
            sessionToken,
            influencerId: id,
            showInInstagramCards,
            showInContentFactory,
          },
        },
      );

      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      return data?.influencer as
        | (Influencer & {
            is_public?: boolean;
            show_in_instagram_cards?: boolean;
            show_in_content_factory?: boolean;
          })
        | undefined;
    },
    onMutate: async ({ id, showInInstagramCards, showInContentFactory }) => {
      // Optimistic update so the Switch UI flips instantly.
      // (Without this, the Switch is controlled by query data and may look "stuck" until refetch.)
      const queryKeys = [
        ["influencers"],
        ["influencers", "public"],
        ["influencers", "public-content-factory"],
      ] as const;

      await Promise.all(queryKeys.map((qk) => queryClient.cancelQueries({ queryKey: qk as any })));

      const previous = queryKeys.map((qk) => ({
        key: qk,
        data: queryClient.getQueryData<Influencer[]>(qk as any),
      }));

      const apply = (list?: Influencer[]) => {
        if (!list) return list;
        return list.map((inf) => {
          if (inf.id !== id) return inf;
          return {
            ...inf,
            ...(showInInstagramCards !== undefined
              ? ({ show_in_instagram_cards: showInInstagramCards } as any)
              : null),
            ...(showInContentFactory !== undefined
              ? ({ show_in_content_factory: showInContentFactory } as any)
              : null),
          } as Influencer;
        });
      };

      queryKeys.forEach((qk) => {
        queryClient.setQueryData<Influencer[]>(qk as any, (old) => apply(old));
      });

      return { previous };
    },
    onError: (error, _vars, ctx) => {
      // Rollback optimistic update
      ctx?.previous?.forEach(({ key, data }: any) => {
        queryClient.setQueryData(key, data);
      });
      toast.error("Falha ao atualizar visibilidade");
      console.error(error);
    },
    onSuccess: () => {
      // Invalidate all influencer-related queries including public ones
      queryClient.invalidateQueries({ queryKey: ["influencers"] });
      queryClient.invalidateQueries({ queryKey: ["influencers", "public"] });
      queryClient.invalidateQueries({ queryKey: ["influencers", "public-content-factory"] });
      queryClient.invalidateQueries({ queryKey: ["influencer"] });
      queryClient.invalidateQueries({ queryKey: ["live-content-wall"] });
      queryClient.invalidateQueries({ queryKey: ["ads-live-content-grid"] });
      toast.success("Visibilidade atualizada");
    },
  });
}

export function useBulkUpdateInfluencerLanguage() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ ids, language }: { ids: string[]; language: string | null }) => {
      // Auto-resolve timezone from language
      const timezone = resolveTimezoneFromLanguage(language);
      const postingWindow = resolvePostingWindow('FeedPost');
      
      const { error } = await supabase
        .from("influencers")
        .update({ 
          language,
          timezone,
          posting_window_start: postingWindow.start,
          posting_window_end: postingWindow.end,
        })
        .in("id", ids);

      if (error) throw error;

      // Log the activity
      await supabase.from("activity_logs").insert({
        event_type: "SettingsChanged" as any,
        message: `Bulk influencer language and timezone updated`,
        payload: { count: ids.length, new_language_value: language, timezone },
      });
    },
    onSuccess: (_, { ids }) => {
      queryClient.invalidateQueries({ queryKey: ["influencers"] });
      toast.success(`Language and timezone updated for ${ids.length} influencer(s)`);
    },
    onError: (error) => {
      toast.error("Failed to update languages");
      console.error(error);
    },
  });
}

export function useCreateInfluencer() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: CreateInfluencerInput): Promise<Influencer> => {
      console.log("[useCreateInfluencer] Starting creation:", input);
      
      // Normalize handle (remove @, lowercase, trim)
      const normalizedHandle = normalizeHandle(input.handle);
      
      // Validate inputs
      if (!input.name.trim()) {
        throw new Error("Name is required");
      }
      if (!normalizedHandle) {
        throw new Error("Handle is required");
      }
      if (!input.niche) {
        throw new Error("Niche is required");
      }

      // Check for duplicate handle
      const { data: existing } = await supabase
        .from("influencers")
        .select("id")
        .eq("handle", normalizedHandle)
        .maybeSingle();

      if (existing) {
        throw new Error(`Handle "@${normalizedHandle}" already exists`);
      }

      // Resolve timezone and posting window from language
      const language = input.language || "pt-BR";
      const timezone = resolveTimezoneFromLanguage(language);
      const postingWindow = resolvePostingWindow("FeedPost");

      console.log("[useCreateInfluencer] Creating influencer with:", {
        name: input.name.trim(),
        handle: normalizedHandle,
        niche: input.niche,
        language,
        timezone,
      });

      // Create influencer
      const { data: influencer, error: influencerError } = await supabase
        .from("influencers")
        .insert({
          name: input.name.trim(),
          handle: normalizedHandle,
          niche: input.niche,
          language,
          timezone,
          gender: input.gender || null,
          posting_frequency: "Daily",
          status: "Active",
          risk_level: "Low",
          posting_window_start: postingWindow.start,
          posting_window_end: postingWindow.end,
          profile_photo_status: "None",
          identity_pack_status: "None",
        })
        .select()
        .single();

      if (influencerError) {
        console.error("[useCreateInfluencer] Error creating influencer:", influencerError);
        throw influencerError;
      }

      console.log("[useCreateInfluencer] Influencer created:", influencer.id);

      // Create empty persona record
      const { error: personaError } = await supabase
        .from("personas")
        .insert({
          influencer_id: influencer.id,
          language,
        });

      if (personaError) {
        console.error("[useCreateInfluencer] Error creating persona:", personaError);
        // Don't throw - persona can be generated later
      }

      // Create content decision rules
      const { error: rulesError } = await supabase
        .from("content_decision_rules")
        .insert({
          influencer_id: influencer.id,
          is_active: true,
        });

      if (rulesError) {
        console.error("[useCreateInfluencer] Error creating content rules:", rulesError);
      }

      // Create safety rules
      const { error: safetyError } = await supabase
        .from("safety_rules")
        .insert({
          influencer_id: influencer.id,
        });

      if (safetyError) {
        console.error("[useCreateInfluencer] Error creating safety rules:", safetyError);
      }

      // Log the creation
      await supabase.from("activity_logs").insert({
        influencer_id: influencer.id,
        event_type: "Published" as const,
        message: `New influencer created: ${influencer.name}`,
        payload: {
          action: "influencer_created",
          handle: normalizedHandle,
          niche: input.niche,
          language,
          timezone,
        },
      });

      console.log("[useCreateInfluencer] All records created successfully");
      return influencer as Influencer;
    },
    onSuccess: (influencer) => {
      queryClient.invalidateQueries({ queryKey: ["influencers"] });
      toast.success(`Influencer "${influencer.name}" created!`);
    },
    onError: (error: Error) => {
      console.error("[useCreateInfluencer] Mutation error:", error);
      toast.error(error.message || "Failed to create influencer");
    },
  });
}

export function usePauseAllInfluencers() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      const { data: activeInfluencers, error: fetchError } = await supabase
        .from("influencers")
        .select("id")
        .eq("status", "Active");

      if (fetchError) throw fetchError;

      if (!activeInfluencers || activeInfluencers.length === 0) {
        return { updated: 0 };
      }

      const { error } = await supabase
        .from("influencers")
        .update({ status: "Paused" })
        .eq("status", "Active");

      if (error) throw error;

      // Log the activity
      await supabase.from("activity_logs").insert({
        event_type: "Paused" as const,
        message: `All influencers paused (${activeInfluencers.length})`,
        payload: { count: activeInfluencers.length },
      });

      return { updated: activeInfluencers.length };
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["influencers"] });
      toast.success(`${data?.updated || 0} influenciadores pausados`);
    },
    onError: (error) => {
      toast.error("Falha ao pausar influenciadores");
      console.error(error);
    },
  });
}

export function useResumeAllInfluencers() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      const { data: pausedInfluencers, error: fetchError } = await supabase
        .from("influencers")
        .select("id")
        .eq("status", "Paused");

      if (fetchError) throw fetchError;

      if (!pausedInfluencers || pausedInfluencers.length === 0) {
        return { updated: 0 };
      }

      const { error } = await supabase
        .from("influencers")
        .update({ status: "Active" })
        .eq("status", "Paused");

      if (error) throw error;

      // Log the activity
      await supabase.from("activity_logs").insert({
        event_type: "Published" as const,
        message: `All influencers resumed (${pausedInfluencers.length})`,
        payload: { count: pausedInfluencers.length },
      });

      return { updated: pausedInfluencers.length };
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["influencers"] });
      toast.success(`${data?.updated || 0} influenciadores reativados`);
    },
    onError: (error) => {
      toast.error("Falha ao reativar influenciadores");
      console.error(error);
    },
  });
}

// Hook to fetch influencers available for brand client linking (unassigned or optionally all)
export function useInfluencersForBrandClientLinking(includeAll = false) {
  return useQuery({
    queryKey: ["influencers-for-brand-linking", includeAll],
    queryFn: async () => {
      const sessionToken = getAdminSessionToken();
      
      // Admin needs to use edge function to bypass RLS
      if (sessionToken) {
        const { data, error } = await supabase.functions.invoke("admin-influencers", {
          body: { action: "list", sessionToken },
        });
        if (error) throw error;
        if ((data as any)?.error) throw new Error((data as any).error);
        
        let influencers = ((data as any)?.influencers ?? []) as any[];
        
        // Filter: only those without brand_client_id unless includeAll
        if (!includeAll) {
          influencers = influencers.filter(inf => !inf.brand_client_id);
        }
        
        return influencers;
      }

      // Fallback for non-admin (shouldn't happen but safe)
      let query = supabase
        .from("influencers")
        .select("*")
        .is("deleted_at", null)
        .order("name");
      
      if (!includeAll) {
        query = query.is("brand_client_id", null);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data as any[];
    },
    staleTime: 0,
  });
}
