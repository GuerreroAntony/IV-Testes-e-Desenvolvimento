/**
 * analytics-sync-worker
 * Processes pending analytics_sync_queue entries every 10 minutes.
 * For each due entry, calls shareboost-sync-analytics for that influencer.
 * Rate limit: 1 run per influencer per 30-min window.
 */

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-internal-cron",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
  );

  const isCron = req.headers.get("x-internal-cron") === "true";
  console.log(`=== analytics-sync-worker started (cron=${isCron}) ===`);

  const now = new Date().toISOString();

  // Fetch pending jobs due now (up to 10 per run to avoid timeout)
  const { data: jobs, error: fetchErr } = await supabase
    .from("analytics_sync_queue")
    .select("id, influencer_id, reason, run_at, attempts")
    .eq("status", "pending")
    .lte("run_at", now)
    .order("run_at", { ascending: true })
    .limit(10);

  if (fetchErr) {
    console.error("Error fetching queue:", fetchErr.message);
    return new Response(JSON.stringify({ error: fetchErr.message }), { status: 500, headers: corsHeaders });
  }

  if (!jobs?.length) {
    console.log("No pending jobs due.");
    return new Response(JSON.stringify({ processed: 0 }), { headers: corsHeaders });
  }

  console.log(`Found ${jobs.length} pending jobs`);
  const results: any[] = [];

  for (const job of jobs) {
    // Mark as running
    await supabase
      .from("analytics_sync_queue")
      .update({ status: "running", attempts: job.attempts + 1 })
      .eq("id", job.id);

    try {
      // Call shareboost-sync-analytics for this influencer
      const syncUrl = `${Deno.env.get("SUPABASE_URL")}/functions/v1/shareboost-sync-analytics`;
      const res = await fetch(syncUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")}`,
        },
        body: JSON.stringify({ influencer_id: job.influencer_id }),
      });

      const body = await res.json().catch(() => ({}));
      console.log(`Job ${job.id} (${job.influencer_id}): ${res.status}`, body?.synced ?? body?.error ?? "");

      if (res.ok) {
        await supabase
          .from("analytics_sync_queue")
          .update({ status: "done" })
          .eq("id", job.id);
        results.push({ job_id: job.id, influencer_id: job.influencer_id, success: true });
      } else {
        throw new Error(`HTTP ${res.status}: ${JSON.stringify(body).slice(0, 200)}`);
      }
    } catch (e: any) {
      console.error(`Job ${job.id} failed:`, e.message);
      await supabase
        .from("analytics_sync_queue")
        .update({
          status: job.attempts >= 2 ? "failed" : "pending",
          last_error: e.message,
        })
        .eq("id", job.id);
      results.push({ job_id: job.id, influencer_id: job.influencer_id, success: false, error: e.message });
    }
  }

  return new Response(
    JSON.stringify({ processed: results.length, results }),
    { headers: { ...corsHeaders, "Content-Type": "application/json" } }
  );
});
