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

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const supabase = createClient(supabaseUrl, supabaseKey);

  try {
    console.log("=== Instagram Publisher Worker Started ===");

    // Check automation settings
    const { data: settings } = await supabase
      .from("settings")
      .select("automation_enabled, scheduler_enabled, max_instagram_posts_per_hour")
      .limit(1)
      .single();

    if (!settings?.automation_enabled) {
      console.log("Automation disabled, aborting");
      await supabase.from("activity_logs").insert({
        event_type: "AutomationBlocked",
        message: "Instagram Publisher blocked: automation disabled",
        payload: { process: "instagram-publisher-worker" },
      });
      return new Response(
        JSON.stringify({ message: "Automation disabled" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (!settings?.scheduler_enabled) {
      console.log("Scheduler disabled, aborting");
      return new Response(
        JSON.stringify({ message: "Scheduler disabled" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const maxPerHour = settings.max_instagram_posts_per_hour || 3;

    // Check hourly limit per influencer
    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString();

    // Get queued jobs
    const { data: jobs, error: jobsError } = await supabase
      .from("publish_jobs")
      .select(`
        *,
        content_items!inner(
          id,
          influencer_id,
          caption_v1,
          visual_asset_url,
          video_asset_url,
          visual_status,
          video_status,
          type,
          format,
          hashtags,
          cta
        )
      `)
      .eq("status", "Queued")
      .eq("platform", "instagram")
      .lt("attempts", 3)
      .order("created_at", { ascending: true })
      .limit(2);

    if (jobsError) {
      throw jobsError;
    }

    if (!jobs || jobs.length === 0) {
      console.log("No queued jobs found");
      return new Response(
        JSON.stringify({ message: "No jobs to process" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log(`Found ${jobs.length} jobs to process`);

    const results = [];

    for (const job of jobs) {
      const content = job.content_items;
      const influencerId = content.influencer_id;

      console.log(`Processing job ${job.id} for content ${content.id}`);

      // Check hourly limit for this influencer
      const { count: recentPosts } = await supabase
        .from("publish_jobs")
        .select("id", { count: "exact" })
        .eq("influencer_id", influencerId)
        .eq("status", "Posted")
        .gte("updated_at", oneHourAgo);

      if ((recentPosts || 0) >= maxPerHour) {
        console.log(`Influencer ${influencerId} hit hourly limit (${recentPosts}/${maxPerHour})`);
        results.push({ job_id: job.id, status: "skipped", reason: "hourly_limit" });
        continue;
      }

      // Get Instagram account
      const { data: igAccount } = await supabase
        .from("instagram_accounts")
        .select("*")
        .eq("influencer_id", influencerId)
        .eq("is_connected", true)
        .single();

      if (!igAccount) {
        console.log(`No Instagram account for influencer ${influencerId}`);
        await supabase
          .from("publish_jobs")
          .update({
            status: "Failed",
            last_error: "No Instagram account connected",
            attempts: job.attempts + 1,
          })
          .eq("id", job.id);

        await supabase.from("activity_logs").insert({
          influencer_id: influencerId,
          event_type: "PublishFailed",
          message: "No Instagram account connected",
          payload: { job_id: job.id, content_id: content.id },
        });

        results.push({ job_id: job.id, status: "failed", reason: "no_account" });
        continue;
      }

      // Check token expiry
      if (igAccount.token_expires_at && new Date(igAccount.token_expires_at) < new Date()) {
        console.log(`Token expired for influencer ${influencerId}`);
        await supabase
          .from("publish_jobs")
          .update({
            status: "Failed",
            last_error: "Instagram token expired",
            attempts: job.attempts + 1,
          })
          .eq("id", job.id);

        results.push({ job_id: job.id, status: "failed", reason: "token_expired" });
        continue;
      }

      // Mark as publishing
      await supabase
        .from("publish_jobs")
        .update({ status: "Publishing" })
        .eq("id", job.id);

      try {
        // Build caption
        let caption = content.caption_v1 || "";
        if (content.hashtags) {
          caption += `\n\n${content.hashtags}`;
        }
        if (content.cta) {
          caption += `\n\n${content.cta}`;
        }

        // Determine if this is a video (Reel) or image post
        const isReel = content.format === "ReelVideo" && content.video_asset_url;
        const mediaUrl = isReel ? content.video_asset_url : content.visual_asset_url;

        if (!mediaUrl) {
          throw new Error(isReel ? "No video asset URL" : "No visual asset URL");
        }

        console.log(`Publishing ${isReel ? "Reel" : "Image"} to Instagram...`);

        // Step 1: Create media container (different params for video vs image)
        console.log("Creating media container...");
        const containerBody: Record<string, any> = {
          caption: caption,
          access_token: igAccount.access_token,
        };

        if (isReel) {
          // Reel container
          containerBody.media_type = "REELS";
          containerBody.video_url = mediaUrl;
          containerBody.share_to_feed = true;
        } else {
          // Image container
          containerBody.image_url = mediaUrl;
        }

        const containerResponse = await fetch(
          `https://graph.facebook.com/v18.0/${igAccount.ig_user_id}/media`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(containerBody),
          }
        );

        const containerData = await containerResponse.json();
        console.log("Container response:", JSON.stringify(containerData, null, 2));

        if (containerData.error) {
          throw new Error(containerData.error.message || "Failed to create media container");
        }

        const containerId = containerData.id;

        // Step 2: Wait for container to be ready (poll status)
        // Reels take longer to process than images
        let containerReady = false;
        let pollAttempts = 0;
        const maxPollAttempts = isReel ? 30 : 10; // Reels need more time
        const pollInterval = isReel ? 5000 : 2000; // 5s for reels, 2s for images

        while (!containerReady && pollAttempts < maxPollAttempts) {
          await new Promise(resolve => setTimeout(resolve, pollInterval));
          pollAttempts++;

          const statusResponse = await fetch(
            `https://graph.facebook.com/v18.0/${containerId}?fields=status_code&access_token=${igAccount.access_token}`
          );
          const statusData = await statusResponse.json();
          console.log(`Container status (attempt ${pollAttempts}/${maxPollAttempts}):`, statusData.status_code);

          if (statusData.status_code === "FINISHED") {
            containerReady = true;
          } else if (statusData.status_code === "ERROR" || statusData.status_code === "EXPIRED") {
            throw new Error(`Media container failed: ${statusData.status_code}`);
          }
          // IN_PROGRESS means still processing
        }

        if (!containerReady) {
          throw new Error("Media container timed out");
        }

        // Step 3: Publish the container
        console.log("Publishing container...");
        const publishResponse = await fetch(
          `https://graph.facebook.com/v18.0/${igAccount.ig_user_id}/media_publish`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              creation_id: containerId,
              access_token: igAccount.access_token,
            }),
          }
        );

        const publishData = await publishResponse.json();
        console.log("Publish response:", JSON.stringify(publishData, null, 2));

        if (publishData.error) {
          throw new Error(publishData.error.message || "Failed to publish");
        }

        const mediaId = publishData.id;

        // Get permalink
        const mediaResponse = await fetch(
          `https://graph.facebook.com/v18.0/${mediaId}?fields=permalink&access_token=${igAccount.access_token}`
        );
        const mediaData = await mediaResponse.json();
        const permalink = mediaData.permalink || `https://instagram.com/p/${mediaId}`;

        // Update job as posted
        await supabase
          .from("publish_jobs")
          .update({
            status: "Posted",
            platform_post_id: mediaId,
            platform_permalink: permalink,
          })
          .eq("id", job.id);

        // Update content item
        await supabase
          .from("content_items")
          .update({
            status: "Published",
            published_at: new Date().toISOString(),
            publish_pipeline_status: "Published",
          })
          .eq("id", content.id);

        // Log success
        await supabase.from("activity_logs").insert({
          influencer_id: influencerId,
          event_type: "PublishSuccess",
          message: "Content published to Instagram",
          payload: {
            job_id: job.id,
            content_id: content.id,
            media_id: mediaId,
            permalink: permalink,
          },
        });

        console.log(`Successfully published content ${content.id} to Instagram`);
        results.push({ job_id: job.id, status: "posted", media_id: mediaId, permalink });

      } catch (publishError: unknown) {
        console.error(`Publish error for job ${job.id}:`, publishError);
        const errorMessage = publishError instanceof Error ? publishError.message : "Unknown error";

        const newAttempts = job.attempts + 1;
        const newStatus = newAttempts >= 3 ? "Failed" : "Queued";

        await supabase
          .from("publish_jobs")
          .update({
            status: newStatus,
            last_error: errorMessage,
            attempts: newAttempts,
          })
          .eq("id", job.id);

        if (newStatus === "Failed") {
          await supabase.from("activity_logs").insert({
            influencer_id: influencerId,
            event_type: "PublishFailed",
            message: `Failed after ${newAttempts} attempts: ${errorMessage}`,
            payload: { job_id: job.id, content_id: content.id },
          });
        }

        results.push({ job_id: job.id, status: newStatus, error: errorMessage });
      }

      // Small delay between jobs
      await new Promise(resolve => setTimeout(resolve, 1000));
    }

    console.log("=== Instagram Publisher Worker Completed ===");
    console.log("Results:", JSON.stringify(results, null, 2));

    return new Response(
      JSON.stringify({ processed: results.length, results }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error: unknown) {
    console.error("Publisher worker error:", error);
    const message = error instanceof Error ? error.message : "Unknown error";
    return new Response(
      JSON.stringify({ error: message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
