import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import {
  buildInfluencerContext,
  buildDeepContextPrompt,
  getRelevantAssets,
  validateCommercialConflicts,
  calculateDecisionConfidence,
  buildDecisionExplanation,
} from "../_shared/build-influencer-context.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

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
      influencer_id,
      decision_type = "content",
      trigger_source = "user_click",
      channel_message_id,
    } = await req.json();

    if (!influencer_id) {
      return new Response(
        JSON.stringify({ error: "influencer_id is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // 1. Get influencer
    const { data: influencer, error: infErr } = await supabase
      .from("influencers")
      .select("id, name, handle, niche, language, brand_client_id")
      .eq("id", influencer_id)
      .single();

    if (infErr || !influencer) {
      return new Response(
        JSON.stringify({ error: "Influencer not found" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // 2. Get agent config
    const { data: agent } = await supabase
      .from("influencer_agents")
      .select("*")
      .eq("influencer_id", influencer_id)
      .maybeSingle();

    const mode = agent?.mode || "free";
    const autonomyLevel = agent?.autonomy_level ?? 50;

    // 3. Get persona
    const { data: persona } = await supabase
      .from("personas")
      .select("bio, content_pillars, voice_style, hashtag_rules, cta_style, do_list, dont_list")
      .eq("influencer_id", influencer_id)
      .maybeSingle();

    // 4. Get brand guide if assigned
    let brandGuideContext = "";
    let brandName = "";
    if (mode === "assigned" && agent?.active_brand_guide_id) {
      const { data: guide } = await supabase
        .from("brand_guides")
        .select("raw_text, tone_profile_json, extracted_rules_json")
        .eq("id", agent.active_brand_guide_id)
        .maybeSingle();

      if (guide) {
        const parts: string[] = [];
        if (guide.raw_text) parts.push(`Brand Guide:\n${guide.raw_text.substring(0, 2000)}`);
        if (guide.tone_profile_json) parts.push(`Tone: ${JSON.stringify(guide.tone_profile_json)}`);
        if (guide.extracted_rules_json) parts.push(`Rules: ${JSON.stringify(guide.extracted_rules_json)}`);
        brandGuideContext = parts.join("\n\n");
      }
    }

    // Get brand name
    const brandClientId = agent?.brand_client_id || influencer.brand_client_id;
    if (brandClientId) {
      const { data: bc } = await supabase
        .from("brand_clients")
        .select("name")
        .eq("id", brandClientId)
        .maybeSingle();
      brandName = bc?.name || "";
    }

    // 5. Get short-term memory (non-expired)
    const { data: shortMemory } = await supabase
      .from("influencer_memory_short")
      .select("content, memory_type, source")
      .eq("influencer_id", influencer_id)
      .gte("expires_at", new Date().toISOString())
      .order("created_at", { ascending: false })
      .limit(10);

    // 6. Get long-term memory (top relevance)
    const { data: longMemory } = await supabase
      .from("influencer_memory_long")
      .select("category, summary, importance")
      .eq("influencer_id", influencer_id)
      .order("importance", { ascending: false })
      .limit(8);

    // 7. Get channel message if responding to one
    let channelMessage = "";
    if (channel_message_id) {
      const { data: msg } = await supabase
        .from("influencer_channels")
        .select("channel, sender_name, message_text")
        .eq("id", channel_message_id)
        .maybeSingle();
      if (msg) {
        channelMessage = `\n--- INCOMING MESSAGE ---\nChannel: ${msg.channel}\nFrom: ${msg.sender_name || "Unknown"}\nMessage: "${msg.message_text}"\n---`;
      }
    }

    // 7b. Get deep persona context (additive)
    const deepContext = await buildInfluencerContext(supabase, influencer_id);
    const deepContextPrompt = deepContext.hasData
      ? buildDeepContextPrompt(deepContext, influencer.language || "pt-BR")
      : "";

    // 8. Build AI prompt
    const shortMemoryStr = shortMemory?.length
      ? `Recent context:\n${shortMemory.map(m => `- [${m.memory_type}/${m.source || "system"}] ${m.content}`).join("\n")}`
      : "No recent context available.";

    const longMemoryStr = longMemory?.length
      ? `Long-term knowledge:\n${longMemory.map(m => `- [${m.category}, importance ${m.importance}] ${m.summary}`).join("\n")}`
      : "No long-term memory available.";

    const systemPrompt = `You are the decision engine for a virtual influencer in Brazil. You must think as if you ARE this influencer and decide what to do next.

Return ONLY a valid JSON object with:
{
  "decision": "what to do (max 80 chars)",
  "justification": "why this is the right move (max 200 chars)",
  "suggested_action": "concrete next step (max 150 chars)",
  "confidence": 0.0-1.0,
  "mood": "one of: enthusiastic, thoughtful, playful, professional, empathetic"
}

CRITICAL: This is a SIMULATION. No real action will be taken. Be creative and authentic.`;

    let userPrompt = `I am "${influencer.name}" (@${influencer.handle}).
Niche: ${influencer.niche || "geral"}
Language: ${influencer.language || "pt-BR"}
Mode: ${mode.toUpperCase()}${brandName ? ` (brand: ${brandName})` : ""}
Autonomy: ${autonomyLevel}%
Decision type: ${decision_type}

${persona ? `My persona: ${persona.bio || "Not defined yet"}\nVoice: ${persona.voice_style || "natural"}\nContent pillars: ${JSON.stringify(persona.content_pillars || [])}` : "No persona defined."}

${mode === "assigned" && brandGuideContext ? `--- BRAND GUIDE ---\n${brandGuideContext}\n--- END GUIDE ---` : ""}

${shortMemoryStr}

${longMemoryStr}

${deepContextPrompt}

${channelMessage}

Based on everything above, what should I do right now? Consider my personality, context, and ${mode === "assigned" ? "brand alignment" : "authentic self-expression"}.`;

    // 9. Call Lovable AI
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
      }),
    });

    if (!aiResponse.ok) {
      const t = await aiResponse.text();
      console.error("AI error:", aiResponse.status, t);
      throw new Error(`AI generation failed: ${aiResponse.status}`);
    }

    const aiData = await aiResponse.json();
    const rawContent = aiData.choices?.[0]?.message?.content || "{}";

    let result: any;
    try {
      const jsonStr = rawContent.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
      result = JSON.parse(jsonStr);
    } catch {
      console.error("Failed to parse AI response:", rawContent);
      result = {
        decision: "Refletir sobre próximos passos",
        justification: "AI response was not parseable",
        suggested_action: "Tentar novamente",
        confidence: 0.3,
        mood: "thoughtful",
      };
    }

    // 10. Build explainability data
    const relevantAssets = getRelevantAssets(deepContext, decision_type);
    const commercialConflict = validateCommercialConflicts(deepContext, brandName || undefined);
    const confidenceScore = calculateDecisionConfidence(deepContext);
    const explanation = buildDecisionExplanation(
      deepContext,
      relevantAssets,
      commercialConflict,
      String(result.decision || ""),
      confidenceScore
    );

    // 11. Save enriched decision log
    const { data: log, error: logErr } = await supabase
      .from("influencer_decision_logs")
      .insert({
        influencer_id,
        decision_type,
        trigger_source,
        context_summary: `Mode: ${mode}, Autonomy: ${autonomyLevel}%, Short memory: ${shortMemory?.length || 0}, Long memory: ${longMemory?.length || 0}, Deep persona: ${deepContext.hasData}`,
        decision: String(result.decision || "No decision").substring(0, 500),
        justification: String(result.justification || "").substring(0, 1000),
        suggested_action: String(result.suggested_action || "").substring(0, 500),
        simulated: true,
        executed: false,
        metadata_json: {
          confidence: confidenceScore / 100,
          mood: result.mood || "neutral",
          model: "gemini-2.5-flash",
          channel_message_id: channel_message_id || null,
          // Explainability
          persona_usada: explanation.persona_usada,
          assets_considerados: relevantAssets.map((a: any) => a.name),
          assets_selecionados: explanation.assets_usados,
          regras_comerciais_aplicadas: explanation.regras_aplicadas,
          conflitos_detectados: explanation.conflitos_detectados,
          memoria_consultada: explanation.memoria_considerada,
          needs_approval: explanation.needs_approval,
          approval_reason: explanation.approval_reason,
          score_confianca: confidenceScore,
        },
      })
      .select("id")
      .single();

    if (logErr) {
      console.error("Decision log insert error:", logErr);
    }

    // 12. If responding to a channel message, save the response
    if (channel_message_id && log?.id) {
      await supabase
        .from("influencer_channels")
        .update({
          response_text: result.suggested_action || result.decision,
          responded_at: new Date().toISOString(),
          decision_log_id: log.id,
        })
        .eq("id", channel_message_id);
    }

    // 13. Add to short-term memory with richer data
    await supabase
      .from("influencer_memory_short")
      .insert({
        influencer_id,
        memory_type: "decision",
        content: `[${decision_type}] ${result.decision}. Action: ${result.suggested_action}. Confidence: ${confidenceScore}%`,
        source: "decision_engine",
        relevance_score: confidenceScore / 100,
        expires_at: new Date(Date.now() + 12 * 60 * 60 * 1000).toISOString(),
      });

    return new Response(
      JSON.stringify({
        success: true,
        decision_log_id: log?.id,
        decision: result.decision,
        justification: result.justification,
        suggested_action: result.suggested_action,
        confidence: result.confidence,
        mood: result.mood,
        simulated: true,
        executed: false,
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("simulate-influencer-decision error:", error);
    const msg = error instanceof Error ? error.message : "Unknown error";
    return new Response(
      JSON.stringify({ error: msg }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
