import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export interface InfluencerPricing {
  id: string;
  influencer_id: string;
  followers_count: number;
  avg_reach_percentage: number;
  engagement_rate: number;
  credibility_score: number;
  price_feed_post: number;
  price_story: number;
  price_feed_stories_pack: number;
  price_video_short: number;
  price_video_medium: number;
  price_video_long: number;
  is_custom_pricing: boolean;
  custom_price_feed_post: number | null;
  custom_price_story: number | null;
  custom_price_feed_stories_pack: number | null;
  custom_price_video_short: number | null;
  custom_price_video_medium: number | null;
  custom_price_video_long: number | null;
  created_at: string;
  updated_at: string;
}

export interface PricingWithEffective extends InfluencerPricing {
  // Effective prices (custom if set, otherwise suggested)
  effective_feed_post: number;
  effective_story: number;
  effective_feed_stories_pack: number;
  effective_video_short: number;
  effective_video_medium: number;
  effective_video_long: number;
}

// Helper to calculate effective prices
function calculateEffectivePricing(pricing: InfluencerPricing): PricingWithEffective {
  return {
    ...pricing,
    effective_feed_post: pricing.is_custom_pricing && pricing.custom_price_feed_post !== null 
      ? pricing.custom_price_feed_post 
      : pricing.price_feed_post,
    effective_story: pricing.is_custom_pricing && pricing.custom_price_story !== null 
      ? pricing.custom_price_story 
      : pricing.price_story,
    effective_feed_stories_pack: pricing.is_custom_pricing && pricing.custom_price_feed_stories_pack !== null 
      ? pricing.custom_price_feed_stories_pack 
      : pricing.price_feed_stories_pack,
    effective_video_short: pricing.is_custom_pricing && pricing.custom_price_video_short !== null 
      ? pricing.custom_price_video_short 
      : pricing.price_video_short,
    effective_video_medium: pricing.is_custom_pricing && pricing.custom_price_video_medium !== null 
      ? pricing.custom_price_video_medium 
      : pricing.price_video_medium,
    effective_video_long: pricing.is_custom_pricing && pricing.custom_price_video_long !== null 
      ? pricing.custom_price_video_long 
      : pricing.price_video_long,
  };
}

// Fetch pricing for a specific influencer
export function useInfluencerPricing(influencerId: string) {
  return useQuery({
    queryKey: ["influencer-pricing", influencerId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("influencer_pricing")
        .select("*")
        .eq("influencer_id", influencerId)
        .maybeSingle();

      if (error) throw error;
      if (!data) return null;
      
      return calculateEffectivePricing(data as InfluencerPricing);
    },
    enabled: !!influencerId,
  });
}

// Fetch all influencer pricings
export function useAllInfluencerPricings() {
  return useQuery({
    queryKey: ["influencer-pricing", "all"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("influencer_pricing")
        .select("*");

      if (error) throw error;
      return (data as InfluencerPricing[]).map(calculateEffectivePricing);
    },
  });
}

// Update custom pricing
export function useUpdateCustomPricing() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      influencerId,
      customPrices,
      isCustom,
    }: {
      influencerId: string;
      customPrices: {
        feed_post?: number;
        story?: number;
        feed_stories_pack?: number;
        video_short?: number;
        video_medium?: number;
        video_long?: number;
      };
      isCustom: boolean;
    }) => {
      const { error } = await supabase
        .from("influencer_pricing")
        .update({
          is_custom_pricing: isCustom,
          custom_price_feed_post: customPrices.feed_post ?? null,
          custom_price_story: customPrices.story ?? null,
          custom_price_feed_stories_pack: customPrices.feed_stories_pack ?? null,
          custom_price_video_short: customPrices.video_short ?? null,
          custom_price_video_medium: customPrices.video_medium ?? null,
          custom_price_video_long: customPrices.video_long ?? null,
        })
        .eq("influencer_id", influencerId);

      if (error) throw error;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["influencer-pricing", variables.influencerId] });
      queryClient.invalidateQueries({ queryKey: ["influencer-pricing", "all"] });
      toast.success("Preços atualizados com sucesso!");
    },
    onError: (error) => {
      console.error("Error updating pricing:", error);
      toast.error("Erro ao atualizar preços");
    },
  });
}

// Update metrics (for user-owned influencers)
export function useUpdatePricingMetrics() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      influencerId,
      metrics,
    }: {
      influencerId: string;
      metrics: {
        followers_count?: number;
        avg_reach_percentage?: number;
        engagement_rate?: number;
        credibility_score?: number;
      };
    }) => {
      const { error } = await supabase
        .from("influencer_pricing")
        .update(metrics)
        .eq("influencer_id", influencerId);

      if (error) throw error;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["influencer-pricing", variables.influencerId] });
      toast.success("Métricas atualizadas!");
    },
    onError: (error) => {
      console.error("Error updating metrics:", error);
      toast.error("Erro ao atualizar métricas");
    },
  });
}

// Initialize pricing for an influencer (if missing)
export function useInitializePricing() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      influencerId,
      niche,
      followersCount = 0,
    }: {
      influencerId: string;
      niche: string;
      followersCount?: number;
    }) => {
      // First check if pricing exists
      const { data: existing } = await supabase
        .from("influencer_pricing")
        .select("id")
        .eq("influencer_id", influencerId)
        .maybeSingle();

      if (existing) return existing;

      // Calculate base prices using tier multipliers
      const tierMultiplier = 
        followersCount < 1000 ? 0.5 :
        followersCount < 10000 ? 1.0 :
        followersCount < 50000 ? 1.5 :
        followersCount < 100000 ? 2.0 :
        followersCount < 300000 ? 2.5 :
        followersCount < 1000000 ? 3.5 : 5.0;

      const nicheMultipliers: Record<string, number> = {
        'Fashion': 1.4,
        'Beauty': 1.5,
        'Fitness': 1.3,
        'Food': 1.2,
        'Travel': 1.25,
        'Tech': 1.1,
        'Lifestyle': 1.15,
        'Humor': 1.6,
        'Gaming': 1.25,
        'Pets': 1.35,
        'Finance': 1.0,
        'Business': 1.05,
      };

      const nicheMultiplier = nicheMultipliers[niche] || 1.0;
      const baseCpm = 5.0;
      const reachPct = 15;
      const engagement = 3.5;
      const credibility = 70;
      const credibilityFactor = 0.7 + (credibility / 100) * 0.6;
      const engagementFactor = engagement >= 5 ? 1.5 : engagement >= 3 ? 1.2 : 1.0;
      
      const estimatedReach = followersCount * (reachPct / 100);
      const baseFeedPrice = Math.max(30, Math.round((estimatedReach / 1000) * baseCpm * tierMultiplier * nicheMultiplier * engagementFactor * credibilityFactor * 100) / 100);

      const { data, error } = await supabase
        .from("influencer_pricing")
        .insert({
          influencer_id: influencerId,
          followers_count: followersCount,
          avg_reach_percentage: reachPct,
          engagement_rate: engagement,
          credibility_score: credibility,
          price_feed_post: baseFeedPrice,
          price_story: Math.max(15, baseFeedPrice * 0.4),
          price_feed_stories_pack: Math.max(40, baseFeedPrice * 1.4 * 0.85),
          price_video_short: Math.max(100, baseFeedPrice * 3),
          price_video_medium: Math.max(180, baseFeedPrice * 5),
          price_video_long: Math.max(300, baseFeedPrice * 8),
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["influencer-pricing", variables.influencerId] });
    },
  });
}

// Format price for display
export function formatPrice(value: number): string {
  return `R$ ${value.toFixed(2).replace('.', ',')}`;
}

// Get tier label from followers count
export function getTierFromFollowers(followers: number): { tier: string; label: string } {
  if (followers < 1000) return { tier: 'nano', label: 'Nano (<1K)' };
  if (followers < 10000) return { tier: 'micro', label: 'Micro (1K-10K)' };
  if (followers < 50000) return { tier: 'small', label: 'Pequeno (10K-50K)' };
  if (followers < 100000) return { tier: 'mid', label: 'Médio (50K-100K)' };
  if (followers < 300000) return { tier: 'macro', label: 'Macro (100K-300K)' };
  if (followers < 1000000) return { tier: 'mega', label: 'Mega (300K-1M)' };
  return { tier: 'top', label: 'Top (>1M)' };
}
