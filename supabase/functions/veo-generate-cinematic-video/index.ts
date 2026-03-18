/**
 * VEO GENERATE CINEMATIC VIDEO
 * ============================
 * 
 * Generates cinematic videos using Google VEO3.
 * POST /veo-generate-cinematic-video
 */

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

interface GenerateCinematicBody {
  campaign_id: string;
  prompt: string;
  reference_image_url?: string;
  duration_seconds_target?: 4 | 6 | 8;
  aspect_ratio?: "9:16" | "16:9" | "1:1";
  n_variations?: 1 | 2 | 3;
  influencer_id?: string;
  source_asset_id?: string;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const body: GenerateCinematicBody = await req.json();
    
    if (!body.campaign_id) {
      return new Response(JSON.stringify({ success: false, error: "campaign_id é obrigatório" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (!body.prompt || body.prompt.trim().length < 10) {
      return new Response(JSON.stringify({ success: false, error: "Prompt deve ter pelo menos 10 caracteres" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const GOOGLE_API_KEY = Deno.env.get("GOOGLE_API_KEY");
    if (!GOOGLE_API_KEY) {
      return new Response(JSON.stringify({ success: false, error: "GOOGLE_API_KEY não configurada" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const nVariations = body.n_variations || 1;
    const aspectRatio = body.aspect_ratio || "9:16";
    const duration = body.duration_seconds_target || 8;

    // Resolve influencer_id
    let influencerId = body.influencer_id;
    if (!influencerId) {
      const { data: ci } = await supabase
        .from("campaign_influencers")
        .select("influencer_id")
        .eq("campaign_id", body.campaign_id)
        .limit(1)
        .single();
      influencerId = ci?.influencer_id;
    }
    if (!influencerId) {
      // Fallback: get influencer from the source asset
      if (body.source_asset_id) {
        const { data: srcAsset } = await supabase
          .from("campaign_assets")
          .select("influencer_id")
          .eq("id", body.source_asset_id)
          .single();
        influencerId = srcAsset?.influencer_id;
      }
    }
    if (!influencerId) {
      const { data: anyInf } = await supabase
        .from("influencers")
        .select("id")
        .limit(1)
        .single();
      influencerId = anyInf?.id;
    }
    if (!influencerId) {
      return new Response(JSON.stringify({ success: false, error: "Nenhum influenciador encontrado no sistema" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Get brand_client_id from source asset or campaign
    let brandClientId: string | null = null;
    if (body.source_asset_id) {
      const { data: srcAsset } = await supabase
        .from("campaign_assets")
        .select("brand_client_id")
        .eq("id", body.source_asset_id)
        .single();
      brandClientId = srcAsset?.brand_client_id || null;
    }
    if (!brandClientId) {
      const { data: campaignData } = await supabase
        .from("campaign_assets")
        .select("brand_client_id")
        .eq("campaign_id", body.campaign_id)
        .limit(1)
        .single();
      brandClientId = campaignData?.brand_client_id || null;
    }

    // If reference image provided, download and convert to base64
    let imageBase64: string | null = null;
    let imageMimeType: string = "image/png";
    if (body.reference_image_url) {
      try {
        console.log(`[veo-cinematic] Downloading reference image...`);
        const imgResponse = await fetch(body.reference_image_url);
        if (imgResponse.ok) {
          const contentType = imgResponse.headers.get("content-type") || "image/png";
          imageMimeType = contentType.split(";")[0].trim();
          const imgBuffer = await imgResponse.arrayBuffer();
          // Convert to base64
          const bytes = new Uint8Array(imgBuffer);
          let binary = "";
          for (let j = 0; j < bytes.length; j++) {
            binary += String.fromCharCode(bytes[j]);
          }
          imageBase64 = btoa(binary);
          console.log(`[veo-cinematic] Image downloaded: ${imageMimeType}, ${Math.round(bytes.length / 1024)}KB`);
        } else {
          console.warn(`[veo-cinematic] Failed to download reference image: ${imgResponse.status}`);
        }
      } catch (imgErr) {
        console.warn(`[veo-cinematic] Error downloading reference image:`, imgErr);
      }
    }

    const jobIds: string[] = [];

    for (let i = 0; i < nVariations; i++) {
      console.log(`[veo-cinematic] Creating job ${i + 1}/${nVariations} for campaign ${body.campaign_id}`);

      const instance: any = { prompt: body.prompt };

      // Send image as base64 for image-to-video generation
      if (imageBase64) {
        instance.image = {
          bytesBase64Encoded: imageBase64,
          mimeType: imageMimeType,
        };
      }

      const useVeo31 = !!imageBase64;
      const parameters: any = {
        aspectRatio: aspectRatio,
        sampleCount: 1,
        durationSeconds: duration,
      };
      // generateAudio is only supported by VEO 3.0, not 3.1
      if (!useVeo31) {
        parameters.generateAudio = true;
      }

      const veoPayload: any = {
        instances: [instance],
        parameters,
        // Store metadata for poll job to create campaign_asset
        source_asset_id: body.source_asset_id,
        brand_client_id: brandClientId,
      };

      // Use Fast models for cost optimization ($0.15/s vs $0.40/s)
      const veoModel = useVeo31 ? "veo-3.1-fast-generate-001" : "veo-3.0-fast-generate-001";
      const veoUrl = `https://generativelanguage.googleapis.com/v1beta/models/${veoModel}:predictLongRunning?key=${GOOGLE_API_KEY}`;

      console.log(`[veo-cinematic] Calling VEO3 API (image-to-video: ${!!imageBase64})...`);
      const veoResponse = await fetch(veoUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          instances: veoPayload.instances,
          parameters: veoPayload.parameters,
        }),
      });

      if (!veoResponse.ok) {
        const errText = await veoResponse.text();
        console.error(`[veo-cinematic] VEO3 API error: ${veoResponse.status}`, errText);

        const { data: failedJob } = await supabase
          .from("heygen_jobs")
          .insert({
            influencer_id: influencerId,
            mode: "VEO3_CINEMATIC",
            video_engine: "veo3",
            campaign_id: body.campaign_id,
            status: "failed",
            error_message: `VEO3 API error ${veoResponse.status}: ${errText.substring(0, 500)}`,
            request_payload: veoPayload,
          })
          .select("id")
          .single();

        jobIds.push(failedJob?.id || "error");
        continue;
      }

      const veoResult = await veoResponse.json();
      const operationName = veoResult.name;
      console.log(`[veo-cinematic] Got operation: ${operationName}`);

      const { data: job, error: jobError } = await supabase
        .from("heygen_jobs")
        .insert({
          influencer_id: influencerId,
          mode: "VEO3_CINEMATIC",
          video_engine: "veo3",
          campaign_id: body.campaign_id,
          status: "queued",
          operation_id: operationName,
          request_payload: veoPayload,
          response_payload: veoResult,
        })
        .select("id")
        .single();

      if (jobError) {
        console.error(`[veo-cinematic] Job insert error:`, jobError);
        continue;
      }

      jobIds.push(job.id);
      console.log(`[veo-cinematic] Job created: ${job.id}`);
    }

    return new Response(JSON.stringify({
      success: true,
      job_ids: jobIds,
      message: `${jobIds.length} vídeo(s) cinematográfico(s) em geração`,
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  } catch (error) {
    console.error("[veo-cinematic] Error:", error);
    return new Response(JSON.stringify({
      success: false,
      error: error instanceof Error ? error.message : "Erro desconhecido",
    }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
