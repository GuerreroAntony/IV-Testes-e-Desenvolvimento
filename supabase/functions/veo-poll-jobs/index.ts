/**
 * VEO POLL JOBS
 * =============
 * 
 * Polls VEO3 cinematic video jobs for completion.
 * When a job completes, creates a new campaign_asset with format "reels".
 */

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const GOOGLE_API_KEY = Deno.env.get("GOOGLE_API_KEY");
    if (!GOOGLE_API_KEY) {
      console.error("[veo-poll-jobs] GOOGLE_API_KEY not configured");
      return new Response(JSON.stringify({ error: "GOOGLE_API_KEY not configured" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const { data: jobs, error } = await supabase
      .from("heygen_jobs")
      .select("*")
      .eq("video_engine", "veo3")
      .in("status", ["queued", "processing"])
      .not("operation_id", "is", null)
      .order("created_at", { ascending: true })
      .limit(10);

    if (error) {
      console.error("[veo-poll-jobs] Query error:", error);
      throw error;
    }

    if (!jobs || jobs.length === 0) {
      console.log("[veo-poll-jobs] No VEO3 jobs to poll");
      return new Response(JSON.stringify({ polled: 0 }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    console.log(`[veo-poll-jobs] Polling ${jobs.length} VEO3 jobs`);
    let completed = 0;
    let failed = 0;

    for (const job of jobs) {
      try {
        const createdAt = new Date(job.created_at).getTime();
        const now = Date.now();
        if (now - createdAt > 10 * 60 * 1000) {
          console.log(`[veo-poll-jobs] Job ${job.id} timed out`);
          await supabase
            .from("heygen_jobs")
            .update({ status: "failed", error_message: "Timeout: job exceeded 10 minutes" })
            .eq("id", job.id);
          failed++;
          continue;
        }

        const pollUrl = `https://generativelanguage.googleapis.com/v1beta/${job.operation_id}?key=${GOOGLE_API_KEY}`;
        const pollResponse = await fetch(pollUrl);

        if (!pollResponse.ok) {
          const errText = await pollResponse.text();
          console.error(`[veo-poll-jobs] Poll error for ${job.id}:`, errText);
          
          if (pollResponse.status === 404) {
            await supabase
              .from("heygen_jobs")
              .update({ status: "failed", error_message: "Operation not found" })
              .eq("id", job.id);
            failed++;
          }
          continue;
        }

        const result = await pollResponse.json();

        if (result.done) {
          console.log(`[veo-poll-jobs] Job ${job.id} completed`);

          if (result.error) {
            await supabase
              .from("heygen_jobs")
              .update({
                status: "failed",
                error_message: result.error.message || JSON.stringify(result.error),
                response_payload: result,
              })
              .eq("id", job.id);
            failed++;
            continue;
          }

          const videos = result.response?.generateVideoResponse?.generatedSamples || 
                        result.response?.generatedSamples || [];
          
          if (videos.length === 0) {
            await supabase
              .from("heygen_jobs")
              .update({
                status: "failed",
                error_message: "No videos returned from VEO3",
                response_payload: result,
              })
              .eq("id", job.id);
            failed++;
            continue;
          }

          const videoData = videos[0];
          const videoUri = videoData.video?.uri || videoData.uri;
          let finalVideoUrl: string | null = null;
          
          if (!videoUri) {
            const videoBytes = videoData.video?.bytesBase64Encoded;
            if (videoBytes) {
              const binaryData = Uint8Array.from(atob(videoBytes), c => c.charCodeAt(0));
              const storagePath = `${job.campaign_id || 'unknown'}/${job.id}.mp4`;
              
              const { error: uploadError } = await supabase.storage
                .from("cinematic-videos")
                .upload(storagePath, binaryData, {
                  contentType: "video/mp4",
                  upsert: true,
                });

              if (uploadError) {
                console.error(`[veo-poll-jobs] Upload error:`, uploadError);
                await supabase
                  .from("heygen_jobs")
                  .update({ status: "failed", error_message: `Upload failed: ${uploadError.message}` })
                  .eq("id", job.id);
                failed++;
                continue;
              }

              const { data: publicUrl } = supabase.storage
                .from("cinematic-videos")
                .getPublicUrl(storagePath);
              finalVideoUrl = publicUrl.publicUrl;
            } else {
              await supabase
                .from("heygen_jobs")
                .update({
                  status: "failed",
                  error_message: "No video URI or bytes in response",
                  response_payload: result,
                })
                .eq("id", job.id);
              failed++;
              continue;
            }
          } else {
            // Download from URI
            try {
              const downloadUrl = videoUri.startsWith("http") 
                ? videoUri 
                : `${videoUri}?key=${GOOGLE_API_KEY}`;
                
              const videoResponse = await fetch(downloadUrl);
              if (!videoResponse.ok) {
                throw new Error(`Download failed: ${videoResponse.status}`);
              }

              const videoBlob = await videoResponse.arrayBuffer();
              const storagePath = `${job.campaign_id || 'unknown'}/${job.id}.mp4`;

              const { error: uploadError } = await supabase.storage
                .from("cinematic-videos")
                .upload(storagePath, new Uint8Array(videoBlob), {
                  contentType: "video/mp4",
                  upsert: true,
                });

              if (uploadError) {
                throw new Error(`Upload failed: ${uploadError.message}`);
              }

              const { data: publicUrl } = supabase.storage
                .from("cinematic-videos")
                .getPublicUrl(storagePath);
              finalVideoUrl = publicUrl.publicUrl;

            } catch (downloadErr) {
              console.error(`[veo-poll-jobs] Download/upload error:`, downloadErr);
              await supabase
                .from("heygen_jobs")
                .update({
                  status: "failed",
                  error_message: `Download error: ${downloadErr instanceof Error ? downloadErr.message : String(downloadErr)}`,
                  response_payload: result,
                })
                .eq("id", job.id);
              failed++;
              continue;
            }
          }

          // Update job as success
          await supabase
            .from("heygen_jobs")
            .update({
              status: "success",
              output_video_url: finalVideoUrl,
              response_payload: result,
            })
            .eq("id", job.id);

          // Create a new campaign_asset with format "reels" for auto-posting
          if (finalVideoUrl && job.campaign_id && job.influencer_id) {
            const requestPayload = job.request_payload || {};
            const brandClientId = requestPayload.brand_client_id;
            const sourceAssetId = requestPayload.source_asset_id;

            // Resolve brand_client_id if not in payload
            let resolvedBrandClientId = brandClientId;
            if (!resolvedBrandClientId && sourceAssetId) {
              const { data: srcAsset } = await supabase
                .from("campaign_assets")
                .select("brand_client_id")
                .eq("id", sourceAssetId)
                .single();
              resolvedBrandClientId = srcAsset?.brand_client_id;
            }
            if (!resolvedBrandClientId) {
              const { data: anyAsset } = await supabase
                .from("campaign_assets")
                .select("brand_client_id")
                .eq("campaign_id", job.campaign_id)
                .limit(1)
                .single();
              resolvedBrandClientId = anyAsset?.brand_client_id;
            }

            if (resolvedBrandClientId) {
              const aspectRatio = requestPayload.parameters?.aspectRatio || "9:16";
              
              const { data: newAsset, error: assetError } = await supabase
                .from("campaign_assets")
                .insert({
                  campaign_id: job.campaign_id,
                  influencer_id: job.influencer_id,
                  brand_client_id: resolvedBrandClientId,
                  format: "reels",
                  aspect_ratio: aspectRatio,
                  status: "preview",
                  image_url: finalVideoUrl,
                  caption_text: null,
                })
                .select("id")
                .single();

              if (assetError) {
                console.error(`[veo-poll-jobs] Failed to create campaign_asset:`, assetError);
              } else {
                console.log(`[veo-poll-jobs] Created reels campaign_asset ${newAsset.id} for job ${job.id}`);
              }
            } else {
              console.warn(`[veo-poll-jobs] Could not resolve brand_client_id for job ${job.id}, skipping asset creation`);
            }
          }

          completed++;

        } else {
          if (job.status !== "processing") {
            await supabase
              .from("heygen_jobs")
              .update({ status: "processing" })
              .eq("id", job.id);
          }
          console.log(`[veo-poll-jobs] Job ${job.id} still processing`);
        }

      } catch (jobErr) {
        console.error(`[veo-poll-jobs] Error processing job ${job.id}:`, jobErr);
      }
    }

    console.log(`[veo-poll-jobs] Results: ${completed} completed, ${failed} failed, ${jobs.length - completed - failed} still processing`);

    return new Response(JSON.stringify({
      polled: jobs.length,
      completed,
      failed,
      processing: jobs.length - completed - failed,
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  } catch (error) {
    console.error("[veo-poll-jobs] Fatal error:", error);
    return new Response(JSON.stringify({
      error: error instanceof Error ? error.message : "Unknown error",
    }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
