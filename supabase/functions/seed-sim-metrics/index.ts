import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// Tier configurations for realistic metrics
const TIER_CONFIG = {
  micro: { minFollowers: 1300, maxFollowers: 24000, weight: 0.4 },
  medium: { minFollowers: 25000, maxFollowers: 250000, weight: 0.35 },
  macro: { minFollowers: 250000, maxFollowers: 1200000, weight: 0.2 },
  mega: { minFollowers: 1200000, maxFollowers: 3800000, weight: 0.05 },
};

// Generate a non-round number with jitter
function generateWithJitter(min: number, max: number, seed: number): number {
  const range = max - min;
  const baseValue = min + (range * ((Math.sin(seed * 12.9898) * 43758.5453) % 1 + 1) / 2);
  const jitter = (Math.cos(seed * 7.123) * 0.05 + 0.025) * baseValue; // ±2.5-7.5% jitter
  return Math.floor(baseValue + jitter);
}

// Determine tier based on weighted random
function assignTier(influencerIndex: number): string {
  const random = Math.abs(Math.sin(influencerIndex * 123.456)) % 1;
  if (random < TIER_CONFIG.mega.weight) return 'mega';
  if (random < TIER_CONFIG.mega.weight + TIER_CONFIG.macro.weight) return 'macro';
  if (random < TIER_CONFIG.mega.weight + TIER_CONFIG.macro.weight + TIER_CONFIG.medium.weight) return 'medium';
  return 'micro';
}

// Generate complete metrics for an influencer
function generateMetrics(influencerId: string, index: number) {
  const seed = index * 1000 + Date.now() % 1000;
  const tier = assignTier(index);
  const config = TIER_CONFIG[tier as keyof typeof TIER_CONFIG];
  
  const followers_count = generateWithJitter(config.minFollowers, config.maxFollowers, seed);
  const following_count = generateWithJitter(200, 1800, seed + 1);
  const posts_count = generateWithJitter(30, 900, seed + 2);
  
  // Engagement varies by tier (smaller accounts have higher engagement)
  const baseEngagement = tier === 'micro' ? 0.045 : tier === 'medium' ? 0.032 : tier === 'macro' ? 0.018 : 0.012;
  const engagementVariance = baseEngagement * (0.8 + Math.abs(Math.sin(seed * 3.14)) * 0.4);
  
  // Calculate 7-day metrics
  const impressions_7d = Math.floor(followers_count * (2.5 + Math.random() * 1.5));
  const reach_7d = Math.floor(impressions_7d * (0.4 + Math.random() * 0.25));
  const profile_visits_7d = generateWithJitter(Math.floor(reach_7d * 0.02), Math.floor(reach_7d * 0.08), seed + 3);
  
  // Engagement metrics
  const likes_7d = Math.floor(impressions_7d * engagementVariance * 0.7);
  const comments_7d = Math.floor(likes_7d * (0.02 + Math.random() * 0.04));
  const shares_7d = Math.floor(likes_7d * (0.005 + Math.random() * 0.015));
  const saves_7d = Math.floor(likes_7d * (0.03 + Math.random() * 0.05));
  
  // Calculate engagement rate
  const totalEngagement = likes_7d + comments_7d + shares_7d + saves_7d;
  const engagement_rate = impressions_7d > 0 
    ? Math.round((totalEngagement / impressions_7d) * 10000) / 100 
    : 0;
  
  return {
    influencer_id: influencerId,
    followers_count,
    following_count,
    posts_count,
    reach_7d,
    impressions_7d,
    profile_visits_7d,
    saves_7d,
    shares_7d,
    comments_7d,
    likes_7d,
    engagement_rate,
    tier,
    updated_at: new Date().toISOString(),
  };
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    console.log("[seed-sim-metrics] Starting seed...");

    // Get all active influencers
    const { data: influencers, error: infError } = await supabase
      .from("influencers")
      .select("id, name, handle")
      .eq("status", "Active")
      .is("deleted_at", null);

    if (infError) throw infError;

    if (!influencers || influencers.length === 0) {
      return new Response(
        JSON.stringify({ success: true, message: "No active influencers found", seeded: 0 }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Get existing metrics
    const { data: existingMetrics } = await supabase
      .from("influencer_metrics_sim")
      .select("influencer_id");

    const existingIds = new Set(existingMetrics?.map(m => m.influencer_id) || []);

    // Filter influencers that need seeding
    const needsSeeding = influencers.filter(inf => !existingIds.has(inf.id));

    if (needsSeeding.length === 0) {
      return new Response(
        JSON.stringify({ success: true, message: "All influencers already have metrics", seeded: 0 }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Generate metrics for each
    const metricsToInsert = needsSeeding.map((inf, index) => generateMetrics(inf.id, index));

    // Insert in batches
    const batchSize = 50;
    let totalInserted = 0;

    for (let i = 0; i < metricsToInsert.length; i += batchSize) {
      const batch = metricsToInsert.slice(i, i + batchSize);
      const { error: insertError } = await supabase
        .from("influencer_metrics_sim")
        .insert(batch);

      if (insertError) {
        console.error("[seed-sim-metrics] Batch insert error:", insertError);
        throw insertError;
      }
      totalInserted += batch.length;
    }

    console.log(`[seed-sim-metrics] Successfully seeded ${totalInserted} influencers`);

    return new Response(
      JSON.stringify({
        success: true,
        message: `Seeded metrics for ${totalInserted} influencers`,
        seeded: totalInserted,
        total_influencers: influencers.length,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    console.error("[seed-sim-metrics] Error:", errorMessage);
    return new Response(
      JSON.stringify({ success: false, error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
