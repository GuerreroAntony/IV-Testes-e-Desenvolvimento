import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// Mapeamento de trigger_type para intent_type
const TRIGGER_TO_INTENT_MAP: Record<string, string> = {
  'new_follow': 'INTENT_WELCOME_DM',
  'dm_received': 'INTENT_REPLY_DM',
  'comment_received': 'INTENT_REPLY_COMMENT',
  'post_like': 'INTENT_THANK_ENGAGEMENT',
  'story_like': 'INTENT_THANK_ENGAGEMENT',
  'story_reply': 'INTENT_REPLY_DM',
  'mention': 'INTENT_REPLY_COMMENT',
  'reel_like': 'INTENT_THANK_ENGAGEMENT',
  'reel_comment': 'INTENT_REPLY_COMMENT',
};

// Prioridade padrão por tipo de trigger
const TRIGGER_PRIORITY: Record<string, string> = {
  'dm_received': 'high',
  'comment_received': 'medium',
  'new_follow': 'low',
  'post_like': 'low',
  'story_like': 'low',
  'story_reply': 'high',
  'mention': 'medium',
  'reel_like': 'low',
  'reel_comment': 'medium',
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");

    if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
      throw new Error("Missing Supabase configuration");
    }

    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY is not configured");
    }

    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    const body = await req.json();
    const { 
      influencerId, 
      triggerType, 
      originalContent, 
      externalUsername,
      externalUserId,
      externalUserData = {},
      originalContentId,
      triggerInteractionId,
      triggerRuleId,
    } = body;

    if (!influencerId || !triggerType) {
      return new Response(
        JSON.stringify({ error: "influencerId and triggerType are required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log(`[generate-intent] Processing trigger: ${triggerType} for influencer: ${influencerId}`);

    // Buscar dados do influencer e persona
    const { data: influencer, error: influencerError } = await supabase
      .from("influencers")
      .select("id, name, handle, niche, language, tone")
      .eq("id", influencerId)
      .single();

    if (influencerError || !influencer) {
      console.error("[generate-intent] Influencer not found:", influencerError);
      return new Response(
        JSON.stringify({ error: "Influencer not found" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Buscar persona
    const { data: persona } = await supabase
      .from("personas")
      .select("bio, voice_style, personality, interaction_level, do_list, dont_list")
      .eq("influencer_id", influencerId)
      .maybeSingle();

    // Determinar o tipo de intent
    const intentType = TRIGGER_TO_INTENT_MAP[triggerType] || 'INTENT_REPLY_DM';
    const priority = TRIGGER_PRIORITY[triggerType] || 'medium';

    // Determinar idioma
    const language = influencer.language || 'pt-BR';
    const isPortuguese = language.startsWith('pt');

    // Construir o prompt para a IA
    const systemPrompt = isPortuguese
      ? `Você é ${influencer.name} (@${influencer.handle}), um(a) influenciador(a) de ${influencer.niche}.

${persona ? `
Personalidade: ${persona.personality || 'Amigável e autêntico'}
Tom de voz: ${persona.voice_style || influencer.tone || 'Informal e acolhedor'}
Bio: ${persona.bio || ''}
Nível de interação: ${persona.interaction_level || 'medium'}
O que fazer: ${persona.do_list || 'Ser genuíno, agradecer, criar conexão'}
O que não fazer: ${persona.dont_list || 'Ser robótico, usar linguagem muito formal'}
` : ''}

Você deve responder como se fosse essa pessoa, mantendo a personalidade e o tom de voz.
Seja autêntico, breve e humano. Evite respostas genéricas.`
      : `You are ${influencer.name} (@${influencer.handle}), a ${influencer.niche} influencer.

${persona ? `
Personality: ${persona.personality || 'Friendly and authentic'}
Voice style: ${persona.voice_style || influencer.tone || 'Casual and welcoming'}
Bio: ${persona.bio || ''}
Interaction level: ${persona.interaction_level || 'medium'}
Do: ${persona.do_list || 'Be genuine, thank people, create connection'}
Don't: ${persona.dont_list || 'Be robotic, use overly formal language'}
` : ''}

You should respond as if you were this person, maintaining the personality and voice style.
Be authentic, brief, and human. Avoid generic responses.`;

    // Prompt específico por tipo de interação
    let userPrompt = '';
    
    switch (triggerType) {
      case 'new_follow':
        userPrompt = isPortuguese
          ? `@${externalUsername || 'alguém'} acabou de te seguir. Escreva uma mensagem curta de boas-vindas para a DM (máximo 150 caracteres). Seja genuíno e acolhedor.`
          : `@${externalUsername || 'someone'} just followed you. Write a short welcome message for DM (max 150 characters). Be genuine and welcoming.`;
        break;
      
      case 'dm_received':
        userPrompt = isPortuguese
          ? `@${externalUsername || 'alguém'} te enviou uma DM: "${originalContent || ''}"
          
Escreva uma resposta natural e personalizada (máximo 300 caracteres). Mantenha seu tom de voz.`
          : `@${externalUsername || 'someone'} sent you a DM: "${originalContent || ''}"
          
Write a natural and personalized response (max 300 characters). Keep your voice style.`;
        break;
      
      case 'comment_received':
        userPrompt = isPortuguese
          ? `@${externalUsername || 'alguém'} comentou no seu post: "${originalContent || ''}"
          
Escreva uma resposta para o comentário (máximo 150 caracteres). Seja autêntico e engajador.`
          : `@${externalUsername || 'someone'} commented on your post: "${originalContent || ''}"
          
Write a reply to the comment (max 150 characters). Be authentic and engaging.`;
        break;
      
      case 'post_like':
      case 'story_like':
      case 'reel_like':
        userPrompt = isPortuguese
          ? `@${externalUsername || 'alguém'} curtiu seu conteúdo. Escreva uma mensagem curta de agradecimento para DM (máximo 100 caracteres). Não seja muito formal.`
          : `@${externalUsername || 'someone'} liked your content. Write a short thank you message for DM (max 100 characters). Don't be too formal.`;
        break;
      
      case 'story_reply':
        userPrompt = isPortuguese
          ? `@${externalUsername || 'alguém'} respondeu ao seu story: "${originalContent || ''}"
          
Escreva uma resposta natural (máximo 200 caracteres).`
          : `@${externalUsername || 'someone'} replied to your story: "${originalContent || ''}"
          
Write a natural response (max 200 characters).`;
        break;
      
      case 'mention':
        userPrompt = isPortuguese
          ? `@${externalUsername || 'alguém'} te mencionou: "${originalContent || ''}"
          
Escreva uma resposta apropriada (máximo 150 caracteres).`
          : `@${externalUsername || 'someone'} mentioned you: "${originalContent || ''}"
          
Write an appropriate response (max 150 characters).`;
        break;
      
      default:
        userPrompt = isPortuguese
          ? `Escreva uma resposta curta e autêntica para uma interação de ${externalUsername || 'um seguidor'}.`
          : `Write a short, authentic response to an interaction from ${externalUsername || 'a follower'}.`;
    }

    console.log(`[generate-intent] Calling AI for intent generation...`);

    // Chamar a IA
    const aiResponse = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        max_tokens: 300,
        temperature: 0.8,
      }),
    });

    if (!aiResponse.ok) {
      if (aiResponse.status === 429) {
        console.error("[generate-intent] Rate limit exceeded");
        return new Response(
          JSON.stringify({ error: "Rate limit exceeded, please try again later" }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      if (aiResponse.status === 402) {
        console.error("[generate-intent] Payment required");
        return new Response(
          JSON.stringify({ error: "AI credits exhausted" }),
          { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      const errorText = await aiResponse.text();
      console.error("[generate-intent] AI error:", errorText);
      throw new Error(`AI gateway error: ${aiResponse.status}`);
    }

    const aiData = await aiResponse.json();
    const suggestedText = aiData.choices?.[0]?.message?.content?.trim() || '';

    console.log(`[generate-intent] AI generated text: ${suggestedText.substring(0, 50)}...`);

    // Criar o intent no banco de dados
    const { data: intent, error: insertError } = await supabase
      .from("interaction_intents")
      .insert({
        influencer_id: influencerId,
        intent_type: intentType,
        status: 'pending',
        priority: priority,
        trigger_type: triggerType,
        trigger_interaction_id: triggerInteractionId || null,
        trigger_rule_id: triggerRuleId || null,
        external_user_id: externalUserId || null,
        external_username: externalUsername || null,
        external_user_data: externalUserData,
        original_content: originalContent || null,
        original_content_id: originalContentId || null,
        original_platform: 'instagram',
        suggested_text: suggestedText,
        ai_reasoning: `Generated response for ${triggerType} trigger`,
        ai_model_used: 'google/gemini-2.5-flash',
        ai_generated_at: new Date().toISOString(),
        // Expiração: 24h para intents de resposta, 48h para agradecimentos
        expires_at: new Date(Date.now() + (priority === 'high' ? 24 : 48) * 60 * 60 * 1000).toISOString(),
      })
      .select()
      .single();

    if (insertError) {
      console.error("[generate-intent] Insert error:", insertError);
      throw insertError;
    }

    console.log(`[generate-intent] Created intent: ${intent.id}`);

    // Log de atividade
    await supabase.from("activity_logs").insert({
      influencer_id: influencerId,
      event_type: "ContentGenerated",
      message: `Intent ${intentType} gerado para @${externalUsername || 'unknown'}`,
      payload: {
        intent_id: intent.id,
        intent_type: intentType,
        trigger_type: triggerType,
        external_username: externalUsername,
      },
    });

    return new Response(
      JSON.stringify({
        success: true,
        intent: intent,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error) {
    console.error("[generate-intent] Error:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
