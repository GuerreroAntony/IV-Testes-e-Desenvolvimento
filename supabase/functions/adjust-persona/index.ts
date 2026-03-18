import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

interface PersonaAdjustment {
  id: string;
  timestamp: string;
  reason: string;
  origin: 'manual' | 'ai' | 'performance';
  changes: {
    field: string;
    suggestion: string;
    applied: boolean;
  }[];
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { influencerId, adjustmentReason, origin = 'ai' } = await req.json();

    if (!influencerId) {
      throw new Error("influencerId is required");
    }

    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY is not configured");
    }

    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    // Get existing persona - MUST have persona_core_locked
    const { data: persona, error: personaError } = await supabase
      .from("personas")
      .select("*")
      .eq("influencer_id", influencerId)
      .maybeSingle();

    if (personaError) {
      throw new Error(`Database error: ${personaError.message}`);
    }

    if (!persona || !persona.bio) {
      return new Response(JSON.stringify({ 
        error: "No persona exists. Generate initial persona first.",
        needsInitialPersona: true
      }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (!persona.persona_core_locked) {
      return new Response(JSON.stringify({ 
        error: "Persona core not locked. Generate initial persona first.",
        needsInitialPersona: true
      }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Get influencer info
    const { data: influencer } = await supabase
      .from("influencers")
      .select("name, niche, language")
      .eq("id", influencerId)
      .maybeSingle();

    const isPortuguese = (persona.language || influencer?.language || "pt-BR") === "pt-BR";
    console.log(`Generating incremental adjustment for ${influencer?.name} (reason: ${adjustmentReason})...`);

    const systemPrompt = isPortuguese 
      ? `Você é um especialista em evolução de personas de influenciadores.
Você recebe uma persona existente e sugere PEQUENOS ajustes incrementais.
NUNCA mude a essência, identidade ou tom fundamental.
APENAS sugira refinamentos sutis baseados no motivo fornecido.
Responda APENAS em JSON válido.`
      : `You are an expert in evolving influencer personas.
You receive an existing persona and suggest SMALL incremental adjustments.
NEVER change the essence, identity, or fundamental tone.
ONLY suggest subtle refinements based on the provided reason.
Respond ONLY in valid JSON.`;

    const userPrompt = isPortuguese 
      ? `Persona atual do influenciador ${influencer?.name} (${influencer?.niche}):

Bio: ${persona.bio}
Voice Style: ${persona.voice_style}
Content Pillars: ${JSON.stringify(persona.content_pillars)}
Do List: ${persona.do_list}
Don't List: ${persona.dont_list}

Motivo do ajuste: ${adjustmentReason || 'Evolução natural baseada em performance'}

Sugira PEQUENOS ajustes incrementais. NÃO mude a identidade core.
Responda em JSON:
{
  "suggestions": [
    {"field": "voice_style", "suggestion": "Adicionar X ao estilo", "rationale": "Porque..."},
    {"field": "content_pillars", "suggestion": "Expandir pilar Y com Z", "rationale": "Porque..."}
  ],
  "summary": "Resumo das mudanças sugeridas"
}`
      : `Current persona for influencer ${influencer?.name} (${influencer?.niche}):

Bio: ${persona.bio}
Voice Style: ${persona.voice_style}
Content Pillars: ${JSON.stringify(persona.content_pillars)}
Do List: ${persona.do_list}
Don't List: ${persona.dont_list}

Adjustment reason: ${adjustmentReason || 'Natural evolution based on performance'}

Suggest SMALL incremental adjustments. DO NOT change core identity.
Respond in JSON:
{
  "suggestions": [
    {"field": "voice_style", "suggestion": "Add X to style", "rationale": "Because..."},
    {"field": "content_pillars", "suggestion": "Expand pillar Y with Z", "rationale": "Because..."}
  ],
  "summary": "Summary of suggested changes"
}`;

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt }
        ],
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(JSON.stringify({ error: "Rate limit exceeded. Please try again later." }), {
          status: 429,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (response.status === 402) {
        return new Response(JSON.stringify({ error: "Payment required. Please add credits." }), {
          status: 402,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const errorText = await response.text();
      console.error("AI gateway error:", response.status, errorText);
      throw new Error(`AI gateway error: ${response.status}`);
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content;

    if (!content) {
      throw new Error("No content received from AI");
    }

    // Parse the JSON response
    let adjustmentSuggestions;
    try {
      let cleanContent = content.trim();
      if (cleanContent.startsWith("```json")) {
        cleanContent = cleanContent.slice(7);
      } else if (cleanContent.startsWith("```")) {
        cleanContent = cleanContent.slice(3);
      }
      if (cleanContent.endsWith("```")) {
        cleanContent = cleanContent.slice(0, -3);
      }
      adjustmentSuggestions = JSON.parse(cleanContent.trim());
    } catch (parseError) {
      console.error("JSON parse error:", parseError);
      throw new Error("Failed to parse AI response as JSON");
    }

    const now = new Date().toISOString();
    const adjustmentId = crypto.randomUUID();

    // Create the adjustment record
    const newAdjustment: PersonaAdjustment = {
      id: adjustmentId,
      timestamp: now,
      reason: adjustmentReason || 'Natural evolution',
      origin: origin as 'manual' | 'ai' | 'performance',
      changes: adjustmentSuggestions.suggestions?.map((s: any) => ({
        field: s.field,
        suggestion: s.suggestion,
        applied: false, // Not applied yet - requires admin approval
      })) || [],
    };

    // Get existing adjustments
    const existingAdjustments = (persona.persona_adjustments as PersonaAdjustment[] || []);
    const updatedAdjustments = [...existingAdjustments, newAdjustment];

    // Save the adjustment (but don't apply yet)
    const { error: updateError } = await supabase
      .from("personas")
      .update({
        persona_adjustments: updatedAdjustments,
        adjustment_count: updatedAdjustments.length,
        updated_at: now,
      })
      .eq("influencer_id", influencerId);

    if (updateError) {
      throw new Error(`Database error: ${updateError.message}`);
    }

    // Log the adjustment
    await supabase.from("activity_logs").insert({
      influencer_id: influencerId,
      event_type: "PersonaGenerated",
      message: `Persona adjustment suggested (${newAdjustment.changes.length} changes)`,
      payload: {
        adjustment_id: adjustmentId,
        reason: adjustmentReason,
        origin,
        suggestions_count: newAdjustment.changes.length,
        summary: adjustmentSuggestions.summary,
      },
    });

    console.log(`Persona adjustment created for ${influencer?.name}: ${newAdjustment.changes.length} suggestions`);

    return new Response(JSON.stringify({ 
      success: true,
      adjustment: newAdjustment,
      summary: adjustmentSuggestions.summary,
      message: isPortuguese 
        ? `${newAdjustment.changes.length} ajustes sugeridos. Persona core permanece inalterada.`
        : `${newAdjustment.changes.length} adjustments suggested. Persona core remains unchanged.`
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  } catch (error) {
    console.error("Error in adjust-persona:", error);
    return new Response(JSON.stringify({ 
      error: error instanceof Error ? error.message : "Unknown error" 
    }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
