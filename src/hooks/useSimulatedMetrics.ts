import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useSettings } from "./useSettings";

export interface SimulatedMetrics {
  id: string;
  influencer_id: string;
  follower_count_simulated: number;
  avg_reach_simulated: number;
  avg_views_simulated: number;
  engagement_rate_simulated: number;
  tier: 'micro' | 'medium' | 'super';
  is_simulated: boolean;
  variation_seed: number;
  created_at: string;
  updated_at: string;
}

// Niche-based multipliers for realistic metrics
const NICHE_MULTIPLIERS: Record<string, number> = {
  'Food': 1.2,
  'Fitness': 1.4,
  'Fashion': 1.5,
  'Beauty': 1.6,
  'Travel': 1.3,
  'Tech': 1.1,
  'Lifestyle': 1.25,
  'Parenthood': 1.15,
  'Education': 1.0,
  'Business': 0.95,
  'Finance': 0.9,
  'Gaming': 1.35,
  'Humor': 1.7,
  'Wellness': 1.2,
  'Pets': 1.45,
};

// Generate non-round numbers with natural variation
const generateNaturalNumber = (base: number, seed: number, variance: number = 0.15): number => {
  const seedFactor = Math.sin(seed * 12.9898) * 43758.5453;
  const variation = (seedFactor - Math.floor(seedFactor)) * 2 - 1; // -1 to 1
  const adjusted = base * (1 + variation * variance);
  // Add small random-looking digits
  const noise = Math.floor((seedFactor * 100) % 100);
  return Math.floor(adjusted) + noise;
};

// Generate engagement rate (1.5% - 8.5% typically)
const generateEngagementRate = (tier: string, niche: string, seed: number): number => {
  const baseRates: Record<string, number> = {
    'micro': 5.2,
    'medium': 3.8,
    'super': 2.1,
  };
  const nicheMultiplier = NICHE_MULTIPLIERS[niche] || 1.0;
  const base = baseRates[tier] || 3.5;
  const variation = (Math.sin(seed * 7.123) * 0.5);
  return Math.round((base * nicheMultiplier * (1 + variation)) * 100) / 100;
};

// Generate follower count based on tier
const generateFollowerCount = (tier: string, seed: number): number => {
  const ranges: Record<string, [number, number]> = {
    'micro': [1500, 4800],
    'medium': [52000, 285000],
    'super': [1050000, 3200000],
  };
  const [min, max] = ranges[tier] || ranges['micro'];
  return generateNaturalNumber((min + max) / 2, seed, 0.4);
};

// Generate reach based on followers and engagement
const generateReach = (followers: number, engagementRate: number, seed: number): number => {
  const reachRate = 0.15 + (engagementRate / 100) * 0.5;
  return generateNaturalNumber(followers * reachRate, seed + 1, 0.2);
};

// Generate views based on reach
const generateViews = (reach: number, seed: number): number => {
  const viewRate = 0.6 + Math.sin(seed * 3.14) * 0.2;
  return generateNaturalNumber(reach * viewRate, seed + 2, 0.25);
};

// Add time-based variation to metrics
export const applyTimeVariation = (value: number, seed: number): number => {
  const now = new Date();
  const hourFactor = Math.sin(now.getHours() * 0.26) * 0.05;
  const dayFactor = Math.sin(now.getDay() * 0.89) * 0.03;
  const variation = 1 + hourFactor + dayFactor;
  return Math.floor(value * variation);
};

// Generate complete metrics for an influencer
export const generateMetricsForInfluencer = (
  influencerId: string,
  niche: string,
  tier: 'micro' | 'medium' | 'super',
  seed?: number
): Omit<SimulatedMetrics, 'id' | 'created_at' | 'updated_at'> => {
  const variationSeed = seed || Math.floor(Math.random() * 10000);
  const engagementRate = generateEngagementRate(tier, niche, variationSeed);
  const followers = generateFollowerCount(tier, variationSeed);
  const reach = generateReach(followers, engagementRate, variationSeed);
  const views = generateViews(reach, variationSeed);

  return {
    influencer_id: influencerId,
    follower_count_simulated: followers,
    avg_reach_simulated: reach,
    avg_views_simulated: views,
    engagement_rate_simulated: engagementRate,
    tier,
    is_simulated: true,
    variation_seed: variationSeed,
  };
};

// Hook to check if B2C sandbox mode is enabled
export const useB2CSandboxMode = () => {
  const { data: settings } = useSettings();
  return settings?.b2c_sandbox_mode ?? false;
};

// Hook to fetch simulated metrics for all influencers
export const useAllSimulatedMetrics = () => {
  const isB2CMode = useB2CSandboxMode();

  return useQuery({
    queryKey: ["simulated-metrics", "all"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("influencer_simulated_metrics")
        .select("*");

      if (error) throw error;
      return data as SimulatedMetrics[];
    },
    enabled: isB2CMode,
  });
};

// Hook to fetch simulated metrics for a specific influencer
export const useInfluencerSimulatedMetrics = (influencerId: string) => {
  const isB2CMode = useB2CSandboxMode();

  return useQuery({
    queryKey: ["simulated-metrics", influencerId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("influencer_simulated_metrics")
        .select("*")
        .eq("influencer_id", influencerId)
        .maybeSingle();

      if (error) throw error;
      return data as SimulatedMetrics | null;
    },
    enabled: isB2CMode && !!influencerId,
  });
};

// Hook to initialize/generate simulated metrics for all influencers
export const useInitializeSimulatedMetrics = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (influencers: { id: string; niche: string }[]) => {
      // Assign tiers: ensure at least 1 micro, 1 medium, 1 super
      const tiers: ('micro' | 'medium' | 'super')[] = ['micro', 'medium', 'super'];
      const metricsToInsert = influencers.map((inf, index) => {
        let tier: 'micro' | 'medium' | 'super';
        if (index < 3) {
          tier = tiers[index];
        } else {
          // Random distribution weighted towards micro
          const rand = Math.random();
          tier = rand < 0.5 ? 'micro' : rand < 0.85 ? 'medium' : 'super';
        }
        return generateMetricsForInfluencer(inf.id, inf.niche, tier);
      });

      const { data, error } = await supabase
        .from("influencer_simulated_metrics")
        .upsert(metricsToInsert, { onConflict: 'influencer_id' })
        .select();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["simulated-metrics"] });
    },
  });
};

// Hook to get metrics with time variation applied
export const useDisplayMetrics = (influencerId: string) => {
  const isB2CMode = useB2CSandboxMode();
  const { data: metrics } = useInfluencerSimulatedMetrics(influencerId);

  if (!isB2CMode || !metrics) {
    return null;
  }

  return {
    followers: applyTimeVariation(metrics.follower_count_simulated, metrics.variation_seed),
    reach: applyTimeVariation(metrics.avg_reach_simulated, metrics.variation_seed + 10),
    views: applyTimeVariation(metrics.avg_views_simulated, metrics.variation_seed + 20),
    engagementRate: metrics.engagement_rate_simulated,
    tier: metrics.tier,
    isSimulated: true,
  };
};

// Format number for display (e.g., 1.2M, 52.3K)
export const formatMetricNumber = (num: number): string => {
  if (num >= 1000000) {
    return (num / 1000000).toFixed(1).replace(/\.0$/, '') + 'M';
  }
  if (num >= 1000) {
    return (num / 1000).toFixed(1).replace(/\.0$/, '') + 'K';
  }
  return num.toLocaleString();
};
