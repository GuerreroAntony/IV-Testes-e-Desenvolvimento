import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { getAdminSessionToken } from "@/lib/adminSession";

export interface ShareboostReadiness {
  ready: boolean;
  reason?: string;
}

/**
 * Batch-check readiness for multiple influencers at once.
 */
export function useShareboostReadinessBatch(influencerIds: string[]) {
  return useQuery({
    queryKey: ["shareboost-readiness-batch", influencerIds.sort().join(",")],
    queryFn: async (): Promise<Record<string, ShareboostReadiness>> => {
      if (influencerIds.length === 0) return {};

      const { data: links, error } = await supabase
        .from("influencer_shareboost_links")
        .select(
          "id, influencer_id, enabled, shareboost_accounts(id, account_id, integration_id, shareboost_integrations(id, location_id, access_token, is_active))"
        )
        .in("influencer_id", influencerIds)
        .eq("enabled", true);

      if (error) {
        console.error("[useShareboostReadinessBatch] Error:", error);
        return {};
      }

      const result: Record<string, ShareboostReadiness> = {};

      for (const id of influencerIds) {
        const infLinks = (links || []).filter((l: any) => l.influencer_id === id);
        if (infLinks.length === 0) {
          result[id] = { ready: false, reason: "Sem conta Shareboost vinculada" };
          continue;
        }
        const link = infLinks[0] as any;
        const integration = link.shareboost_accounts?.shareboost_integrations;
        if (!integration || !integration.is_active) {
          result[id] = { ready: false, reason: "Integração Shareboost desativada" };
          continue;
        }
        if (!integration.location_id || !integration.access_token) {
          result[id] = { ready: false, reason: "Falta Location ID ou Token" };
          continue;
        }
        result[id] = { ready: true };
      }

      return result;
    },
    enabled: influencerIds.length > 0,
    staleTime: 30_000,
  });
}

/**
 * Toggle auto_publish_enabled via admin edge function (bypasses RLS).
 * Includes optimistic update with rollback.
 */
export function useToggleAutoPublish() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      influencerId,
      enabled,
    }: {
      influencerId: string;
      enabled: boolean;
    }) => {
      const sessionToken = getAdminSessionToken();

      const { data, error } = await supabase.functions.invoke("admin-toggle-auto-publish", {
        body: { sessionToken, influencerId, enabled },
      });

      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      return { influencerId, enabled };
    },
    onMutate: async ({ influencerId, enabled }) => {
      await queryClient.cancelQueries({ queryKey: ["influencers"] });

      const previousInfluencers = queryClient.getQueryData<any[]>(["influencers"]);

      queryClient.setQueryData<any[]>(["influencers"], (old) => {
        if (!old) return old;
        return old.map((inf) =>
          inf.id === influencerId
            ? { ...inf, auto_publish_enabled: enabled }
            : inf
        );
      });

      return { previousInfluencers };
    },
    onError: (error, _vars, ctx) => {
      if (ctx?.previousInfluencers) {
        queryClient.setQueryData(["influencers"], ctx.previousInfluencers);
      }
      console.error("[useToggleAutoPublish] Error:", error);
      toast.error((error as Error).message || "Erro ao atualizar Auto Publish");
    },
    onSuccess: (data) => {
      toast.success(
        `Auto Publish ${data.enabled ? "ativado" : "desativado"}`
      );
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["influencers"] });
    },
  });
}

/**
 * Toggle auto_approve_enabled via admin edge function (bypasses RLS).
 * Includes optimistic update with rollback.
 */
export function useToggleAutoApprove() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      influencerId,
      enabled,
    }: {
      influencerId: string;
      enabled: boolean;
    }) => {
      const sessionToken = getAdminSessionToken();

      const { data, error } = await supabase.functions.invoke("admin-toggle-auto-approve", {
        body: { sessionToken, influencerId, enabled },
      });

      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      return { influencerId, enabled };
    },
    onMutate: async ({ influencerId, enabled }) => {
      await queryClient.cancelQueries({ queryKey: ["influencers"] });

      const previousInfluencers = queryClient.getQueryData<any[]>(["influencers"]);

      queryClient.setQueryData<any[]>(["influencers"], (old) => {
        if (!old) return old;
        return old.map((inf) =>
          inf.id === influencerId
            ? { ...inf, auto_approve_enabled: enabled }
            : inf
        );
      });

      return { previousInfluencers };
    },
    onError: (error, _vars, ctx) => {
      if (ctx?.previousInfluencers) {
        queryClient.setQueryData(["influencers"], ctx.previousInfluencers);
      }
      console.error("[useToggleAutoApprove] Error:", error);
      toast.error((error as Error).message || "Erro ao atualizar Auto Approve");
    },
    onSuccess: (data) => {
      toast.success(
        `Auto Approve ${data.enabled ? "ativado" : "desativado"}`
      );
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["influencers"] });
    },
  });
}
