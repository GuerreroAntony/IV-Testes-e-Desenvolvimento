import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { InstagramApiCapability } from "@/types/interactionIntents";

export function useInstagramCapabilities(category?: string) {
  return useQuery({
    queryKey: ["instagram-capabilities", category],
    queryFn: async () => {
      let query = supabase
        .from("instagram_api_capabilities")
        .select("*")
        .order("capability_category");

      if (category) {
        query = query.eq("capability_category", category);
      }

      const { data, error } = await query;

      if (error) throw error;
      return data as InstagramApiCapability[];
    },
  });
}

export function useEnabledCapabilities() {
  return useQuery({
    queryKey: ["instagram-capabilities-enabled"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("instagram_api_capabilities")
        .select("*")
        .eq("is_enabled", true);

      if (error) throw error;
      return data as InstagramApiCapability[];
    },
  });
}

// Verifica se uma capability específica está habilitada
export function useCapabilityEnabled(capabilityKey: string) {
  return useQuery({
    queryKey: ["instagram-capability", capabilityKey],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("instagram_api_capabilities")
        .select("is_enabled, requires_approval")
        .eq("capability_key", capabilityKey)
        .single();

      if (error) throw error;
      return {
        isEnabled: data.is_enabled,
        requiresApproval: data.requires_approval,
      };
    },
    enabled: !!capabilityKey,
  });
}
