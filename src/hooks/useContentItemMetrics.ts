import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface ContentItemMetrics {
  id: string;
  content_item_id: string;
  platform: string;
  shareboost_profile_id: string | null;
  shareboost_post_ref: string | null;
  published_at: string | null;
  reach: number;
  impressions: number;
  likes: number;
  comments: number;
  shares: number;
  saves: number;
  engagement_rate: number;
  last_synced_at: string;
  source: string;
  metrics_availability: "available" | "processing" | "unavailable";
  content_type: string | null;
  match_method: string | null;
  match_confidence: number | null;
}

export const useContentItemMetrics = (contentItemId: string | null | undefined) => {
  return useQuery({
    queryKey: ["content-item-metrics", contentItemId],
    queryFn: async () => {
      if (!contentItemId) return null;
      const { data, error } = await supabase
        .from("content_item_metrics")
        .select("*")
        .eq("content_item_id", contentItemId)
        .eq("platform", "instagram")
        .maybeSingle();
      if (error) throw error;
      return data as ContentItemMetrics | null;
    },
    enabled: !!contentItemId,
    staleTime: 60_000,
  });
};

/** Batch fetch metrics for multiple content items (avoids N+1) */
export const useContentItemMetricsBatch = (contentItemIds: string[]) => {
  return useQuery({
    queryKey: ["content-item-metrics-batch", contentItemIds.sort().join(",")],
    queryFn: async () => {
      if (!contentItemIds.length) return {};
      const { data, error } = await supabase
        .from("content_item_metrics")
        .select("*")
        .in("content_item_id", contentItemIds)
        .eq("platform", "instagram");
      if (error) throw error;
      const map: Record<string, ContentItemMetrics> = {};
      for (const row of (data || [])) {
        map[(row as ContentItemMetrics).content_item_id] = row as ContentItemMetrics;
      }
      return map;
    },
    enabled: contentItemIds.length > 0,
    staleTime: 60_000,
  });
};

export interface ShareboostConnectionDetails {
  isConnected: boolean;
  reason?: string; // admin tooltip
  traceId?: string;
  lastSyncAt?: string;
  lastStatus?: string;
}

/** Check if an influencer is "connected" to Shareboost with a recent successful sync */
export const useShareboostConnectionStatus = (influencerId: string | null | undefined) => {
  return useQuery({
    queryKey: ["shareboost-connection-status", influencerId],
    queryFn: async (): Promise<boolean> => {
      if (!influencerId) return false;

      // Check active link
      const { data: link } = await supabase
        .from("influencer_shareboost_links")
        .select(`
          influencer_id,
          enabled,
          shareboost_account_id,
          shareboost_accounts(
            last_analytics_status,
            last_analytics_sync_at,
            last_analytics_error,
            last_analytics_trace_id
          )
        `)
        .eq("influencer_id", influencerId)
        .eq("enabled", true)
        .maybeSingle();

      if (!link) return false;

      const acc = link.shareboost_accounts as any;
      if (!acc) return false;

      // Must have a successful sync (or carry-forward is still success)
      if (acc.last_analytics_status !== "success") return false;
      if (!acc.last_analytics_sync_at) return false;

      // Must be within 48h
      const lastSync = new Date(acc.last_analytics_sync_at).getTime();
      const age = Date.now() - lastSync;
      const hours48 = 48 * 60 * 60 * 1000;
      return age < hours48;
    },
    enabled: !!influencerId,
    staleTime: 5 * 60_000,
  });
};

/** Detailed connection status for admin tooltip */
export const useShareboostConnectionDetails = (influencerId: string | null | undefined) => {
  return useQuery({
    queryKey: ["shareboost-connection-details", influencerId],
    queryFn: async (): Promise<ShareboostConnectionDetails> => {
      if (!influencerId) return { isConnected: false, reason: "Nenhum influenciador selecionado" };

      const { data: link } = await supabase
        .from("influencer_shareboost_links")
        .select(`
          influencer_id,
          enabled,
          shareboost_account_id,
          shareboost_accounts(
            last_analytics_status,
            last_analytics_sync_at,
            last_analytics_error,
            last_analytics_trace_id
          )
        `)
        .eq("influencer_id", influencerId)
        .eq("enabled", true)
        .maybeSingle();

      if (!link) return { isConnected: false, reason: "Sem link de conta Shareboost ativo" };

      const acc = link.shareboost_accounts as any;
      if (!acc) return { isConnected: false, reason: "Sem conta Shareboost vinculada" };

      if (!acc.last_analytics_sync_at) {
        return { isConnected: false, reason: "Nenhum sync realizado ainda" };
      }

      if (acc.last_analytics_status !== "success") {
        return {
          isConnected: false,
          reason: `Último sync falhou: ${acc.last_analytics_error || acc.last_analytics_status}`,
          traceId: acc.last_analytics_trace_id,
          lastStatus: acc.last_analytics_status,
          lastSyncAt: acc.last_analytics_sync_at,
        };
      }

      const lastSync = new Date(acc.last_analytics_sync_at).getTime();
      const ageHours = Math.round((Date.now() - lastSync) / 3600000);
      const hours48 = 48 * 60 * 60 * 1000;

      if (Date.now() - lastSync >= hours48) {
        return {
          isConnected: false,
          reason: `Último sync há ${ageHours}h (expirado, máx 48h)`,
          lastSyncAt: acc.last_analytics_sync_at,
          lastStatus: acc.last_analytics_status,
        };
      }

      return {
        isConnected: true,
        lastSyncAt: acc.last_analytics_sync_at,
        traceId: acc.last_analytics_trace_id,
        lastStatus: "success",
      };
    },
    enabled: !!influencerId,
    staleTime: 5 * 60_000,
  });
};
