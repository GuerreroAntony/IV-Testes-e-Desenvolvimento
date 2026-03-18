import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const NICHE_ENVIRONMENTS: Record<string, string> = {
  Food: "cozy kitchen with warm lighting, rustic wooden counter, cooking utensils visible",
  Fitness: "bright gym with natural light, modern equipment in background",
  Parenthood: "warm family living room, cozy home interior",
  Fashion: "well-lit urban setting, stylish minimalist backdrop",
  Lifestyle: "modern apartment balcony, aesthetic coffee shop",
  Beauty: "vanity mirror with soft ring light, clean beauty workspace",
  Travel: "scenic outdoor location, natural landscape backdrop",
  Tech: "modern home office, monitors and gadgets subtly visible",
  Education: "library or study with books, warm academic setting",
  Business: "modern coworking space, professional but casual",
  Finance: "sleek home office, clean desk setup",
  Gaming: "gaming setup with ambient LED lighting, monitors visible",
  Humor: "casual everyday setting, bright and friendly atmosphere",
  Wellness: "serene meditation space, plants, natural light",
  Pets: "cozy home with pet-friendly environment",
  Religion: "peaceful setting, warm natural light, serene atmosphere",
  DIY: "home workshop or garage, tools organized on pegboard, workbench with projects, casual work clothes",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { influencerId } = await req.json();

    if (!influencerId) {
      return new Response(
        JSON.stringify({ error: "influencerId is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const lovableApiKey = Deno.env.get("LOVABLE_API_KEY");

    if (!lovableApiKey) {
      return new Response(
        JSON.stringify({ error: "AI service not configured" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabase = createClient(supabaseUrl, supabaseKey);

    // Get influencer data
    const { data: influencer, error: infError } = await supabase
      .from("influencers")
      .select("*")
      .eq("id", influencerId)
      .maybeSingle();

    if (infError || !influencer) {
      return new Response(
        JSON.stringify({ error: "Influencer not found" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Get persona
    const { data: persona } = await supabase
      .from("personas")
      .select("*")
      .eq("influencer_id", influencerId)
      .maybeSingle();

    // Build a rich prompt from persona + influencer data
    const gender = influencer.gender || "Unknown";
    const genderPhrase = gender === "Male"
      ? "male person, masculine features"
      : gender === "Female"
        ? "female person, feminine features"
        : "person";

    const environment = NICHE_ENVIRONMENTS[influencer.niche] || "natural lifestyle setting";

    const ethnicityContext = influencer.language === "pt-BR"
      ? "Brazilian appearance, naturally diverse heritage"
      : "diverse natural appearance";

    // Extract persona details for richer prompts
    const personaBio = persona?.bio || influencer.user_description || "";
    const visualGuidelines = persona?.visual_guidelines || "";
    const personalityTraits = persona?.personality || "";

    // Age range from user_description or default
    let ageRange = "25-35";
    const ageMatch = (personaBio + " " + influencer.user_description).match(/(\d{2})\s*(a|e|to|-)\s*(\d{2})\s*anos/i);
    if (ageMatch) {
      ageRange = `${ageMatch[1]}-${ageMatch[3]}`;
    }

    const prompt = `ABSOLUTE RULES:
- Output ONLY a clean, photorealistic portrait photo
- NO text, NO watermarks, NO logos, NO frames, NO UI elements
- NO fantasy, NO illustration, NO cartoon, NO anime
- This must look like a REAL photograph taken with a smartphone or DSLR
- DO NOT force aprons, uniforms or costumes unless explicitly stated in the visual guidelines

Generate a natural, authentic portrait photo of a real ${genderPhrase}, 
age ${ageRange}, ${ethnicityContext}.

${visualGuidelines ? `VISUAL IDENTITY: ${visualGuidelines}` : ""}
${personalityTraits ? `PERSONALITY (reflect in expression/posture): ${personalityTraits}` : ""}
${personaBio ? `CHARACTER CONTEXT: ${personaBio.substring(0, 500)}` : ""}

Setting: ${environment}
Style: Natural daylight, smartphone/DSLR quality, Instagram creator aesthetic, candid but confident expression
Technical: Realistic skin texture, natural lighting, no heavy filters, high quality, photorealistic, authentic human appearance
Framing: Medium shot (chest up), face clearly visible, slight smile, looking at camera, hands may hold props relevant to their niche
Clothing: Casual everyday clothes appropriate for the niche (e.g. basic t-shirt, jeans), avoid forced costumes or accessories

This is the ANCHOR PHOTO - it will be used as the reference for facial consistency in all future content. 
Make the face distinctive and memorable. Background elements and props are OK but the face must be the focal point.`;

    console.log(`[generate-anchor-photo] Generating for ${influencer.name} (${gender}), niche: ${influencer.niche}`);

    const aiResponse = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${lovableApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash-image",
        messages: [{ role: "user", content: prompt }],
        modalities: ["image", "text"],
      }),
    });

    if (!aiResponse.ok) {
      const errorText = await aiResponse.text();
      console.error("[generate-anchor-photo] AI error:", aiResponse.status, errorText);

      if (aiResponse.status === 429) {
        return new Response(
          JSON.stringify({ error: "Rate limit exceeded. Please try again later." }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      if (aiResponse.status === 402) {
        return new Response(
          JSON.stringify({ error: "AI credits exhausted." }),
          { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      return new Response(
        JSON.stringify({ error: "Failed to generate photo" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const aiData = await aiResponse.json();
    const base64Image = aiData.choices?.[0]?.message?.images?.[0]?.image_url?.url;

    if (!base64Image) {
      console.error("[generate-anchor-photo] No image in response");
      return new Response(
        JSON.stringify({ error: "No image generated" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Convert base64 to file and upload to storage
    const base64Data = base64Image.replace(/^data:image\/\w+;base64,/, "");
    const imageBytes = Uint8Array.from(atob(base64Data), (c) => c.charCodeAt(0));

    const fileName = `identity-packs/${influencerId}/anchor-ai-${Date.now()}.png`;
    const { error: uploadError } = await supabase.storage
      .from("visual-assets")
      .upload(fileName, imageBytes, {
        contentType: "image/png",
        upsert: true,
      });

    if (uploadError) {
      console.error("[generate-anchor-photo] Upload error:", uploadError);
      return new Response(
        JSON.stringify({ error: "Failed to upload generated photo" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { data: publicUrlData } = supabase.storage
      .from("visual-assets")
      .getPublicUrl(fileName);

    const anchorUrl = publicUrlData.publicUrl;

    // Update influencer with anchor photo
    await supabase
      .from("influencers")
      .update({
        anchor_face_url: anchorUrl,
        identity_reference_url: anchorUrl,
        profile_photo_url: anchorUrl,
        profile_photo_status: "Generated",
      })
      .eq("id", influencerId);

    // Log activity
    await supabase.from("activity_logs").insert({
      influencer_id: influencerId,
      event_type: "PersonaGenerated" as const,
      message: `Foto âncora gerada por IA para ${influencer.name}`,
      payload: { provider: "LovableAI", method: "generate-anchor-photo" },
    });

    console.log(`[generate-anchor-photo] Success for ${influencer.name}: ${anchorUrl}`);

    return new Response(
      JSON.stringify({ success: true, image_url: anchorUrl }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("[generate-anchor-photo] Error:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
