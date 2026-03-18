import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// Apply realistic deltas to metrics
function applyDelta(current: number, minDelta: number, maxDelta: number, canBeNegative: boolean = false): number {
  const delta = minDelta + Math.random() * (maxDelta - minDelta);
  const sign = canBeNegative && Math.random() < 0.15 ? -1 : 1; // 15% chance of decrease
  const newValue = Math.max(0, current + Math.floor(delta * sign));
  return newValue;
}

// Update metrics with small realistic changes
function tickMetrics(metrics: any) {
  const tier = metrics.tier || 'micro';
  
  // Followers: slow growth with occasional churn
  const followerDelta = tier === 'mega' ? [50, 500] : tier === 'macro' ? [10, 150] : tier === 'medium' ? [2, 40] : [0, 8];
  const followers_count = applyDelta(metrics.followers_count, followerDelta[0], followerDelta[1], true);
  
  // Following: rarely changes
  const following_count = Math.random() < 0.1 
    ? applyDelta(metrics.following_count, 0, 3, true) 
    : metrics.following_count;
  
  // Posts: occasional new posts
  const posts_count = Math.random() < 0.05 
    ? metrics.posts_count + 1 
    : metrics.posts_count;
  
  // Engagement metrics vary more frequently
  const baseMultiplier = tier === 'mega' ? 100 : tier === 'macro' ? 30 : tier === 'medium' ? 8 : 2;
  
  const likes_7d = applyDelta(metrics.likes_7d, baseMultiplier * 5, baseMultiplier * 50, true);
  const comments_7d = applyDelta(metrics.comments_7d, baseMultiplier * 0.2, baseMultiplier * 3, true);
  const shares_7d = applyDelta(metrics.shares_7d, baseMultiplier * 0.1, baseMultiplier * 1.5, true);
  const saves_7d = applyDelta(metrics.saves_7d, baseMultiplier * 0.3, baseMultiplier * 4, true);
  
  // Reach and impressions follow engagement trends
  const impressions_7d = applyDelta(metrics.impressions_7d, baseMultiplier * 20, baseMultiplier * 200, true);
  const reach_7d = Math.floor(impressions_7d * (0.4 + Math.random() * 0.25));
  const profile_visits_7d = applyDelta(metrics.profile_visits_7d, baseMultiplier * 0.5, baseMultiplier * 5, true);
  
  // Recalculate engagement rate
  const totalEngagement = likes_7d + comments_7d + shares_7d + saves_7d;
  const engagement_rate = impressions_7d > 0 
    ? Math.round((totalEngagement / impressions_7d) * 10000) / 100 
    : metrics.engagement_rate;
  
  return {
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

    console.log("[tick-sim-metrics] Starting tick...");

    // Check if sim metrics is enabled
    const { data: settings } = await supabase
      .from("settings")
      .select("sim_metrics_enabled")
      .limit(1)
      .single();

    if (!settings?.sim_metrics_enabled) {
      return new Response(
        JSON.stringify({ success: true, message: "Sim metrics disabled", updated: 0 }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Get all current metrics
    const { data: allMetrics, error: fetchError } = await supabase
      .from("influencer_metrics_sim")
      .select("*");

    if (fetchError) throw fetchError;

    if (!allMetrics || allMetrics.length === 0) {
      // No metrics yet, trigger seed
      return new Response(
        JSON.stringify({ success: true, message: "No metrics to update, run seed first", updated: 0 }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Update each metric record
    let updated = 0;
    for (const metrics of allMetrics) {
      const updatedMetrics = tickMetrics(metrics);
      
      const { error: updateError } = await supabase
        .from("influencer_metrics_sim")
        .update(updatedMetrics)
        .eq("id", metrics.id);

      if (updateError) {
        console.error(`[tick-sim-metrics] Error updating ${metrics.id}:`, updateError);
      } else {
        updated++;
      }
    }

    console.log(`[tick-sim-metrics] Updated ${updated}/${allMetrics.length} metrics`);

    return new Response(
      JSON.stringify({
        success: true,
        message: `Updated ${updated} metrics`,
        updated,
        total: allMetrics.length,
        timestamp: new Date().toISOString(),
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    console.error("[tick-sim-metrics] Error:", errorMessage);
    return new Response(
      JSON.stringify({ success: false, error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
