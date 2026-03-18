import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { requireAdminSession } from "../_shared/admin-auth.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-session-token, x-internal-cron, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const LEADCONNECTOR_API = "https://services.leadconnectorhq.com/social-media-posting";

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const supabase = createClient(supabaseUrl, supabaseKey);

  // Support both admin-triggered (with session token) and cron-triggered (internal, no auth)
  const isInternalCall = req.headers.get("x-internal-cron") === "true";
  if (!isInternalCall) {
    const sessionToken = req.headers.get("x-session-token") || undefined;
    const auth = await requireAdminSession(supabase, sessionToken);
    if (!auth.ok) {
      return new Response(JSON.stringify({ error: auth.error }), {
        status: auth.status,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
  }

  const requestId = crypto.randomUUID();
  const startedAt = new Date().toISOString();

  try {
    const { contentItemId } = await req.json();

    if (!contentItemId) {
      return new Response(JSON.stringify({ error: "Missing contentItemId" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // IDEMPOTENCY: Block re-send only if currently Publishing (in-flight)
    const { data: existingJob } = await supabase
      .from("publish_jobs")
      .select("id, status")
      .eq("content_item_id", contentItemId)
      .eq("platform", "shareboost")
      .maybeSingle();

    if (existingJob && existingJob.status === "Publishing") {
      return new Response(JSON.stringify({
        error: "Already publishing",
        jobId: existingJob.id,
        idempotent: true,
      }), {
        status: 409,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // If already Posted, return idempotent
    if (existingJob && existingJob.status === "Posted") {
      return new Response(JSON.stringify({
        error: "Already posted",
        jobId: existingJob.id,
        idempotent: true,
      }), {
        status: 409,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // 1. Fetch content item
    const { data: content, error: contentError } = await supabase
      .from("content_items")
      .select("id, influencer_id, caption_v1, visual_asset_url, video_asset_url, type, format, hashtags, cta, target_client_id")
      .eq("id", contentItemId)
      .single();

    if (contentError || !content) {
      return new Response(JSON.stringify({ error: "Content item not found" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const influencerId = content.influencer_id;

    // 2. Resolve client_id
    const DEFAULT_CLIENT_ID = "00000000-0000-0000-0000-000000000001";
    const { data: queueEntry } = await supabase
      .from("content_queue")
      .select("client_id")
      .eq("content_item_id", contentItemId)
      .eq("platform", "shareboost")
      .maybeSingle();

    const resolvedClientId = queueEntry?.client_id || content.target_client_id || DEFAULT_CLIENT_ID;

    // 3. Get Shareboost account linked to influencer
    const { data: links } = await supabase
      .from("influencer_shareboost_links")
      .select("*, shareboost_accounts(id, account_id, platform, display_name, meta, shareboost_profile_id, shareboost_integrations(location_id, access_token, brand_client_id))")
      .eq("influencer_id", influencerId)
      .eq("enabled", true);

    if (!links || links.length === 0) {
      return new Response(JSON.stringify({ error: "No Shareboost channel linked to this influencer" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Prefer link whose integration matches the resolved client, fallback to first
    let link = links.find((l: any) => l.shareboost_accounts?.shareboost_integrations?.brand_client_id === resolvedClientId) || links[0];
    const account = (link as any).shareboost_accounts;
    const integration = account?.shareboost_integrations;

    if (!integration?.access_token || !integration?.location_id) {
      return new Response(JSON.stringify({ error: "Shareboost integration missing credentials" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const shareboostAccountId = account.account_id || null;
    const shareboostProfileId = account.shareboost_profile_id || null;

    // 3. Build caption
    let caption = content.caption_v1 || "";
    if (content.hashtags) caption += `\n\n${content.hashtags}`;
    if (content.cta) caption += `\n\n${content.cta}`;

    // 4. Determine media and type
    const isReel = (content.format === "ReelVideo" || content.format === "VideoShort") && content.video_asset_url;
    const isStory = content.format === "Story" || content.format === "StoryVideo" || content.type === "Story";
    const mediaUrl = (isReel || isStory) && content.video_asset_url
      ? content.video_asset_url
      : content.visual_asset_url;

    if (!mediaUrl) {
      return new Response(JSON.stringify({ error: "No media asset URL available" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    let postType = "post";
    if (isStory) postType = "story";
    else if (isReel) postType = "reel";

    const isVideo = mediaUrl.includes(".mp4") || mediaUrl.includes("video") || isReel;
    const mimeType = isVideo ? "video/mp4" : "image/jpeg";

    // 5. Create or update publish_job
    let jobId: string;
    if (existingJob) {
      jobId = existingJob.id;
      await supabase
        .from("publish_jobs")
        .update({
          status: "Publishing",
          last_error: null,
          error_code: null,
          error_response_summary: null,
          attempts: 0,
          next_poll_at: new Date(Date.now() + 60000).toISOString(),
          request_id: requestId,
          function_name: "shareboost-publish",
          shareboost_account_id: shareboostAccountId,
          shareboost_profile_id: shareboostProfileId,
          started_at: startedAt,
          state_transition: `${existingJob.status} -> Publishing`,
        })
        .eq("id", jobId);
    } else {
      const { data: newJob, error: jobError } = await supabase
        .from("publish_jobs")
        .insert({
          content_item_id: contentItemId,
          influencer_id: influencerId,
          platform: "shareboost",
          target_platform: "instagram",
          status: "Publishing",
          next_poll_at: new Date(Date.now() + 60000).toISOString(),
          request_id: requestId,
          function_name: "shareboost-publish",
          shareboost_account_id: shareboostAccountId,
          shareboost_profile_id: shareboostProfileId,
          started_at: startedAt,
          state_transition: "new -> Publishing",
        })
        .select("id")
        .single();

      if (jobError) throw jobError;
      jobId = newJob.id;
    }

    // 6. Call Shareboost API
    const accountMeta = account.meta || {};
    const userId = accountMeta.oauthId || account.account_id.split("_")[0] || "";
    console.log(`[${requestId}] Sending to Shareboost: type=${postType}, mediaUrl=${mediaUrl}, userId=${userId}, accountId=${shareboostAccountId}`);

    const postBody: Record<string, any> = {
      accountIds: [account.account_id],
      userId,
      status: "published",
      type: postType,
      media: [{ url: mediaUrl, type: mimeType }],
    };

    // Instagram Stories do not support captions
    if (postType !== "story") {
      postBody.summary = caption;
    }

    const response = await fetch(
      `${LEADCONNECTOR_API}/${integration.location_id}/posts`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${integration.access_token}`,
          Version: "2021-07-28",
          "Content-Type": "application/json",
        },
        body: JSON.stringify(postBody),
      }
    );

    // Safely parse response — LC sometimes returns HTML error pages (502/503)
    let responseData: any;
    const responseText = await response.text();
    try {
      responseData = JSON.parse(responseText);
    } catch (_parseErr) {
      const snippet = responseText.slice(0, 200);
      console.error(`[${requestId}] Non-JSON response from LC (HTTP ${response.status}): ${snippet}`);

      const errorMsg = `LC returned non-JSON (HTTP ${response.status})`;
      await supabase
        .from("publish_jobs")
        .update({
          status: "Failed",
          last_error: errorMsg,
          error_code: `NON_JSON_${response.status}`,
          error_response_summary: snippet,
          http_status: response.status,
          attempts: (existingJob?.status === "Publishing" ? 1 : 1),
          finished_at: new Date().toISOString(),
          state_transition: "Publishing -> Failed (non-JSON)",
        })
        .eq("id", jobId);

      await supabase.from("activity_logs").insert({
        influencer_id: influencerId,
        event_type: "PublishFailed",
        message: errorMsg,
        payload: { job_id: jobId, content_id: contentItemId, http_status: response.status, request_id: requestId },
      });

      return new Response(JSON.stringify({ error: errorMsg, request_id: requestId }), {
        status: 502,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const finishedAt = new Date().toISOString();
    const traceId = response.headers.get("x-request-id") || response.headers.get("trace-id") || responseData.traceId || null;

    // Sanitize response for logging (remove tokens)
    const sanitizedResponse = JSON.stringify(responseData).slice(0, 500);
    console.log(`[${requestId}] Shareboost response: status=${response.status}, traceId=${traceId}`, sanitizedResponse);

    if (!response.ok) {
      const errorMsg = responseData?.message || responseData?.error || `API error ${response.status}`;
      const errorCode = responseData?.statusCode?.toString() || response.status.toString();

      await supabase
        .from("publish_jobs")
        .update({
          status: "Failed",
          last_error: errorMsg,
          error_code: errorCode,
          error_response_summary: sanitizedResponse,
          api_response_summary: sanitizedResponse,
          api_message: errorMsg,
          http_status: response.status,
          trace_id: traceId,
          attempts: 1,
          finished_at: finishedAt,
          state_transition: "Publishing -> Failed",
        })
        .eq("id", jobId);

      await supabase.from("activity_logs").insert({
        influencer_id: influencerId,
        event_type: "PublishFailed",
        message: `Shareboost publish failed: ${errorMsg}`,
        payload: { job_id: jobId, content_id: contentItemId, error_code: errorCode, request_id: requestId, http_status: response.status },
      });

      return new Response(JSON.stringify({ error: errorMsg, error_code: errorCode, request_id: requestId }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // =========================================================
    // 7. API ACCEPTED (200/201) — MARK AS POSTED IMMEDIATELY
    // =========================================================
    // KEY FIX: Previously kept as "Publishing" awaiting poll confirmation,
    // but LC response IDs don't match the post list endpoint IDs,
    // causing ALL jobs to timeout. Since 200/201 = API accepted the post,
    // we now mark as Posted immediately.
    // =========================================================
    const externalPostId = responseData.id || responseData.postId || responseData.traceId || null;
    const now = new Date().toISOString();

    await supabase
      .from("publish_jobs")
      .update({
        status: "Posted",
        platform_post_id: externalPostId,
        trace_id: traceId,
        http_status: response.status,
        api_message: "API accepted post",
        api_response_summary: sanitizedResponse,
        attempts: 1,
        last_checked_at: now,
        finished_at: finishedAt,
        confirmation_source: "api_ack",
        state_transition: "Publishing -> Posted",
      })
      .eq("id", jobId);

    await supabase
      .from("content_items")
      .update({ 
        status: "Published", 
        published_at: now, 
        publish_pipeline_status: "Published" 
      })
      .eq("id", contentItemId);

    await supabase
      .from("content_queue")
      .update({ status: "published", publish_job_id: jobId })
      .eq("content_item_id", contentItemId)
      .eq("platform", "shareboost");

    await supabase.from("activity_logs").insert({
      influencer_id: influencerId,
      event_type: "PublishSuccess",
      message: "Content published via Shareboost (API accepted)",
      payload: { 
        job_id: jobId, 
        content_id: contentItemId, 
        external_post_id: externalPostId, 
        post_type: postType, 
        api_status: response.status,
        request_id: requestId,
        trace_id: traceId,
        confirmation_source: "api_ack",
      },
    });

    // Enqueue post-publish analytics syncs (+2h, +8h, +24h)
    try {
      const enqueueUrl = `${supabaseUrl}/functions/v1/analytics-enqueue-post-sync`;
      await fetch(enqueueUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${supabaseKey}`,
        },
        body: JSON.stringify({ influencer_id: influencerId }),
      });
    } catch (e) {
      console.warn(`[${requestId}] Failed to enqueue analytics sync (non-critical):`, e);
    }

    console.log(`[${requestId}] ✅ Published successfully: jobId=${jobId}, externalPostId=${externalPostId}`);

    return new Response(JSON.stringify({ 
      success: true, 
      jobId, 
      status: "Posted", 
      externalPostId,
      request_id: requestId,
      trace_id: traceId,
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  } catch (error: unknown) {
    console.error(`[${requestId}] Shareboost publish error:`, error);
    const message = error instanceof Error ? error.message : "Unknown error";
    return new Response(JSON.stringify({ error: message, request_id: requestId }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
