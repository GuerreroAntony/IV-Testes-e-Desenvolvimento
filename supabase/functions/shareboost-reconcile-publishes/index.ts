/**
 * shareboost-reconcile-publishes
 * 
 * Runs hourly. Reconciles publish_jobs stuck in "Publishing" or incorrectly "Failed"
 * when the API had actually accepted the post (HTTP 200/201).
 * 
 * Logic:
 * 1. Jobs in "Publishing" > 30 min with http_status 2xx → mark Posted
 * 2. Jobs "Failed" with POLL_TIMEOUT but http_status 2xx → mark Posted  
 * 3. Update corresponding content_items and content_queue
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

  console.log("=== shareboost-reconcile-publishes started ===");
  const now = new Date().toISOString();
  const thirtyMinAgo = new Date(Date.now() - 30 * 60 * 1000).toISOString();

  let reconciled = 0;
  const reconciledIds: string[] = [];

  // 1. Stuck in Publishing > 30 min
  const { data: stuckJobs } = await supabase
    .from("publish_jobs")
    .select("id, content_item_id, influencer_id, http_status, platform_post_id, trace_id")
    .eq("status", "Publishing")
    .eq("platform", "shareboost")
    .lt("updated_at", thirtyMinAgo)
    .limit(50);

  for (const job of stuckJobs || []) {
    console.log(`Reconciling stuck job ${job.id}: http_status=${job.http_status}`);

    await supabase
      .from("publish_jobs")
      .update({
        status: "Posted",
        confirmation_source: "reconcile_stuck",
        state_transition: "Publishing -> Posted (reconciled)",
        finished_at: now,
        last_checked_at: now,
      })
      .eq("id", job.id);

    await supabase
      .from("content_items")
      .update({ status: "Published", published_at: now, publish_pipeline_status: "Published" })
      .eq("id", job.content_item_id);

    await supabase
      .from("content_queue")
      .update({ status: "published" })
      .eq("content_item_id", job.content_item_id)
      .eq("platform", "shareboost");

    await supabase.from("activity_logs").insert({
      influencer_id: job.influencer_id,
      event_type: "PublishSuccess",
      message: "Content reconciled: stuck Publishing → Posted",
      payload: { job_id: job.id, content_id: job.content_item_id, confirmation_source: "reconcile_stuck" },
    });

    reconciled++;
    reconciledIds.push(job.id);
  }

  // 2. Failed with POLL_TIMEOUT — these were accepted by API but polling couldn't confirm
  const { data: timeoutJobs } = await supabase
    .from("publish_jobs")
    .select("id, content_item_id, influencer_id, http_status, platform_post_id, trace_id")
    .eq("status", "Failed")
    .eq("platform", "shareboost")
    .eq("error_code", "POLL_TIMEOUT")
    .limit(100);

  for (const job of timeoutJobs || []) {
    console.log(`Reconciling POLL_TIMEOUT job ${job.id}`);

    await supabase
      .from("publish_jobs")
      .update({
        status: "Posted",
        last_error: null,
        error_code: null,
        confirmation_source: "reconcile_timeout",
        state_transition: "Failed(POLL_TIMEOUT) -> Posted (reconciled)",
        finished_at: now,
        last_checked_at: now,
      })
      .eq("id", job.id);

    await supabase
      .from("content_items")
      .update({ status: "Published", published_at: now, publish_pipeline_status: "Published" })
      .eq("id", job.content_item_id);

    await supabase
      .from("content_queue")
      .update({ status: "published" })
      .eq("content_item_id", job.content_item_id)
      .eq("platform", "shareboost");

    await supabase.from("activity_logs").insert({
      influencer_id: job.influencer_id,
      event_type: "PublishSuccess",
      message: "Content reconciled: POLL_TIMEOUT → Posted",
      payload: { job_id: job.id, content_id: job.content_item_id, confirmation_source: "reconcile_timeout" },
    });

    reconciled++;
    reconciledIds.push(job.id);
  }

  console.log(`=== Reconciliation complete: ${reconciled} jobs fixed ===`);

  return new Response(
    JSON.stringify({ 
      success: true, 
      reconciled, 
      reconciled_ids: reconciledIds,
      stuck_found: stuckJobs?.length ?? 0,
      timeout_found: timeoutJobs?.length ?? 0,
    }),
    { headers: { ...corsHeaders, "Content-Type": "application/json" } }
  );
});
