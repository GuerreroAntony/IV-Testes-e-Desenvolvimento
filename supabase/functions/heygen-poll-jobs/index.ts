/**
 * HEYGEN POLL JOBS
 * ================
 * 
 * Polls HeyGen API for jobs with status "polling".
 * Checks video completion and updates DB accordingly.
 * Should be called periodically (e.g., every 30s via cron).
 */

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { checkVideoStatus } from "../_shared/heygen-api-client.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Fetch all jobs in "polling" status
    const { data: jobs, error } = await supabase
      .from("heygen_jobs")
      .select("id, heygen_video_id, content_item_id, influencer_id, created_at")
      .eq("status", "polling")
      .not("heygen_video_id", "is", null)
      .order("created_at", { ascending: true })
      .limit(10);

    if (error) {
      console.error("[heygen-poll-jobs] DB error:", error.message);
      return new Response(JSON.stringify({ success: false, error: error.message }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (!jobs || jobs.length === 0) {
      console.log("[heygen-poll-jobs] No polling jobs found");
      return new Response(JSON.stringify({ success: true, processed: 0 }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    console.log(`[heygen-poll-jobs] Found ${jobs.length} jobs to poll`);

    let completed = 0;
    let failed = 0;
    let stillPolling = 0;

    for (const job of jobs) {
      try {
        // Check if job is too old (> 15 min = timeout)
        const ageMs = Date.now() - new Date(job.created_at).getTime();
        if (ageMs > 15 * 60 * 1000) {
          console.warn(`[heygen-poll-jobs] Job ${job.id} timed out (age: ${Math.round(ageMs / 1000)}s)`);
          await supabase
            .from("heygen_jobs")
            .update({
              status: "failed",
              error_message: "Timeout: video generation took too long (>15 min)",
            })
            .eq("id", job.id);

          if (job.content_item_id) {
            await supabase
            .from("content_items")
              .update({ video_status: "Failed", video_error: "Timeout na geração do vídeo" })
              .eq("id", job.content_item_id);
          }
          failed++;
          continue;
        }

        const result = await checkVideoStatus(job.heygen_video_id!);

        if (!result.success) {
          console.warn(`[heygen-poll-jobs] Status check failed for ${job.heygen_video_id}: ${result.error}`);
          stillPolling++;
          continue;
        }

        console.log(`[heygen-poll-jobs] Job ${job.id}: heygen_video=${job.heygen_video_id}, status=${result.status}`);

        if (result.status === "completed" && result.videoUrl) {
          // SUCCESS — update job and content_item
          await supabase
            .from("heygen_jobs")
            .update({
              status: "success",
              output_video_url: result.videoUrl,
            })
            .eq("id", job.id);

          if (job.content_item_id) {
            await supabase
              .from("content_items")
              .update({
                video_asset_url: result.videoUrl,
                video_status: "Ready",
                video_error: null,
              })
              .eq("id", job.content_item_id);
          }

          console.log(`[heygen-poll-jobs] ✅ Job ${job.id} completed! Video: ${result.videoUrl}`);
          completed++;
        } else if (result.status === "failed") {
          await supabase
            .from("heygen_jobs")
            .update({
              status: "failed",
              error_message: result.error || "HeyGen reported video generation failed",
            })
            .eq("id", job.id);

          if (job.content_item_id) {
            await supabase
              .from("content_items")
              .update({
                video_status: "Failed",
                video_error: result.error || "Falha na geração do vídeo no HeyGen",
              })
              .eq("id", job.content_item_id);
          }

          console.log(`[heygen-poll-jobs] ❌ Job ${job.id} failed: ${result.error}`);
          failed++;
        } else {
          // Still processing
          stillPolling++;
        }
      } catch (jobError) {
        console.error(`[heygen-poll-jobs] Error processing job ${job.id}:`, jobError);
        stillPolling++;
      }
    }

    const summary = { success: true, processed: jobs.length, completed, failed, stillPolling };
    console.log("[heygen-poll-jobs] Summary:", summary);

    return new Response(JSON.stringify(summary), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("[heygen-poll-jobs] Error:", error);
    return new Response(
      JSON.stringify({ success: false, error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
