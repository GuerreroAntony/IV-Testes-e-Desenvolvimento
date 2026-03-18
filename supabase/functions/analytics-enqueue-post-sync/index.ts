/**
 * analytics-enqueue-post-sync
 * Called after a publish_job transitions to "Posted".
 * Schedules +2h, +8h, +24h sync jobs for that influencer.
 */

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
  );

  let influencerId: string | null = null;
  try {
    const body = await req.json();
    influencerId = body?.influencer_id ?? null;
  } catch { /* no-op */ }

  if (!influencerId) {
    return new Response(JSON.stringify({ error: "influencer_id required" }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const now = Date.now();
  const offsets = [2, 8, 24]; // hours after publish
  const inserted: string[] = [];

  for (const hours of offsets) {
    const runAt = new Date(now + hours * 3600 * 1000).toISOString();
    const { error } = await supabase
      .from("analytics_sync_queue")
      .insert({
        influencer_id: influencerId,
        run_at: runAt,
        reason: `post_publish_+${hours}h`,
        status: "pending",
      });

    if (error) {
      // Duplicate (dedupe index) is fine — skip silently
      if (!error.message.includes("duplicate") && !error.message.includes("unique")) {
        console.error(`Failed to insert +${hours}h sync:`, error.message);
      } else {
        console.log(`+${hours}h already queued for ${influencerId} — skip`);
      }
    } else {
      inserted.push(`+${hours}h`);
    }
  }

  console.log(`Enqueued post-publish syncs for ${influencerId}:`, inserted.join(", "));

  return new Response(
    JSON.stringify({ success: true, influencer_id: influencerId, enqueued: inserted }),
    { headers: { ...corsHeaders, "Content-Type": "application/json" } }
  );
});
