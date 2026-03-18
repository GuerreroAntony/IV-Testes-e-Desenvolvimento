import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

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

    const { influencer_id } = await req.json();
    if (!influencer_id) {
      return new Response(
        JSON.stringify({ error: "influencer_id is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // 1. Get influencer data
    const { data: influencer, error: infError } = await supabase
      .from("influencers")
      .select("id, name, handle, niche, language, brand_client_id")
      .eq("id", influencer_id)
      .single();

    if (infError || !influencer) {
      return new Response(
        JSON.stringify({ error: "Influencer not found" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // 2. Get life mode config
    const { data: lifeMode } = await supabase
      .from("influencer_life_modes")
      .select("*")
      .eq("influencer_id", influencer_id)
      .maybeSingle();

    const mode = lifeMode?.mode || "free";
    const autonomyLevel = lifeMode?.autonomy_level ?? 50;

    // 3. Get persona
    const { data: persona } = await supabase
      .from("personas")
      .select("bio, content_pillars, visual_guidelines")
      .eq("influencer_id", influencer_id)
      .maybeSingle();

    // 4. Get brand guide if assigned
    let brandGuideContext = "";
    if (mode === "assigned" && lifeMode?.active_brand_guide_id) {
      const { data: guide } = await supabase
        .from("brand_guides")
        .select("raw_text, tone_profile_json, extracted_rules_json")
        .eq("id", lifeMode.active_brand_guide_id)
        .maybeSingle();

      if (guide) {
        const parts: string[] = [];
        if (guide.raw_text) parts.push(`Brand Guide:\n${guide.raw_text.substring(0, 1500)}`);
        if (guide.tone_profile_json) parts.push(`Tone: ${JSON.stringify(guide.tone_profile_json)}`);
        if (guide.extracted_rules_json) parts.push(`Rules: ${JSON.stringify(guide.extracted_rules_json)}`);
        brandGuideContext = parts.join("\n\n");
      }
    }

    // 5. Get brand client name if assigned
    let brandName = "";
    const brandClientId = lifeMode?.brand_client_id || influencer.brand_client_id;
    if (brandClientId) {
      const { data: bc } = await supabase
        .from("brand_clients")
        .select("name")
        .eq("id", brandClientId)
        .maybeSingle();
      brandName = bc?.name || "";
    }

    // 6. Check if tasks already exist for today
    const today = new Date().toISOString().split("T")[0];
    const { data: existingTasks } = await supabase
      .from("influencer_daily_tasks")
      .select("id")
      .eq("influencer_id", influencer_id)
      .eq("task_date", today)
      .limit(1);

    if (existingTasks && existingTasks.length > 0) {
      // Delete existing tasks for today to regenerate
      await supabase
        .from("influencer_daily_tasks")
        .delete()
        .eq("influencer_id", influencer_id)
        .eq("task_date", today);
    }

    // 7. Build AI prompt
    const dayOfWeek = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"][new Date().getDay()];

    const systemPrompt = `You are a social media strategist for virtual influencers in Brazil. Generate a daily task list in Portuguese (Brazilian). Return ONLY a valid JSON array. Each task object must have: "title" (string, max 60 chars), "description" (string, max 200 chars), "channel" (one of: "instagram", "stories", "reels", "whatsapp", "general"), "task_type" (one of: "content_idea", "engagement", "research", "planning", "interaction").`;

    let userPrompt: string;
    if (mode === "assigned") {
      userPrompt = `Generate 4-6 daily tasks for the virtual influencer "${influencer.name}" (@${influencer.handle}).
Today is ${dayOfWeek}, ${today}.
Niche: ${influencer.niche || "geral"}
Language: ${influencer.language || "pt-BR"}
Mode: ASSIGNED to brand "${brandName}"
Autonomy level: ${autonomyLevel}% (${autonomyLevel <= 30 ? "very conservative, stick to brand" : autonomyLevel <= 60 ? "moderate balance" : "creative freedom but respect brand"})

${persona ? `Persona: ${persona.bio}\nContent pillars: ${JSON.stringify(persona.content_pillars)}` : ""}

${brandGuideContext ? `--- BRAND GUIDE (must respect tone and rules) ---\n${brandGuideContext}` : ""}

IMPORTANT: The influencer is NOT always doing ads. Tasks should be a natural mix of brand-aligned content and organic engagement, but the TONE and VOCABULARY must always respect the brand guide. Generate tasks that feel authentic, not promotional.`;
    } else {
      userPrompt = `Generate 4-6 daily tasks for the virtual influencer "${influencer.name}" (@${influencer.handle}).
Today is ${dayOfWeek}, ${today}.
Niche: ${influencer.niche || "geral"}
Language: ${influencer.language || "pt-BR"}
Mode: FREE (no brand attachment)
Autonomy level: ${autonomyLevel}%

${persona ? `Persona: ${persona.bio}\nContent pillars: ${JSON.stringify(persona.content_pillars)}` : ""}

Generate creative, engaging tasks that match this influencer's persona and niche. Mix content creation, engagement, and planning tasks.`;
    }

    // 8. Call Lovable AI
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
    const rawContent = aiData.choices?.[0]?.message?.content || "[]";

    // Parse JSON from AI response (handle markdown code blocks)
    let tasks: any[];
    try {
      const jsonStr = rawContent.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
      tasks = JSON.parse(jsonStr);
    } catch {
      console.error("Failed to parse AI response:", rawContent);
      tasks = [];
    }

    if (!Array.isArray(tasks) || tasks.length === 0) {
      return new Response(
        JSON.stringify({ success: true, tasks_created: 0, message: "AI returned no tasks" }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // 9. Insert tasks
    const taskRows = tasks.slice(0, 8).map((t: any) => ({
      influencer_id,
      task_date: today,
      task_type: t.task_type || "content_idea",
      title: String(t.title || "Tarefa").substring(0, 200),
      description: t.description ? String(t.description).substring(0, 500) : null,
      channel: t.channel || "general",
      status: "pending",
      mode,
      brand_client_id: brandClientId || null,
    }));

    const { error: insertError } = await supabase
      .from("influencer_daily_tasks")
      .insert(taskRows);

    if (insertError) {
      console.error("Insert error:", insertError);
      throw new Error(`Task insert failed: ${insertError.message}`);
    }

    return new Response(
      JSON.stringify({
        success: true,
        tasks_created: taskRows.length,
        mode,
        date: today,
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("generate-daily-tasks error:", error);
    const msg = error instanceof Error ? error.message : "Unknown error";
    return new Response(
      JSON.stringify({ error: msg }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
