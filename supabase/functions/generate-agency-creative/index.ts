import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

// ========== DIGITAL TWIN IDENTITY PROTOCOL ==========
const MINIMUM_SIMILARITY_SCORE = 0.92;
const MAX_GENERATION_ATTEMPTS = 3;
const supportedImageExts = ['png', 'jpg', 'jpeg', 'webp', 'gif'];

function isSupportedImageFormat(url: string): boolean {
  const ext = url.split('.').pop()?.toLowerCase()?.split('?')[0] || '';
  return supportedImageExts.includes(ext);
}

async function validateSimilarity(
  generatedImageUrl: string,
  anchorUrls: string[],
  apiKey: string
): Promise<{ score: number; reason: string; instantRecognition?: boolean }> {
  if (anchorUrls.length === 0) {
    return { score: 0.95, reason: 'No anchors - skipping' };
  }
  try {
    const messageContent: any[] = [];
    for (const url of anchorUrls) {
      if (url && isSupportedImageFormat(url)) {
        messageContent.push({ type: "image_url", image_url: { url } });
      }
    }
    messageContent.push({ type: "image_url", image_url: { url: generatedImageUrl } });
    messageContent.push({
      type: "text",
      text: `FACIAL IDENTITY VALIDATION - Digital Twin Protocol

You are a forensic identity verification system. The first ${anchorUrls.length} image(s) are ANCHOR/REFERENCE photos.
The LAST image is the GENERATED content that must match.

CRITICAL FEATURES (each 0.0-1.0):
1. face_shape 2. eyes 3. nose 4. lips 5. skin_tone

RESPONSE (JSON only):
{ "overall_score": 0.XX, "instant_recognition": true/false, "verdict": "PASS"/"FAIL", "reason": "..." }

RULES:
- overall_score = average of 5 features
- If instant_recognition FALSE → max 0.88
- PASS if >= 0.92 AND instant_recognition true
Return ONLY valid JSON.`
    });

    const resp = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [{ role: "user", content: messageContent }],
        max_tokens: 500,
        temperature: 0.1
      }),
    });
    if (!resp.ok) return { score: 0, reason: 'API error' };
    const data = await resp.json();
    const content = data.choices?.[0]?.message?.content || '';
    const jsonStr = content.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
    const result = JSON.parse(jsonStr);
    console.log(`[validateSimilarity] Score: ${result.overall_score}, Verdict: ${result.verdict}`);
    return { score: result.overall_score || 0, reason: result.reason || 'Unknown', instantRecognition: result.instant_recognition };
  } catch (e) {
    console.error('[validateSimilarity] Error:', e);
    return { score: 0, reason: 'Validation error' };
  }
}

serve(async (req) => {
  if (req.method === "OPTIONS")
    return new Response(null, { headers: corsHeaders });

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY not configured");

    const {
      brand_client_id,
      objective,
      channel_format,
      description,
      product_offer,
      influencer_id,
      format_metadata,
    } = await req.json();

    if (!brand_client_id || !objective || !channel_format || !description) {
      return new Response(
        JSON.stringify({ error: "brand_client_id, objective, channel_format and description are required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Map UI channel formats to DB-compatible values
    const channelFormatMap: Record<string, string> = {
      "instagram_feed": "feed",
      "instagram_story": "story",
      "instagram_reels": "story",
      "google_ads": "ads",
      "banner_web": "ads",
      "whatsapp_status": "story",
      "linkedin_post": "feed",
      "youtube_thumb": "ads",
      "generic": "generic",
      "post_institucional": "feed",
      "apresentacao": "ads",
      "assinatura_email": "ads",
      "panfleto_a5": "generic",
      "cartao_visita": "generic",
      "papel_timbrado": "generic",
      "cracha": "generic",
    };
    const dbChannelFormat = channelFormatMap[channel_format] || "generic";

    // ---- 1. Check brand credits ----
    const now = new Date();
    const cycleKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    const creditType = "internal_asset";

    const { data: balanceRaw } = await supabase.rpc("get_brand_credit_balance", {
      _brand_client_id: brand_client_id,
      _credit_type: creditType,
      _cycle_key: cycleKey,
    });
    const balance = balanceRaw ?? 0;

    if (balance <= 0) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "INSUFFICIENT_CREDITS",
          message: "Saldo insuficiente de créditos para gerar criativo.",
          balance,
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // ---- 2. Fetch Brand Guide ----
    let brandGuideContext = "";
    const { data: activeGuide } = await supabase
      .from("brand_guides")
      .select("raw_text, extracted_rules_json, tone_profile_json")
      .eq("brand_client_id", brand_client_id)
      .eq("status", "active")
      .maybeSingle();

    if (activeGuide) {
      const parts: string[] = [];
      if (activeGuide.raw_text) parts.push(`Brand Guide Text:\n${activeGuide.raw_text.substring(0, 2000)}`);
      if (activeGuide.tone_profile_json) parts.push(`Tone Profile:\n${JSON.stringify(activeGuide.tone_profile_json)}`);
      if (activeGuide.extracted_rules_json) parts.push(`Brand Rules:\n${JSON.stringify(activeGuide.extracted_rules_json)}`);
      brandGuideContext = parts.join("\n\n");
    }

    // ---- 3. Fetch influencer info + ANCHOR PHOTO ----
    let influencerContext = "";
    let anchorPhotoUrl: string | null = null;
    const validAnchorPhotos: string[] = [];

    if (influencer_id) {
      const { data: influencer } = await supabase
        .from("influencers")
        .select("name, handle, niche, language, anchor_face_url, identity_reference_url, profile_photo_url")
        .eq("id", influencer_id)
        .maybeSingle();
      if (influencer) {
        influencerContext = `\nInfluencer: ${influencer.name} (@${influencer.handle}), Niche: ${influencer.niche || "geral"}, Language: ${influencer.language || "pt-BR"}.`;
        // Resolve anchor photo
        anchorPhotoUrl = influencer.anchor_face_url || influencer.identity_reference_url || influencer.profile_photo_url;
        if (anchorPhotoUrl && isSupportedImageFormat(anchorPhotoUrl)) {
          validAnchorPhotos.push(anchorPhotoUrl);
        }
      }
    }

    // ---- 4. Generate caption ----
    const textSystemPrompt = `You are a creative copywriter for a Brazilian digital agency. Generate concise, engaging social media captions in Portuguese (Brazilian). Always include relevant emojis and a call to action. Respond ONLY with the caption text, no extra commentary.`;
    const objectiveLabel: Record<string, string> = {
      ads: "publicidade / anúncio",
      social: "redes sociais",
      institucional: "comunicação institucional",
    };
    const textUserPrompt = `Objective: ${objectiveLabel[objective] || objective}
Creative Description: ${description}
Product/Offer: ${product_offer || "N/A"}
${influencerContext}
${brandGuideContext ? `\n--- Brand Guidelines ---\n${brandGuideContext}` : ""}

Write a caption for this creative.`;

    const textResponse = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${LOVABLE_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: textSystemPrompt },
          { role: "user", content: textUserPrompt },
        ],
      }),
    });

    if (!textResponse.ok) {
      const t = await textResponse.text();
      console.error("Text generation error:", textResponse.status, t);
      throw new Error(`Text generation failed: ${textResponse.status}`);
    }

    const textData = await textResponse.json();
    const captionText = textData.choices?.[0]?.message?.content || "Criativo gerado pela Agência";

    // ---- 5. Generate image with identity validation ----
    const aspectHint = format_metadata?.aspect || (() => {
      const fallback: Record<string, string> = {
        "instagram_feed": "1:1",
        "instagram_story": "9:16",
        "google_ads": "16:9",
        "generic": "1:1",
      };
      return fallback[channel_format] || "1:1";
    })();
    const dimensionsHint = format_metadata?.dimensions || "";

    const baseImagePrompt = `ABSOLUTE RULES:
- Do NOT include any text, words, letters, logos, watermarks, or typography in the image.
- Do NOT include any UI elements, app interfaces, buttons, or frames.
- Output ONLY a clean, professional photograph or illustration.

Create a professional ${aspectHint} aspect ratio creative image.
Description: ${description}
${product_offer ? `Product/Offer context (do NOT write this text on the image): ${product_offer}` : ""}
${anchorPhotoUrl ? `CRITICAL: The reference photo shows the EXACT influencer who must appear in this image. Reproduce their EXACT facial features, identity, and likeness. Match face shape, eye shape/color, nose structure, lip shape, skin tone EXACTLY.` : (influencerContext ? `Feature this person: ${influencerContext}` : "")}
Style: modern, clean, visually striking, high-end commercial photography aesthetic.
${dimensionsHint ? `Target dimensions: ${dimensionsHint}.` : ""}
Ultra high resolution.`;

    let finalBase64Image: string | null = null;

    if (validAnchorPhotos.length > 0) {
      // Identity-validated generation with retries
      let attempts = 0;
      let lastScore = 0;

      while (attempts < MAX_GENERATION_ATTEMPTS) {
        attempts++;
        console.log(`[Identity] Attempt ${attempts}/${MAX_GENERATION_ATTEMPTS}`);

        let currentPrompt = baseImagePrompt;
        if (attempts > 1) {
          currentPrompt = `CRITICAL: Previous attempt failed identity validation (score: ${lastScore.toFixed(2)}).
You MUST match the EXACT facial features from the reference anchor photo.
DO NOT use generic faces.

${baseImagePrompt}`;
        }

        // Build multimodal content: anchor photo + prompt
        const imageContent: any[] = [
          { type: "image_url", image_url: { url: anchorPhotoUrl! } },
          { type: "text", text: currentPrompt }
        ];

        const imageResponse = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
          method: "POST",
          headers: { Authorization: `Bearer ${LOVABLE_API_KEY}`, "Content-Type": "application/json" },
          body: JSON.stringify({
            model: "google/gemini-3-pro-image-preview",
            messages: [{ role: "user", content: imageContent }],
            modalities: ["image", "text"],
          }),
        });

        if (!imageResponse.ok) {
          const t = await imageResponse.text();
          console.error("Image generation error:", imageResponse.status, t);
          continue;
        }

        const imageData = await imageResponse.json();
        const b64 = imageData.choices?.[0]?.message?.images?.[0]?.image_url?.url;
        if (!b64) { console.warn("No image returned"); continue; }

        // Validate face similarity
        const validation = await validateSimilarity(b64, validAnchorPhotos, LOVABLE_API_KEY);
        lastScore = validation.score;

        if (validation.score >= MINIMUM_SIMILARITY_SCORE) {
          console.log(`[Identity] ✓ PASSED score ${validation.score.toFixed(2)} on attempt ${attempts}`);
          finalBase64Image = b64;
          break;
        }
        console.warn(`[Identity] ✗ FAILED score ${validation.score.toFixed(2)}: ${validation.reason}`);
      }

      // Fallback: use last image even if validation failed
      if (!finalBase64Image) {
        console.warn(`[Identity] All attempts failed. Generating final fallback.`);
        const fallbackContent: any[] = [
          { type: "image_url", image_url: { url: anchorPhotoUrl! } },
          { type: "text", text: baseImagePrompt }
        ];
        const fallbackResp = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
          method: "POST",
          headers: { Authorization: `Bearer ${LOVABLE_API_KEY}`, "Content-Type": "application/json" },
          body: JSON.stringify({
            model: "google/gemini-3-pro-image-preview",
            messages: [{ role: "user", content: fallbackContent }],
            modalities: ["image", "text"],
          }),
        });
        if (fallbackResp.ok) {
          const fd = await fallbackResp.json();
          finalBase64Image = fd.choices?.[0]?.message?.images?.[0]?.image_url?.url || null;
        }
      }
    } else {
      // No influencer selected or no anchor — standard generation
      const imageResponse = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
        method: "POST",
        headers: { Authorization: `Bearer ${LOVABLE_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "google/gemini-2.5-flash-image",
          messages: [{ role: "user", content: baseImagePrompt }],
          modalities: ["image", "text"],
        }),
      });

      if (!imageResponse.ok) {
        const t = await imageResponse.text();
        console.error("Image generation error:", imageResponse.status, t);
        throw new Error(`Image generation failed: ${imageResponse.status}`);
      }

      const imageData = await imageResponse.json();
      finalBase64Image = imageData.choices?.[0]?.message?.images?.[0]?.image_url?.url || null;
    }

    if (!finalBase64Image) {
      throw new Error("No image generated after all attempts");
    }

    // ---- 6. Upload image to storage ----
    const base64Data = finalBase64Image.replace(/^data:image\/\w+;base64,/, "");
    const imageBytes = Uint8Array.from(atob(base64Data), (c) => c.charCodeAt(0));
    const storagePath = `${brand_client_id}/agency-${Date.now()}-${Math.random().toString(36).slice(2)}.png`;

    const { error: uploadError } = await supabase.storage
      .from("brand-assets")
      .upload(storagePath, imageBytes, { contentType: "image/png" });

    if (uploadError) {
      console.error("Upload error:", uploadError);
      throw new Error(`Storage upload failed: ${uploadError.message}`);
    }

    const { data: urlData } = supabase.storage
      .from("brand-assets")
      .getPublicUrl(storagePath);
    const fileUrl = urlData.publicUrl;

    // ---- 7. Save to creative_assets ----
    const { data: asset, error: assetError } = await supabase
      .from("creative_assets")
      .insert({
        brand_client_id,
        scope: "brand",
        asset_type: "image",
        channel_format: dbChannelFormat,
        source: "agency_module",
        status: "preview",
        title: `${objective} — ${channel_format}`,
        tags: [objective, channel_format].filter(Boolean),
        semantic_summary: captionText.substring(0, 500),
        file_url: fileUrl,
        influencer_id: influencer_id || null,
        metadata_json: {
          objective,
          product_offer,
          description,
          aspect: format_metadata?.aspect || null,
          dimensions: format_metadata?.dimensions || null,
          generated_at: now.toISOString(),
        },
      })
      .select("id")
      .single();

    if (assetError) {
      console.error("Asset insert error:", assetError);
      throw new Error(`Asset insert failed: ${assetError.message}`);
    }

    return new Response(
      JSON.stringify({
        success: true,
        asset_id: asset.id,
        file_url: fileUrl,
        caption: captionText,
        credits_remaining: balance,
        status: "preview",
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("generate-agency-creative error:", error);
    const msg = error instanceof Error ? error.message : "Unknown error";
    return new Response(
      JSON.stringify({ error: msg }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
