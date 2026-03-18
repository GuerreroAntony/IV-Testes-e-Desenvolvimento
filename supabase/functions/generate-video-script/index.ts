/**
 * GENERATE VIDEO SCRIPT
 * =====================
 * 
 * Reescreve texto de conteúdo existente em formato de script de vídeo curto.
 * POST /generate-video-script
 * 
 * Body: {
 *   content_item_id?: string,     // Get text from content item
 *   source_text?: string,         // Or provide text directly
 *   target_seconds: number,       // 15, 30, 45, 60
 *   objective?: string,           // "venda", "autoridade", "convite", "educacional"
 *   influencer_id: string,        // For context (name, niche)
 *   briefing?: string,            // For campaign flow (generate from scratch)
 * }
 */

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

  try {
    const body = await req.json();
    const { content_item_id, source_text, target_seconds = 30, objective, influencer_id, briefing } = body;

    if (!influencer_id) {
      return new Response(
        JSON.stringify({ success: false, error: "influencer_id is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Get influencer context (bio lives in personas table, not influencers)
    const { data: influencer } = await supabase
      .from("influencers")
      .select("name, handle, niche, personas(bio)")
      .eq("id", influencer_id)
      .single();

    // Extract bio from joined persona
    const personaBio = influencer?.personas?.[0]?.bio || null;

    if (!influencer) {
      return new Response(
        JSON.stringify({ success: false, error: "Influencer not found" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Get source text
    let textToRewrite = source_text || "";
    if (content_item_id && !textToRewrite) {
      const { data: contentItem } = await supabase
        .from("content_items")
        .select("caption_v1, caption_v2, caption_v3, topic, hook_a, hook_b, cta")
        .eq("id", content_item_id)
        .single();

      if (contentItem) {
        textToRewrite = [
          contentItem.hook_a,
          contentItem.caption_v1 || contentItem.caption_v2 || contentItem.caption_v3,
          contentItem.cta,
        ].filter(Boolean).join("\n\n");
      }
    }

    // Calculate char limits based on target duration
    // ~15 chars/second for Portuguese speech
    const maxChars = target_seconds * 15;
    const minChars = Math.max(50, (target_seconds - 5) * 12);

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      return new Response(
        JSON.stringify({ success: false, error: "LOVABLE_API_KEY not configured" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const isFromScratch = !!briefing && !textToRewrite;
    
    const systemPrompt = `Você é um roteirista de vídeos curtos para redes sociais. 
Crie scripts na primeira pessoa, diretos e naturais, como se o influencer estivesse falando com a câmera.

Regras:
- Máximo ${maxChars} caracteres (${target_seconds} segundos de fala)
- Mínimo ${minChars} caracteres
- Estrutura: Gancho (2-4s) → Mensagem principal → CTA final (3-6s)
- Tom conversacional, direto, sem formalismo
- Sem emojis, hashtags ou instruções de cena
- Apenas o texto falado, nada mais
- Idioma: mesmo do texto original ou português brasileiro se não houver referência`;

    const userPrompt = isFromScratch
      ? `Crie um script de vídeo curto de ${target_seconds}s para:
Influencer: ${influencer.name} (@${influencer.handle})
Nicho: ${influencer.niche || "geral"}
${personaBio ? `Persona: ${personaBio.substring(0, 200)}` : ""}
Objetivo: ${objective || "engajamento"}
Briefing: ${briefing}

Retorne APENAS o texto do script, sem títulos ou marcações.`
      : `Reescreva o seguinte texto como script de vídeo curto de ${target_seconds}s:

TEXTO ORIGINAL:
${textToRewrite}

Contexto:
- Influencer: ${influencer.name} (@${influencer.handle})
- Nicho: ${influencer.niche || "geral"}
- Objetivo: ${objective || "engajamento"}
${personaBio ? `- Persona: ${personaBio.substring(0, 200)}` : ""}

Retorne APENAS o texto do script reescrito, sem títulos ou marcações.`;

    const aiResponse = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        temperature: 0.7,
        max_tokens: 1000,
      }),
    });

    if (!aiResponse.ok) {
      const errorText = await aiResponse.text();
      console.error("[generate-video-script] AI error:", errorText);
      return new Response(
        JSON.stringify({ success: false, error: "AI generation failed" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const aiData = await aiResponse.json();
    const scriptText = aiData.choices?.[0]?.message?.content?.trim() || "";

    if (!scriptText) {
      return new Response(
        JSON.stringify({ success: false, error: "Empty script generated" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Estimate duration
    const estimatedDuration = Math.ceil(scriptText.length / 15);

    console.log(`[generate-video-script] Generated: ${scriptText.length} chars, ~${estimatedDuration}s`);

    return new Response(
      JSON.stringify({
        success: true,
        script_text: scriptText,
        estimated_duration_seconds: estimatedDuration,
        char_count: scriptText.length,
        target_seconds,
        source: isFromScratch ? "AI_GENERATED" : "REWRITE_FROM_CONTENT",
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error) {
    console.error("[generate-video-script] Error:", error);
    return new Response(
      JSON.stringify({ success: false, error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
