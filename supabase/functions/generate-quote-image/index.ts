import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY')!;

// ========== DIGITAL TWIN IDENTITY PROTOCOL ==========
const MINIMUM_SIMILARITY_SCORE = 0.92;
const MAX_GENERATION_ATTEMPTS = 3;
const supportedExtensions = ['png', 'jpg', 'jpeg', 'webp', 'gif'];

function isSupportedImageFormat(url: string): boolean {
  const ext = url.split('.').pop()?.toLowerCase()?.split('?')[0] || '';
  return supportedExtensions.includes(ext);
}

async function validateSimilarity(
  generatedImageUrl: string,
  anchorUrls: string[]
): Promise<{ score: number; reason: string; featureScores?: Record<string, number>; instantRecognition?: boolean }> {
  if (anchorUrls.length === 0) {
    return { score: 0.95, reason: 'No anchors provided - skipping validation' };
  }

  try {
    const messageContent: any[] = [];
    for (const anchorUrl of anchorUrls) {
      if (anchorUrl && isSupportedImageFormat(anchorUrl)) {
        messageContent.push({ type: "image_url", image_url: { url: anchorUrl } });
      }
    }
    messageContent.push({ type: "image_url", image_url: { url: generatedImageUrl } });
    messageContent.push({
      type: "text",
      text: `FACIAL IDENTITY VALIDATION - Digital Twin Protocol

You are a forensic identity verification system. The first ${anchorUrls.length} image(s) are ANCHOR/REFERENCE photos of the influencer(s).
The LAST image is the GENERATED content that must match.

CRITICAL FEATURES TO MATCH (each scored 0.0-1.0):
1. face_shape: Overall face contour and bone structure
2. eyes: Eye shape, size, color, and spacing
3. nose: Nose shape, bridge, and tip
4. lips: Lip shape, fullness, and proportions
5. skin_tone: Skin color and texture

RESPONSE FORMAT (JSON only):
{
  "overall_score": 0.XX,
  "instant_recognition": true/false,
  "feature_scores": { "face_shape": 0.XX, "eyes": 0.XX, "nose": 0.XX, "lips": 0.XX, "skin_tone": 0.XX },
  "verdict": "PASS" or "FAIL",
  "reason": "Brief explanation"
}

RULES:
- overall_score = average of all 5 feature scores
- instant_recognition: Would someone who knows the person immediately recognize them?
- If instant_recognition is FALSE, overall_score CANNOT exceed 0.88
- If any single feature < 0.85, overall_score CANNOT exceed 0.90
- PASS if overall_score >= 0.92 AND instant_recognition = true
- FAIL otherwise

Return ONLY valid JSON, no markdown.`
    });

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${LOVABLE_API_KEY}`,
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [{ role: "user", content: messageContent }],
        max_tokens: 500,
        temperature: 0.1
      }),
    });

    if (!response.ok) {
      console.error('[validateSimilarity] API error:', response.statusText);
      return { score: 0, reason: 'Validation API error' };
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content || '';
    const jsonStr = content.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
    const result = JSON.parse(jsonStr);
    
    console.log(`[validateSimilarity] Score: ${result.overall_score}, Recognition: ${result.instant_recognition}, Verdict: ${result.verdict}`);
    return {
      score: result.overall_score || 0,
      reason: result.reason || result.verdict || 'Unknown',
      featureScores: result.feature_scores || {},
      instantRecognition: result.instant_recognition
    };
  } catch (error) {
    console.error('[validateSimilarity] Error:', error);
    return { score: 0, reason: 'Validation error' };
  }
}

// ========== IMAGE GENERATION WITH RETRY ==========

async function callAIGeneration(
  msgContent: any[],
  model = "google/gemini-3-pro-image-preview"
): Promise<{ ok: boolean; status: number; imageData: string | null }> {
  const resp = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${LOVABLE_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      messages: [{ role: "user", content: msgContent }],
      modalities: ["image", "text"],
    }),
  });

  if (!resp.ok) {
    const errorText = await resp.text();
    console.error(`AI gateway HTTP error: ${resp.status}`, errorText);
    return { ok: false, status: resp.status, imageData: null };
  }

  const result = await resp.json();
  const choiceError = result.choices?.[0]?.error;
  if (choiceError) {
    console.error("AI returned embedded error:", JSON.stringify(choiceError).slice(0, 300));
    return { ok: false, status: choiceError.code || 500, imageData: null };
  }

  const img = result.choices?.[0]?.message?.images?.[0]?.image_url?.url;
  return { ok: !!img, status: 200, imageData: img };
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const {
      quote_id,
      lead_name,
      plan_name,
      total_monthly,
      influencer_names,
      influencer_photos,
      brand_images,
      extra_negotiations,
      deliverables,
      custom_art_prompt,
      // NEW: structured influencer data for correct count
      influencers_data,
    } = await req.json();

    if (!quote_id) {
      return new Response(JSON.stringify({ error: "quote_id is required" }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    // Build influencer info from structured data or legacy fields
    const influencersInfo: Array<{ name: string; photo: string | null; fromBase: boolean }> = [];
    if (influencers_data && influencers_data.length > 0) {
      for (const inf of influencers_data) {
        influencersInfo.push({
          name: inf.name || 'Influenciador',
          photo: inf.photo || null,
          fromBase: !!inf.photo,
        });
      }
    } else {
      // Legacy fallback
      const names = influencer_names || [];
      const photos = influencer_photos || [];
      for (let i = 0; i < Math.max(names.length, photos.length, 1); i++) {
        influencersInfo.push({
          name: names[i] || 'Influenciador',
          photo: photos[i] || null,
          fromBase: !!photos[i],
        });
      }
    }

    const totalInfluencerCount = influencersInfo.length;
    const influencerList = influencersInfo.map(i => i.name).join(', ');
    const knownPhotos = influencersInfo.filter(i => i.photo).map(i => i.photo!);
    const genericCount = influencersInfo.filter(i => !i.photo).length;
    const genericNames = influencersInfo.filter(i => !i.photo).map(i => i.name);
    
    const hasRealPhotos = knownPhotos.length > 0;
    const hasBrandImages = (brand_images || []).filter(Boolean).length > 0;
    const hasCustomPrompt = custom_art_prompt && custom_art_prompt.trim().length > 0;

    // Collect valid anchor photos for identity validation
    const validAnchorPhotos: string[] = knownPhotos
      .filter((url: string) => url && isSupportedImageFormat(url));

    // Build the prompt
    let prompt: string;

    if (hasCustomPrompt) {
      const genericInstruction = genericCount > 0 
        ? `\n- IMPORTANT: The image must show EXACTLY ${totalInfluencerCount} influencer(s) total. ${knownPhotos.length > 0 ? `${knownPhotos.length} must match the reference photos EXACTLY.` : ''} ${genericCount > 0 ? `${genericCount} additional influencer(s) should be attractive, stylish, diverse virtual influencer(s) with unique faces — DO NOT copy the faces from reference photos for these generic ones. They should look like different people but equally premium and aspirational.` : ''}` 
        : '';

      prompt = `Create a HIGH-END, CINEMATIC commercial proposal image in vertical A4 proportion (portrait, 210×297mm feel).

USER'S CREATIVE VISION: ${custom_art_prompt.trim()}

REQUIREMENTS:
- Follow the user's creative vision above as the PRIMARY direction for the image
- The image must feel like a premium agency proposal / luxury brand campaign
- Use cinematic lighting, dramatic shadows, and rich depth of field
- Photorealistic, 8K quality
- MUST SHOW EXACTLY ${totalInfluencerCount} PEOPLE in the image${genericInstruction}
${hasRealPhotos ? `- COMPOSITION RULE: Place ALL ${totalInfluencerCount} influencer(s) in the UPPER PORTION of the image (top 40-50%), with their FACES clearly visible, well-lit, and prominent — like a movie poster headshot. Their faces are the hero element. They are: ${influencerList}
- CRITICAL: For the influencer(s) with reference photos, reproduce their EXACT faces, features, and likeness. Match face shape, eye shape/color, nose structure, lip shape, and skin tone EXACTLY.` : ''}
${hasBrandImages ? `- CRITICAL: Reproduce the brand elements from the reference images EXACTLY as they appear — logos must match the exact design, products must match exact shape/color/packaging. Do NOT reimagine or approximate these elements.` : ''}

CRITICAL: NO TEXT, NO WORDS, NO LETTERS, NO NUMBERS anywhere in the image. Pure visual art only. No UI elements, no buttons, no cards, no watermarks.`;
    } else {
      let influencerSection = '';
      const genericNote = genericCount > 0 
        ? `\n- IMPORTANT: ${genericCount} of the ${totalInfluencerCount} influencer(s) do NOT have reference photos. For these, generate attractive, stylish, diverse virtual influencer(s) with UNIQUE faces that look different from the referenced ones but equally premium and aspirational.` 
        : '';

      if (hasRealPhotos) {
        influencerSection = `- TOP OF IMAGE (upper 40-50%): Feature EXACTLY ${totalInfluencerCount} people. The ones with reference photos must have their EXACT faces reproduced as the HERO ELEMENT — large, sharp, well-lit, and unmistakably recognizable. Frame them like a premium movie poster headshot or magazine cover close-up. Use dramatic rim lighting and cinematic depth of field.
- CRITICAL: For known influencers, reproduce their EXACT facial features, identity, and likeness. Match face shape, eye shape/color, nose structure, lip shape, skin tone EXACTLY. The faces must be the FIRST thing the viewer sees — prominent, aspirational, celebrity-quality. ${totalInfluencerCount} ambassador(s): ${influencerList}${genericNote}`;
      } else {
        influencerSection = `- TOP OF IMAGE (upper 40-50%): Show EXACTLY ${totalInfluencerCount} stylish, diverse virtual influencer(s) (${influencerList || 'digital influencers'}) with their FACES as the hero element — large, sharp, well-lit close-ups like a luxury magazine cover. Use dramatic cinematic lighting and depth of field. Each person must have a UNIQUE, DISTINCT face.`;
      }

      prompt = `Create a CINEMATIC, high-end agency proposal hero image in vertical A4 proportion (portrait, 210×297mm feel). 

VISUAL CONCEPT: Premium digital marketing agency aesthetic. Think luxury fashion editorial meets tech startup pitch deck. Deep dark gradient background (dark navy to black) with subtle golden/amber light accents and lens flares.

COMPOSITION:
${influencerSection}
- MIDDLE/LOWER AREA: ${hasBrandImages ? 'CRITICAL: Reproduce the brand elements from the reference images EXACTLY — logos, products, and brand assets must match precisely, not be approximated or reimagined.' : 'Subtle holographic/digital elements suggesting AI and technology'}
- BOTTOM: Clean space for text overlay

MOOD: Aspirational, premium, exclusive. Like the cover of a luxury magazine or a Netflix show poster.
COLOR PALETTE: Deep navy (#0a0f1c), rich gold (#d4a574), soft white highlights, subtle purple undertones
STYLE: Photorealistic, 8K quality, cinematic lighting with dramatic shadows and rim lighting

CRITICAL: THE IMAGE MUST CONTAIN EXACTLY ${totalInfluencerCount} PEOPLE. NO MORE, NO LESS.
CRITICAL: NO TEXT, NO WORDS, NO LETTERS, NO NUMBERS anywhere in the image. Pure visual art only. No UI elements, no buttons, no cards.`;
    }

    // Build messages with images
    const content: any[] = [{ type: "text", text: prompt }];

    // Add influencer anchor photos as references (highest priority)
    // Add known influencer anchor photos as references (highest priority)
    for (const photoUrl of knownPhotos) {
      if (!photoUrl) continue;
      if (!isSupportedImageFormat(photoUrl)) continue;
      content.push({ type: "image_url", image_url: { url: photoUrl } });
    }

    // Add brand images as MANDATORY references
    for (const imageUrl of (brand_images || [])) {
      if (!imageUrl) continue;
      if (!isSupportedImageFormat(imageUrl)) continue;
      content.push({ type: "image_url", image_url: { url: imageUrl } });
    }

    if (hasRealPhotos) {
      content[0].text += `\n\nREFERENCE PHOTOS OF THE KNOWN INFLUENCERS: The people in these ${knownPhotos.length} photo(s) ARE specific influencers that must be reproduced EXACTLY. The remaining ${genericCount} influencer(s) should be DIFFERENT attractive people — do NOT clone the reference faces for them.`;
    }
    if (hasBrandImages) {
      content[0].text += `\n\nBRAND REFERENCE IMAGES: These are the brand's visual assets (logo, products, references). You MUST reproduce them EXACTLY as they appear — same design, same colors, same proportions. Do NOT approximate or reimagine these assets.`;
    }

    const totalRefImages = knownPhotos.length + (brand_images || []).filter(Boolean).length;
    console.log(`Generating quote image for quote ${quote_id}: ${totalInfluencerCount} total influencers (${knownPhotos.length} known, ${genericCount} generic), ${totalRefImages} ref images`);

    // ========== GENERATION WITH IDENTITY VALIDATION ==========
    let finalImageData: string | null = null;

    if (validAnchorPhotos.length > 0) {
      // Use retry loop with Digital Twin validation
      let attempts = 0;
      let lastScore = 0;

      while (attempts < MAX_GENERATION_ATTEMPTS) {
        attempts++;
        console.log(`[Identity] Attempt ${attempts}/${MAX_GENERATION_ATTEMPTS}`);

        // On retries, strengthen identity enforcement
        if (attempts > 1) {
          content[0].text = `CRITICAL: Previous attempt failed identity validation (score: ${lastScore.toFixed(2)}). 
You MUST match the EXACT facial features from the reference anchor photos.
DO NOT use generic faces. Match: face shape, eye shape/color, nose structure, lip shape, skin tone EXACTLY.

${prompt}`;
          if (hasRealPhotos) {
            content[0].text += `\n\nREFERENCE PHOTOS OF THE INFLUENCERS: Reproduce EXACT faces from these photos.`;
          }
          if (hasBrandImages) {
            content[0].text += `\n\nBRAND REFERENCE IMAGES: Reproduce EXACTLY as shown.`;
          }
        }

        const aiCall = await callAIGeneration(content);

        if (!aiCall.ok) {
          console.warn(`[Identity] Generation failed on attempt ${attempts}: status ${aiCall.status}`);
          if (aiCall.status === 429 || aiCall.status === 402) {
            return new Response(JSON.stringify({ error: aiCall.status === 429 ? "Rate limit exceeded" : "Payment required" }), {
              status: aiCall.status, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            });
          }
          continue;
        }

        // Validate face similarity
        const validation = await validateSimilarity(aiCall.imageData!, validAnchorPhotos);
        lastScore = validation.score;

        if (validation.score >= MINIMUM_SIMILARITY_SCORE) {
          console.log(`[Identity] ✓ PASSED with score ${validation.score.toFixed(2)} on attempt ${attempts}`);
          finalImageData = aiCall.imageData!;
          break;
        }

        console.warn(`[Identity] ✗ FAILED with score ${validation.score.toFixed(2)}: ${validation.reason}`);
      }

      // If all validated attempts failed, use last generated image with warning
      if (!finalImageData) {
        console.warn(`[Identity] All ${MAX_GENERATION_ATTEMPTS} attempts failed validation (best score: ${lastScore.toFixed(2)}). Using last generated image.`);
        // Try one final generation without validation as fallback
        const fallbackCall = await callAIGeneration(content);
        if (fallbackCall.ok) {
          finalImageData = fallbackCall.imageData!;
        }
      }
    } else {
      // No anchor photos — standard generation without validation
      let aiCall = await callAIGeneration(content);

      // Fallback: retry without reference images
      if (!aiCall.ok && totalRefImages > 0) {
        console.log("Retrying without reference images...");
        let cleanPrompt = prompt;
        cleanPrompt = cleanPrompt.replace(/\n\nREFERENCE PHOTOS OF THE INFLUENCERS:.*$/s, '');
        cleanPrompt = cleanPrompt.replace(/\n\nBRAND REFERENCE IMAGES:.*$/s, '');
        aiCall = await callAIGeneration([{ type: "text", text: cleanPrompt }]);
      }

      // Fallback: flash model
      if (!aiCall.ok) {
        console.log("Retrying with flash model...");
        let cleanPrompt = prompt.replace(/\n\nREFERENCE PHOTOS OF THE INFLUENCERS:.*$/s, '').replace(/\n\nBRAND REFERENCE IMAGES:.*$/s, '');
        if (cleanPrompt.length > 2000) cleanPrompt = cleanPrompt.slice(0, 2000);
        aiCall = await callAIGeneration([{ type: "text", text: cleanPrompt }], "google/gemini-2.5-flash-image");
      }

      if (!aiCall.ok) {
        if (aiCall.status === 429) {
          return new Response(JSON.stringify({ error: "Rate limit exceeded" }), {
            status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }
        if (aiCall.status === 402) {
          return new Response(JSON.stringify({ error: "Payment required" }), {
            status: 402, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }
        return new Response(JSON.stringify({ error: "AI generation failed" }), {
          status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      finalImageData = aiCall.imageData!;
    }

    if (!finalImageData) {
      return new Response(JSON.stringify({ error: "AI generation failed after all attempts" }), {
        status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Upload base64 image to storage
    const base64Data = finalImageData.replace(/^data:image\/\w+;base64,/, '');
    const imageBytes = Uint8Array.from(atob(base64Data), c => c.charCodeAt(0));
    const storagePath = `quote-images/${quote_id}.png`;

    const { error: uploadError } = await supabaseAdmin.storage
      .from("campaign-assets")
      .upload(storagePath, imageBytes, {
        contentType: 'image/png',
        upsert: true,
      });

    if (uploadError) {
      console.error("Storage upload error:", uploadError);
      return new Response(JSON.stringify({ error: "Failed to store image" }), {
        status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { data: publicUrlData } = supabaseAdmin.storage
      .from("campaign-assets")
      .getPublicUrl(storagePath);

    // Append cache-busting timestamp to URL so browser and polling detect changes
    const imageUrl = `${publicUrlData.publicUrl}?v=${Date.now()}`;

    await supabaseAdmin
      .from("crm_quotes")
      .update({
        ai_quote_image_url: imageUrl,
        ai_quote_image_prompt: prompt,
      })
      .eq("id", quote_id);

    console.log(`Quote image generated and saved: ${imageUrl}`);

    return new Response(JSON.stringify({ image_url: imageUrl }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error("generate-quote-image error:", error);
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
