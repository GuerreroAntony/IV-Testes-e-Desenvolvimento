import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface InfluencerContentBalance {
  static_post: number;
  story: number;
  video: number;
  internal_asset: number;
}

export interface UseInfluencerContentBalancesResult {
  data: InfluencerContentBalance | null;
  isLoading: boolean;
  isFallback: boolean;
  error: Error | null;
}

/**
 * Hook to get content balances for a specific influencer
 * Falls back to brand_credits_ledger if no influencer-specific credits exist
 */
export function useInfluencerContentBalances(
  influencerId: string | null | undefined,
  brandClientId?: string | null
): UseInfluencerContentBalancesResult {
  const query = useQuery({
    queryKey: ["influencer-content-balances", influencerId, brandClientId],
    queryFn: async () => {
      if (!influencerId) {
        return { balance: null, isFallback: false };
      }

      const cycleKey = new Date().toISOString().substring(0, 7);

      // Get influencer-specific credits (posts, stories, videos)
      const { data: influencerCredits, error: infError } = await supabase
        .from("influencer_credits_ledger")
        .select("credit_type, delta")
        .eq("influencer_id", influencerId)
        .eq("cycle_key", cycleKey);

      // Start with zero balances
      const balance: InfluencerContentBalance = {
        static_post: 0,
        story: 0,
        video: 0,
        internal_asset: 0 // This will come from brand_credits_ledger
      };

      // Sum influencer credits (only posts, stories, videos)
      if (!infError && influencerCredits) {
        influencerCredits.forEach((c) => {
          const type = c.credit_type as keyof InfluencerContentBalance;
          // Only include per-influencer credit types
          if (type === 'static_post' || type === 'story' || type === 'video') {
            balance[type] += c.delta;
          }
        });
      }

      // Internal campaign assets come from the CLIENT (brand_credits_ledger), not influencer
      // This is a CLIENT-LEVEL credit, shared among all influencers of the brand
      if (brandClientId) {
        const { data: brandCredits } = await supabase
          .from("brand_credits_ledger")
          .select("delta")
          .eq("brand_client_id", brandClientId)
          .eq("cycle_key", cycleKey)
          .eq("credit_type", "internal_asset");

        if (brandCredits) {
          balance.internal_asset = brandCredits.reduce((sum, c) => sum + (c.delta || 0), 0);
        }
      }

      // Determine if this is a fallback scenario (no influencer subscription found)
      const hasInfluencerCredits = influencerCredits && influencerCredits.length > 0;

      return { 
        balance, 
        isFallback: !hasInfluencerCredits && brandClientId !== null 
      };
    },
    enabled: !!influencerId,
    refetchOnMount: true,
    staleTime: 30000, // 30 seconds
  });

  return {
    data: query.data?.balance ?? null,
    isLoading: query.isLoading,
    isFallback: query.data?.isFallback ?? false,
    error: query.error as Error | null,
  };
}

/**
 * Hook to get subscription details for a specific influencer
 * Falls back to brand_subscription if no influencer-specific subscription exists
 */
export function useInfluencerSubscriptionWithFallback(
  influencerId: string | null | undefined,
  brandClientId?: string | null
) {
  return useQuery({
    queryKey: ["influencer-subscription-fallback", influencerId, brandClientId],
    queryFn: async () => {
      if (!influencerId) return null;

      // Try influencer-specific subscription first
      const { data: infSub, error: infError } = await supabase
        .from("influencer_subscriptions")
        .select(`
          *,
          brand_plans (
            id, code, name, monthly_price_brl,
            included_static_posts, included_videos, monthly_stories,
            included_internal_campaign_assets,
            weekly_posts, weekly_stories, weekly_videos
          )
        `)
        .eq("influencer_id", influencerId)
        .maybeSingle();

      if (!infError && infSub) {
        return {
          ...infSub,
          isFallback: false,
          source: 'influencer'
        };
      }

      // Fallback to brand subscription
      if (brandClientId) {
        const { data: brandSub } = await supabase
          .from("brand_subscriptions")
          .select(`
            id, plan_id, cycle_start, cycle_end, status,
            agreed_monthly_price, revenue_share_percent, is_legacy,
            brand_plans (
              id, code, name, monthly_price_brl,
              included_static_posts, included_videos, monthly_stories,
              included_internal_campaign_assets,
              weekly_posts, weekly_stories, weekly_videos
            )
          `)
          .eq("brand_client_id", brandClientId)
          .maybeSingle();

        if (brandSub) {
          console.log("[useInfluencerSubscriptionWithFallback] Using fallback brand subscription for influencer:", influencerId);
          return {
            ...brandSub,
            influencer_id: influencerId,
            isFallback: true,
            source: 'brand'
          };
        }
      }

      return null;
    },
    enabled: !!influencerId,
    staleTime: 60000, // 1 minute
  });
}