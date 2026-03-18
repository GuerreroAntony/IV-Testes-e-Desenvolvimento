import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

  try {
    // Fetch queued TikTok publish jobs
    const { data: jobs, error: jobsError } = await supabase
      .from("publish_jobs")
      .select("*, content_items(*)")
      .eq("platform", "tiktok")
      .eq("status", "Queued")
      .order("created_at", { ascending: true })
      .limit(5);

    if (jobsError) throw jobsError;
    if (!jobs || jobs.length === 0) {
      return new Response(JSON.stringify({ message: "No queued TikTok jobs" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    console.log(`[TikTok Publisher] Processing ${jobs.length} jobs`);
    const results: any[] = [];

    for (const job of jobs) {
      try {
        // Mark as publishing
        await supabase
          .from("publish_jobs")
          .update({ status: "Publishing", attempts: (job.attempts || 0) + 1 })
          .eq("id", job.id);

        // Get TikTok connection
        const { data: connection } = await supabase
          .from("platform_connections")
          .select("*")
          .eq("influencer_id", job.influencer_id)
          .eq("platform", "tiktok")
          .eq("is_connected", true)
          .single();

        if (!connection) {
          throw new Error("No active TikTok connection found");
        }

        // Check token expiration
        if (new Date(connection.token_expires_at) < new Date()) {
          // Try refresh
          const refreshed = await refreshTikTokToken(supabase, connection);
          if (!refreshed) throw new Error("TikTok token expired and refresh failed");
        }

        const contentItem = job.content_items;
        const videoUrl = contentItem?.video_url || contentItem?.visual_url;
        const caption = contentItem?.caption || "";

        if (!videoUrl) {
          throw new Error("No video URL found in content item");
        }

        // Step 1: Initialize video upload
        console.log(`[TikTok Publisher] Initializing upload for job ${job.id}`);
        const initResponse = await fetch("https://open.tiktokapis.com/v2/post/publish/video/init/", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${connection.access_token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            post_info: {
              title: caption.substring(0, 150),
              privacy_level: "PUBLIC_TO_EVERYONE",
              disable_duet: false,
              disable_comment: false,
              disable_stitch: false,
            },
            source_info: {
              source: "PULL_FROM_URL",
              video_url: videoUrl,
            },
          }),
        });

        const initData = await initResponse.json();
        console.log(`[TikTok Publisher] Init response:`, JSON.stringify(initData));

        if (initData.error?.code) {
          throw new Error(`TikTok init error: ${initData.error.message || initData.error.code}`);
        }

        const publishId = initData.data?.publish_id;
        if (!publishId) {
          throw new Error("No publish_id returned from TikTok");
        }

        // Step 2: Poll for publish status
        let publishStatus = "PROCESSING_UPLOAD";
        let pollAttempts = 0;
        const maxPollAttempts = 30;

        while (publishStatus === "PROCESSING_UPLOAD" && pollAttempts < maxPollAttempts) {
          await new Promise((resolve) => setTimeout(resolve, 5000)); // Wait 5s
          pollAttempts++;

          const statusResponse = await fetch("https://open.tiktokapis.com/v2/post/publish/status/fetch/", {
            method: "POST",
            headers: {
              Authorization: `Bearer ${connection.access_token}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({ publish_id: publishId }),
          });

          const statusData = await statusResponse.json();
          publishStatus = statusData.data?.status || "FAILED";
          console.log(`[TikTok Publisher] Poll ${pollAttempts}: status=${publishStatus}`);

          if (publishStatus === "PUBLISH_COMPLETE") break;
          if (publishStatus === "FAILED") {
            throw new Error(`TikTok publish failed: ${statusData.data?.fail_reason || "Unknown"}`);
          }
        }

        if (publishStatus !== "PUBLISH_COMPLETE") {
          throw new Error(`TikTok publish timed out after ${maxPollAttempts} attempts`);
        }

        // Update job as posted
        await supabase.from("publish_jobs").update({
          status: "Posted",
          platform_post_id: publishId,
          published_at: new Date().toISOString(),
        }).eq("id", job.id);

        // Update content item
        await supabase.from("content_items").update({
          status: "Published",
          published_at: new Date().toISOString(),
        }).eq("id", job.content_item_id);

        // Log success
        await supabase.from("activity_logs").insert({
          influencer_id: job.influencer_id,
          event_type: "PublishSuccess",
          message: `[TikTok] Video published successfully`,
          payload: { jobId: job.id, publishId, platform: "tiktok" },
        });

        results.push({ jobId: job.id, status: "posted", publishId });
      } catch (jobError: unknown) {
        const errorMsg = jobError instanceof Error ? jobError.message : "Unknown error";
        console.error(`[TikTok Publisher] Job ${job.id} failed:`, errorMsg);

        await supabase.from("publish_jobs").update({
          status: "Failed",
          error_message: errorMsg,
        }).eq("id", job.id);

        await supabase.from("activity_logs").insert({
          influencer_id: job.influencer_id,
          event_type: "PublishFailed",
          message: `[TikTok] Publish failed: ${errorMsg}`,
          payload: { jobId: job.id, error: errorMsg, platform: "tiktok" },
        });

        results.push({ jobId: job.id, status: "failed", error: errorMsg });
      }
    }

    return new Response(JSON.stringify({ processed: results.length, results }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error("[TikTok Publisher] Fatal error:", message);
    return new Response(JSON.stringify({ error: message }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});

async function refreshTikTokToken(supabase: any, connection: any): Promise<boolean> {
  const clientKey = Deno.env.get("TIKTOK_CLIENT_KEY");
  const clientSecret = Deno.env.get("TIKTOK_CLIENT_SECRET");

  if (!clientKey || !clientSecret || !connection.refresh_token) return false;

  try {
    const response = await fetch("https://open.tiktokapis.com/v2/oauth/token/", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_key: clientKey,
        client_secret: clientSecret,
        grant_type: "refresh_token",
        refresh_token: connection.refresh_token,
      }),
    });

    const data = await response.json();
    if (data.access_token) {
      await supabase.from("platform_connections").update({
        access_token: data.access_token,
        refresh_token: data.refresh_token || connection.refresh_token,
        token_expires_at: new Date(Date.now() + (data.expires_in || 86400) * 1000).toISOString(),
        last_error: null,
      }).eq("id", connection.id);

      console.log("[TikTok Publisher] Token refreshed successfully");
      return true;
    }
    return false;
  } catch (e) {
    console.error("[TikTok Publisher] Token refresh failed:", e);
    return false;
  }
}
