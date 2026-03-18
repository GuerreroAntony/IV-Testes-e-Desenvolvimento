import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { influencerId, name, niche, tone, language, promptDescription } = await req.json();

    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY is not configured");
    }

    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    // Check if persona_core is already locked (cannot regenerate)
    const { data: existingPersona } = await supabase
      .from("personas")
      .select("persona_core_locked, bio")
      .eq("influencer_id", influencerId)
      .maybeSingle();

    if (existingPersona?.persona_core_locked && existingPersona?.bio) {
      console.log(`Persona core is locked for influencer ${influencerId}. Cannot regenerate.`);
      return new Response(JSON.stringify({ 
        error: "Persona core is locked. Use 'Ajustar Persona' for incremental changes.",
        locked: true
      }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Get influencer's explicit language setting
    const { data: influencer } = await supabase
      .from("influencers")
      .select("language, name, niche")
      .eq("id", influencerId)
      .maybeSingle();

    const influencerName = influencer?.name || name;
    const influencerNiche = influencer?.niche || niche;

    // Resolve language - priority: influencer.language > input language > settings > pt-BR
    let resolvedLanguage = influencer?.language || language;
    
    if (!resolvedLanguage) {
      const { data: settings } = await supabase
        .from("settings")
        .select("default_influencer_language")
        .limit(1)
        .maybeSingle();
      
      resolvedLanguage = settings?.default_influencer_language || "pt-BR";
    }

    const isPortuguese = resolvedLanguage === "pt-BR";
    const hasPrompt = promptDescription && promptDescription.trim().length > 0;
    console.log(`Generating INITIAL persona_core for ${influencerName} (${influencerNiche}) in ${resolvedLanguage}${hasPrompt ? ' with custom prompt' : ''}...`);

    // Locale notes based on language
    const localeNotes = isPortuguese 
      ? "Tom brasileiro natural, sem formalidade excessiva. Usar gírias e expressões brasileiras quando apropriado."
      : "Natural American English, concise, conversational. Use casual expressions when appropriate.";

    const systemPrompt = isPortuguese 
      ? `Você é um especialista em criação de personas para influenciadores digitais brasileiros no Instagram. 
Você deve gerar personas únicas, autênticas e humanas. 
NUNCA mencione IA, automação, robôs ou tecnologia.
NUNCA repita frases idênticas entre diferentes personas.
Tudo deve soar natural e humano como se fosse uma pessoa real.
Responda APENAS em JSON válido, sem markdown ou texto adicional.`
      : `You are an expert in creating personas for digital influencers on Instagram.
You must generate unique, authentic, and human personas.
NEVER mention AI, automation, robots, or technology.
NEVER repeat identical phrases between different personas.
Everything must sound natural and human as if it were a real person.
Respond ONLY in valid JSON, no markdown or additional text.`;

    // Add custom prompt context if provided
    const customPromptSection = hasPrompt 
      ? isPortuguese 
        ? `\n\nO ADMINISTRADOR FORNECEU AS SEGUINTES DIRETRIZES PARA ESTA PERSONA:\n"${promptDescription}"\n\nUse estas diretrizes como base principal, mas ainda gere todos os campos obrigatórios.`
        : `\n\nTHE ADMIN PROVIDED THE FOLLOWING GUIDELINES FOR THIS PERSONA:\n"${promptDescription}"\n\nUse these guidelines as the primary base, but still generate all required fields.`
      : "";

    const userPrompt = isPortuguese 
      ? `Crie uma persona completa para o seguinte influenciador:

Nome: ${influencerName}
Nicho: ${influencerNiche}
Tom de voz base: ${tone || 'Autêntico e engajador'}${customPromptSection}

Gere um JSON com EXATAMENTE esta estrutura:
{
  "bio": "Bio de até 160 caracteres em PT-BR, tom humano",
  "voice_style": "Lista de 5 bullets descrevendo: ritmo de fala, emoções predominantes, vocabulário, nível de informalidade, traços únicos",
  "content_pillars": [
    {"name": "Nome do pilar", "description": "Descrição curta", "example": "Exemplo de post"}
  ],
  "do_list": "Lista de 5 boas práticas: como comunicar, responder comentários, abordar temas sensíveis",
  "dont_list": "Lista de 5 proibições: frases proibidas, tons proibidos, comportamentos proibidos",
  "forbidden_topics": "Lista de temas proibidos: política, promessas irreais, saúde sem disclaimer, temas de risco de ban",
  "hashtag_rules": "Regras: máximo 12 hashtags, mix de broad+nicho+comunidade, nunca repetir todas entre posts",
  "cta_style": "Estilo de CTA: suave, nunca pedir follow direto, nunca DM agressivo, linguagem natural",
  "visual_guidelines": "Diretrizes visuais: estilo, enquadramentos, cores predominantes, estética geral"
}

IMPORTANTE:
- content_pillars deve ter EXATAMENTE 5 pilares
- Cada campo de texto deve ser específico para o nicho ${influencerNiche}
- Bio DEVE ter no máximo 160 caracteres
- Tudo em português brasileiro`
      : `Create a complete persona for the following influencer:

Name: ${influencerName}
Niche: ${influencerNiche}
Base tone of voice: ${tone || 'Authentic and engaging'}${customPromptSection}

Generate a JSON with EXACTLY this structure:
{
  "bio": "Bio up to 160 characters in English, human tone",
  "voice_style": "List of 5 bullets describing: speech rhythm, predominant emotions, vocabulary, level of informality, unique traits",
  "content_pillars": [
    {"name": "Pillar name", "description": "Short description", "example": "Post example"}
  ],
  "do_list": "List of 5 best practices: how to communicate, respond to comments, approach sensitive topics",
  "dont_list": "List of 5 prohibitions: forbidden phrases, forbidden tones, forbidden behaviors",
  "forbidden_topics": "List of forbidden topics: politics, unrealistic promises, health without disclaimer, ban-risk topics",
  "hashtag_rules": "Rules: maximum 12 hashtags, mix of broad+niche+community, never repeat all between posts",
  "cta_style": "CTA style: soft, never ask for follow directly, never aggressive DM, natural language",
  "visual_guidelines": "Visual guidelines: style, framing, predominant colors, general aesthetic"
}

IMPORTANT:
- content_pillars must have EXACTLY 5 pillars
- Each text field must be specific to the ${influencerNiche} niche
- Bio MUST have a maximum of 160 characters
- Everything in American English`;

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

    console.log("Raw AI response:", content);

    // Parse the JSON response
    let persona;
    try {
      // Remove markdown code blocks if present
      let cleanContent = content.trim();
      if (cleanContent.startsWith("```json")) {
        cleanContent = cleanContent.slice(7);
      } else if (cleanContent.startsWith("```")) {
        cleanContent = cleanContent.slice(3);
      }
      if (cleanContent.endsWith("```")) {
        cleanContent = cleanContent.slice(0, -3);
      }
      persona = JSON.parse(cleanContent.trim());
    } catch (parseError) {
      console.error("JSON parse error:", parseError);
      console.error("Content to parse:", content);
      throw new Error("Failed to parse AI response as JSON");
    }

    // Validate bio length
    if (persona.bio && persona.bio.length > 160) {
      persona.bio = persona.bio.substring(0, 157) + "...";
    }

    const now = new Date().toISOString();

    // Update the persona in the database with language info AND LOCK persona_core
    const { error: updateError } = await supabase
      .from("personas")
      .update({
        bio: persona.bio,
        voice_style: persona.voice_style,
        content_pillars: persona.content_pillars,
        do_list: persona.do_list,
        dont_list: persona.dont_list,
        forbidden_topics: persona.forbidden_topics,
        hashtag_rules: persona.hashtag_rules,
        cta_style: persona.cta_style,
        visual_guidelines: persona.visual_guidelines,
        language: resolvedLanguage,
        locale_notes: localeNotes,
        // LOCK persona_core after initial generation
        persona_core_locked: true,
        persona_core_locked_at: now,
        persona_adjustments: [],
        adjustment_count: 0,
        updated_at: now,
      })
      .eq("influencer_id", influencerId);

    if (updateError) {
      console.error("Database update error:", updateError);
      
      // Log the error
      await supabase.from("activity_logs").insert({
        influencer_id: influencerId,
        event_type: "Error",
        message: `Failed to update persona: ${updateError.message}`,
        payload: { error: updateError },
      });
      
      throw new Error(`Database error: ${updateError.message}`);
    }

    // Log success
    await supabase.from("activity_logs").insert({
      influencer_id: influencerId,
      event_type: "PersonaGenerated",
      message: "Persona core generated and LOCKED successfully",
      payload: {
        bio_length: persona.bio?.length,
        pillars_count: persona.content_pillars?.length,
        language: resolvedLanguage,
        persona_core_locked: true,
        generated_at: now,
      },
    });

    console.log(`Persona core generated and LOCKED for ${influencerName}`);

    return new Response(JSON.stringify({ 
      success: true, 
      persona,
      locked: true,
      message: "Persona core generated and locked successfully" 
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  } catch (error) {
    console.error("Error in generate-persona:", error);
    return new Response(JSON.stringify({ 
      error: error instanceof Error ? error.message : "Unknown error" 
    }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
