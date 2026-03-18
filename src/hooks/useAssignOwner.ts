import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { getAdminSessionToken } from "@/lib/adminSession";
import { toast } from "sonner";

interface UserOption {
  id: string;
  email: string | null;
  full_name: string | null;
}

export function useUserOptions() {
  return useQuery({
    queryKey: ["user-options-for-assignment"],
    queryFn: async () => {
      const sessionToken = getAdminSessionToken();
      const { data, error } = await supabase.functions.invoke("admin-users", {
        body: { action: "options", sessionToken },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      return (data?.users || []) as UserOption[];
    },
  });
}

export function useAssignInfluencerOwner() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ influencerId, userId }: { influencerId: string; userId: string | null }) => {
      const sessionToken = getAdminSessionToken();
      const { data, error } = await supabase.functions.invoke("admin-assign-owner", {
        body: { sessionToken, entityType: "influencer", entityId: influencerId, userId },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["influencers"] });
      queryClient.invalidateQueries({ queryKey: ["admin-users-list"] });
      toast.success("Owner atualizado com sucesso");
    },
    onError: (error) => {
      console.error("Error assigning owner:", error);
      toast.error("Erro ao atualizar owner");
    },
  });
}

export function useAssignCampaignOwner() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ campaignId, userId }: { campaignId: string; userId: string | null }) => {
      const sessionToken = getAdminSessionToken();
      const { data, error } = await supabase.functions.invoke("admin-assign-owner", {
        body: { sessionToken, entityType: "campaign", entityId: campaignId, userId },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["campaigns"] });
      queryClient.invalidateQueries({ queryKey: ["admin-users-list"] });
      toast.success("Owner atualizado com sucesso");
    },
    onError: (error) => {
      console.error("Error assigning owner:", error);
      toast.error("Erro ao atualizar owner");
    },
  });
}

// Assign an influencer to a brand client (B2B ownership)
export function useAssignInfluencerToBrandClient() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ 
      influencerId, 
      brandClientId 
    }: { 
      influencerId: string; 
      brandClientId: string | null;
    }) => {
      const sessionToken = getAdminSessionToken();
      const { data, error } = await supabase.functions.invoke("admin-assign-owner", {
        body: { 
          sessionToken, 
          entityType: "influencer_brand_client", 
          entityId: influencerId, 
          brandClientId 
        },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["influencers"] });
      queryClient.invalidateQueries({ queryKey: ["brand-clients"] });
      queryClient.invalidateQueries({ queryKey: ["brand-client"] });
      queryClient.invalidateQueries({ queryKey: ["brand-client-influencer"] });
      toast.success("Influenciador vinculado com sucesso");
    },
    onError: (error) => {
      console.error("Error assigning influencer to brand client:", error);
      toast.error("Erro ao vincular influenciador");
    },
  });
}

// Fetch brand client options for assignment dropdowns
export function useBrandClientOptions() {
  return useQuery({
    queryKey: ["brand-client-options-for-assignment"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("brand_clients")
        .select("id, name")
        .order("name");
      if (error) throw error;
      return data || [];
    },
  });
}
