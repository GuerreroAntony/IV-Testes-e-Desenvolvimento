import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { image_url, image_base64 } = await req.json();

    if (!image_url && !image_base64) {
      return new Response(JSON.stringify({ error: "image_url or image_base64 required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY not configured");
    }

    // Prepare image data as base64 data URL
    let imageDataUrl: string;
    if (image_base64) {
      imageDataUrl = `data:image/png;base64,${image_base64}`;
    } else {
      const imgRes = await fetch(image_url);
      const imgBuf = await imgRes.arrayBuffer();
      const base64 = btoa(String.fromCharCode(...new Uint8Array(imgBuf)));
      const contentType = imgRes.headers.get("content-type") || "image/png";
      imageDataUrl = `data:${contentType};base64,${base64}`;
    }

    const prompt = `Analyze this character/cartoon/mascot image and extract visual identity details. Return a JSON object with these exact fields (all values in Portuguese BR):

{
  "primary_colors": "main colors of the character",
  "secondary_colors": "secondary/accent colors",
  "species_type": "type of creature/species",
  "body_shape": "body shape description",
  "head_shape": "head shape description",
  "eye_shape": "eye shape and style",
  "style_type": "art style type",
  "outline_type": "outline/linework style",
  "texture_type": "texture and shading style",
  "clothing_description": "what the character is wearing",
  "accessories": "accessories the character has",
  "special_traits": "unique visual traits",
  "proportion_notes": "body proportion notes (e.g. head size relative to body)",
  "rendering_mode_suggestion": "suggested rendering mode from: 2D flat cartoon, 2D premium cartoon, comic book, cel shaded, animated character in real world, cartoon cinematic, storybook illustration"
}

Be descriptive but concise. If a field is not applicable, use empty string. Return ONLY valid JSON, no markdown.`;

    const aiResponse = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          {
            role: "user",
            content: [
              { type: "image_url", image_url: { url: imageDataUrl } },
              { type: "text", text: prompt },
            ],
          },
        ],
        temperature: 0.3,
        max_tokens: 1024,
      }),
    });

    if (!aiResponse.ok) {
      const errorText = await aiResponse.text();
      console.error("AI Gateway error:", aiResponse.status, errorText);

      if (aiResponse.status === 429) {
        return new Response(JSON.stringify({ error: "Rate limit exceeded. Try again later." }), {
          status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (aiResponse.status === 402) {
        return new Response(JSON.stringify({ error: "AI credits exhausted." }), {
          status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      throw new Error(`AI Gateway error: ${aiResponse.status}`);
    }

    const aiData = await aiResponse.json();
    const textContent = aiData?.choices?.[0]?.message?.content || "";

    // Extract JSON from response
    let parsed: Record<string, string> = {};
    try {
      const jsonMatch = textContent.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        parsed = JSON.parse(jsonMatch[0]);
      }
    } catch {
      console.error("Failed to parse AI response:", textContent);
    }

    return new Response(JSON.stringify({ visual_identity: parsed }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Error:", error);
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
