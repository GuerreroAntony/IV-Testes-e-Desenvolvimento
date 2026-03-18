import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function buildVisualPrompt(item: any, influencer: any): { prompt: string; useReference: boolean } {
  let basePrompt = item.media_prompt || item.topic || "Instagram lifestyle photo";
  const format = item.format || item.type;
  const includesCreatorFace = item.includes_creator_face || 
    format === "SelfiePhoto" || 
    format === "ReelVideo" ||
    basePrompt.toLowerCase().includes("selfie") ||
    basePrompt.toLowerCase().includes("person") ||
    basePrompt.toLowerCase().includes("creator");

  // Check if we have identity reference for face consistency
  const hasIdentityRef = influencer?.identity_reference_url && influencer?.identity_pack_status === "Ready";

  if (includesCreatorFace && hasIdentityRef) {
    // Add identity consistency instructions
    const genderPhrase = influencer.gender === "Male" 
      ? "male person, masculine features" 
      : influencer.gender === "Female" 
        ? "female person, feminine features" 
        : "person";

    const identityDesc = influencer.identity_descriptor || "";
    
    // Build prompt with identity reference
    basePrompt = `${basePrompt}. 
Feature: ${genderPhrase}, ${identityDesc}
Style: Use the same person as the reference photo. Same face identity. Natural variation only (pose, clothes, background).
Quality: High quality, Instagram aesthetic, professional photography, natural lighting.
Avoid: ${influencer.identity_negative_prompt || "different person, cartoon, illustration"}`;

    return { prompt: basePrompt, useReference: true };
  }

  // No face needed - environment/object focused
  if (format === "SelfiePhoto") {
    basePrompt = `Selfie-style photo, first-person perspective, ${basePrompt}`;
  } else if (format === "Story") {
    basePrompt = `Vertical format 9:16 aspect ratio, Instagram story style, ${basePrompt}`;
  } else if (format === "Carousel") {
    basePrompt = `Square format cover image for carousel post, ${basePrompt}`;
  } else if (format === "ReelVideo") {
    basePrompt = `Vertical video thumbnail, dynamic action shot, ${basePrompt}`;
  }

  basePrompt += `, high quality, Instagram aesthetic, professional photography, natural lighting`;
  
  return { prompt: basePrompt, useReference: false };
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { limit = 5 } = await req.json().catch(() => ({}));

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const lovableApiKey = Deno.env.get("LOVABLE_API_KEY");

    if (!lovableApiKey) {
      throw new Error("LOVABLE_API_KEY not configured");
    }

    const supabase = createClient(supabaseUrl, supabaseKey);

    // Find content items needing visual backfill
    const { data: contentItems, error: queryError } = await supabase
      .from("content_items")
      .select(`
        id,
        influencer_id,
        type,
        format,
        topic,
        media_prompt,
        includes_creator_face,
        influencer:influencers(
          id, name, handle, niche, language, gender,
          profile_photo_url, identity_reference_url, identity_pack_status,
          identity_descriptor, identity_seed, identity_negative_prompt
        )
      `)
      .is("visual_asset_url", null)
      .not("media_prompt", "is", null)
      .in("status", ["Draft", "Approved", "Scheduled"])
      .in("visual_status", ["None", "VisualFailed"])
      .limit(limit);

    if (queryError) {
      throw new Error(`Query error: ${queryError.message}`);
    }

    console.log(`Found ${contentItems?.length || 0} items needing visual backfill`);

    if (!contentItems || contentItems.length === 0) {
      return new Response(
        JSON.stringify({ success: true, processed: 0, message: "No items need backfill" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    let processed = 0;
    let failed = 0;

    for (const item of contentItems) {
      try {
        const influencer = item.influencer as any;
        
        // Build the visual prompt with identity reference if needed
        const { prompt, useReference } = buildVisualPrompt(item, influencer);

        console.log(`Processing item ${item.id} for @${influencer?.handle}: useReference=${useReference}`);

        // Prepare messages for AI
        const messages: any[] = [];
        
        if (useReference && influencer?.identity_reference_url) {
          // Use image editing/reference mode
          messages.push({
            role: "user",
            content: [
              { type: "text", text: prompt },
              { 
                type: "image_url", 
                image_url: { url: influencer.identity_reference_url }
              }
            ]
          });
        } else {
          // Standard text-to-image
          messages.push({
            role: "user",
            content: prompt
          });
        }

        // Update content item with visual prompt before generation
        await supabase
          .from("content_items")
          .update({
            visual_prompt: prompt,
            visual_reference_url: useReference ? influencer?.identity_reference_url : null,
            visual_seed: influencer?.identity_seed || null,
            includes_creator_face: useReference,
            visual_status: "VisualGenerating",
          })
          .eq("id", item.id);

        // Generate visual using Lovable AI
        const aiResponse = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${lovableApiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: "google/gemini-2.5-flash-image-preview",
            messages,
            modalities: ["image", "text"],
          }),
        });

        if (!aiResponse.ok) {
          const errorText = await aiResponse.text();
          console.error(`AI error for item ${item.id}:`, errorText);
          
          await supabase
            .from("content_items")
            .update({
              visual_status: "VisualFailed",
              visual_error: `AI Gateway error: ${aiResponse.status}`,
            })
            .eq("id", item.id);

          await supabase.from("activity_logs").insert({
            influencer_id: item.influencer_id,
            event_type: "Error",
            message: `Visual generation failed for content`,
            payload: { content_item_id: item.id, error: errorText.substring(0, 200) },
          });
          
          failed++;
          continue;
        }

        const aiData = await aiResponse.json();
        const imageData = aiData.choices?.[0]?.message?.images?.[0]?.image_url?.url;

        if (!imageData) {
          console.error(`No image in response for item ${item.id}`);
          
          await supabase
            .from("content_items")
            .update({
              visual_status: "VisualFailed",
              visual_error: "No image generated by AI",
            })
            .eq("id", item.id);
          
          failed++;
          continue;
        }

        // Update content item with generated visual
        await supabase
          .from("content_items")
          .update({
            visual_asset_url: imageData,
            visual_status: "VisualGenerated",
            visual_provider: "LovableAI",
            visual_asset_type: "Image",
            approval_status: "AutoApproved",
          })
          .eq("id", item.id);

        // Log activity
        await supabase.from("activity_logs").insert({
          influencer_id: item.influencer_id,
          event_type: "ContentGenerated",
          message: `Visual generated for ${item.type}`,
          payload: { 
            content_item_id: item.id, 
            format: item.format, 
            includes_creator_face: useReference,
            backfill: true 
          },
        });

        processed++;
        console.log(`Visual generated successfully for item ${item.id}`);

        // Small delay between items to avoid rate limits
        await new Promise((resolve) => setTimeout(resolve, 1500));
      } catch (itemError) {
        console.error(`Error processing item ${item.id}:`, itemError);
        
        await supabase
          .from("content_items")
          .update({
            visual_status: "VisualFailed",
            visual_error: itemError instanceof Error ? itemError.message : "Unknown error",
          })
          .eq("id", item.id);
        
        failed++;
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        processed,
        failed,
        message: `Backfilled ${processed} items, ${failed} failed`,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error in visual backfill:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
