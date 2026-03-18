import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// Name to gender mapping
const maleNames = new Set([
  "luca", "leo", "daniel", "lucas", "pedro", "joao", "matheus", "gustavo", "bruno", "rafael",
  "thiago", "andre", "carlos", "marcos", "paulo", "ricardo", "rodrigo", "felipe", "gabriel", "henrique",
  "john", "james", "michael", "david", "chris", "matthew", "andrew", "joshua", "william", "ryan"
]);

const femaleNames = new Set([
  "ana", "sofia", "maria", "julia", "isabela", "carolina", "amanda", "camila", "fernanda", "gabriela",
  "leticia", "mariana", "patricia", "beatriz", "bruna", "larissa", "natalia", "raquel", "renata", "sandra",
  "emma", "olivia", "sophia", "isabella", "emily", "elizabeth", "sarah", "jessica", "ashley", "jennifer"
]);

function inferGender(name: string): "Male" | "Female" | "Unknown" {
  const firstName = name.split(" ")[0].toLowerCase().trim();
  
  if (maleNames.has(firstName)) return "Male";
  if (femaleNames.has(firstName)) return "Female";
  
  // Heuristics for Brazilian names
  if (firstName.endsWith("o") || firstName.endsWith("os")) return "Male";
  if (firstName.endsWith("a") || firstName.endsWith("ia") || firstName.endsWith("ela")) return "Female";
  
  return "Unknown";
}

// Generate profile photo prompt based on influencer data
function generateProfilePrompt(influencer: any, _persona: any): { prompt: string; inferredGender: string } {
  const nicheEnvironments: Record<string, string> = {
    Food: "cozy kitchen, rustic cafe table, food preparation area with warm lighting",
    Fitness: "bright gym with natural light, outdoor park, morning sunlight workout space",
    Parenthood: "warm family living room, cozy home interior, welcoming domestic environment",
    Fashion: "well-lit mirror selfie setup, urban street style backdrop, stylish bedroom",
    Lifestyle: "modern balcony with plants, minimalist workspace, aesthetic coffee shop",
  };

  const environment = nicheEnvironments[influencer.niche] || "natural lifestyle setting";
  
  // Determine gender - use stored value or infer from name
  const gender = influencer.gender !== "Unknown" ? influencer.gender : inferGender(influencer.name);
  const genderPhrase = gender === "Male" 
    ? "male person, masculine features" 
    : gender === "Female" 
      ? "female person, feminine features" 
      : "person";
  
  // Determine language context for ethnicity
  const ethnicityContext = influencer.language === "pt-BR" || influencer.country_focus === "BR"
    ? "Brazilian appearance, naturally diverse heritage"
    : "diverse natural appearance";

  const basePrompt = `Natural lifestyle portrait photo of a real ${genderPhrase}, 
age 25-35 consistent with social media creator,
${ethnicityContext},
casual clothing aligned with ${influencer.niche.toLowerCase()} niche,
${environment},
natural daylight,
smartphone or DSLR look,
Instagram creator aesthetic,
candid expression,
realistic skin texture,
no AI look,
no hyperrealism,
no studio background,
no fantasy,
high quality, photorealistic, authentic human appearance`;

  return { prompt: basePrompt, inferredGender: gender };
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { influencerId } = await req.json();

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const lovableApiKey = Deno.env.get("LOVABLE_API_KEY");

    if (!lovableApiKey) {
      throw new Error("LOVABLE_API_KEY not configured");
    }

    const supabase = createClient(supabaseUrl, supabaseKey);

    // Get influencer data
    const { data: influencer, error: influencerError } = await supabase
      .from("influencers")
      .select("*")
      .eq("id", influencerId)
      .maybeSingle();

    if (influencerError || !influencer) {
      throw new Error("Influencer not found");
    }

    // Get persona if exists
    const { data: persona } = await supabase
      .from("personas")
      .select("*")
      .eq("influencer_id", influencerId)
      .maybeSingle();

    // Generate prompt and resolve gender
    const { prompt, inferredGender } = generateProfilePrompt(influencer, persona);
    
    // Update gender if it was inferred
    if (influencer.gender === "Unknown" && inferredGender !== "Unknown") {
      await supabase
        .from("influencers")
        .update({ gender: inferredGender })
        .eq("id", influencerId);
      
      // Log gender resolution
      await supabase.from("activity_logs").insert({
        influencer_id: influencerId,
        event_type: "PersonaGenerated", // Using existing event type
        message: `Gender resolved to ${inferredGender}`,
        payload: { influencer_handle: influencer.handle, gender: inferredGender },
      });
    }

    console.log(`Generating profile photo for ${influencer.name} (${inferredGender}) with prompt:`, prompt);

    // Call Lovable AI image generation
    const aiResponse = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${lovableApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash-image-preview",
        messages: [
          {
            role: "user",
            content: prompt,
          },
        ],
        modalities: ["image", "text"],
      }),
    });

    if (!aiResponse.ok) {
      const errorText = await aiResponse.text();
      console.error("AI Gateway error:", aiResponse.status, errorText);
      
      // Update status to failed
      await supabase
        .from("influencers")
        .update({
          profile_photo_status: "Failed",
          profile_photo_prompt: prompt,
        })
        .eq("id", influencerId);

      throw new Error(`AI Gateway error: ${aiResponse.status}`);
    }

    const aiData = await aiResponse.json();
    console.log("AI Response received");

    // Extract image URL from response
    const imageData = aiData.choices?.[0]?.message?.images?.[0]?.image_url?.url;

    if (!imageData) {
      console.error("No image in response:", JSON.stringify(aiData));
      
      await supabase
        .from("influencers")
        .update({
          profile_photo_status: "Failed",
          profile_photo_prompt: prompt,
        })
        .eq("id", influencerId);

      throw new Error("No image generated");
    }

    // The image is base64 encoded, we can store it directly or upload to storage
    // For now, we'll store the base64 data URL directly
    await supabase
      .from("influencers")
      .update({
        profile_photo_url: imageData,
        profile_photo_status: "Generated",
        profile_photo_provider: "LovableAI",
        profile_photo_prompt: prompt,
      })
      .eq("id", influencerId);

    // Log activity
    await supabase.from("activity_logs").insert({
      influencer_id: influencerId,
      event_type: "PersonaGenerated", // Using existing event type
      message: "Profile photo generated",
      payload: { provider: "LovableAI" },
    });

    console.log(`Profile photo generated successfully for ${influencer.name}`);

    return new Response(
      JSON.stringify({ 
        success: true, 
        message: "Profile photo generated",
        imageUrl: imageData.substring(0, 100) + "..." // Truncate for response
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error generating profile photo:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
