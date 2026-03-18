import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

// Default content plan based on best practices
const DEFAULT_CONTENT_PLAN = {
  weekly_mix: {
    StaticPhoto: 2,
    SelfiePhoto: 1,
    Reel: 1,
    Carousel: 1,
    Story: 3,
  },
  posts_per_week: 5,
  stories_per_week: 3,
  posting_days: [1, 2, 3, 4, 5, 6, 0], // All days
  best_times: {
    feed: { start: "08:30", end: "21:30" },
    story: { start: "07:00", end: "22:30" },
    reel: { start: "11:00", end: "20:00" },
  },
  pillars_rotation: "balanced", // or "weighted"
  format_variety: true,
  avoid_consecutive_same_format: true,
};

// Niche-specific adjustments
const NICHE_ADJUSTMENTS: Record<string, Partial<typeof DEFAULT_CONTENT_PLAN>> = {
  Fitness: {
    weekly_mix: { StaticPhoto: 1, SelfiePhoto: 2, Reel: 2, Carousel: 1, Story: 4 },
    posts_per_week: 6,
    best_times: { feed: { start: "06:00", end: "20:00" }, story: { start: "06:00", end: "21:00" }, reel: { start: "07:00", end: "19:00" } },
  },
  Food: {
    weekly_mix: { StaticPhoto: 3, SelfiePhoto: 0, Reel: 1, Carousel: 2, Story: 3 },
    posts_per_week: 6,
    best_times: { feed: { start: "10:00", end: "21:00" }, story: { start: "11:00", end: "22:00" }, reel: { start: "12:00", end: "20:00" } },
  },
  Fashion: {
    weekly_mix: { StaticPhoto: 2, SelfiePhoto: 1, Reel: 2, Carousel: 2, Story: 4 },
    posts_per_week: 7,
    best_times: { feed: { start: "09:00", end: "21:00" }, story: { start: "10:00", end: "23:00" }, reel: { start: "11:00", end: "21:00" } },
  },
  Lifestyle: {
    weekly_mix: { StaticPhoto: 2, SelfiePhoto: 1, Reel: 1, Carousel: 1, Story: 3 },
    posts_per_week: 5,
    best_times: { feed: { start: "08:00", end: "21:00" }, story: { start: "09:00", end: "22:00" }, reel: { start: "10:00", end: "20:00" } },
  },
  Parenthood: {
    weekly_mix: { StaticPhoto: 2, SelfiePhoto: 1, Reel: 1, Carousel: 1, Story: 2 },
    posts_per_week: 4,
    best_times: { feed: { start: "09:00", end: "21:00" }, story: { start: "08:00", end: "21:00" }, reel: { start: "10:00", end: "19:00" } },
  },
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { influencerId, useAI = false } = await req.json();

    if (!influencerId) {
      return new Response(JSON.stringify({ error: "influencerId is required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabase = createClient(SUPABASE_URL!, SUPABASE_SERVICE_ROLE_KEY!);

    // Fetch influencer and persona
    const { data: influencer, error: infError } = await supabase
      .from("influencers")
      .select("*")
      .eq("id", influencerId)
      .single();

    if (infError || !influencer) {
      return new Response(JSON.stringify({ error: "Influencer not found" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: persona } = await supabase
      .from("personas")
      .select("*")
      .eq("influencer_id", influencerId)
      .single();

    let contentPlan: typeof DEFAULT_CONTENT_PLAN;

    if (useAI && LOVABLE_API_KEY && persona) {
      // Use AI to generate personalized content plan
      console.log(`Generating AI content plan for ${influencer.name}`);

      const systemPrompt = `You are a social media strategist. Generate a content plan for an influencer.
Return ONLY valid JSON with this exact structure:
{
  "weekly_mix": {"StaticPhoto": number, "SelfiePhoto": number, "Reel": number, "Carousel": number, "Story": number},
  "posts_per_week": number (3-7),
  "stories_per_week": number (2-5),
  "posting_days": [0-6] (0=Sunday, 1=Monday...),
  "best_times": {
    "feed": {"start": "HH:MM", "end": "HH:MM"},
    "story": {"start": "HH:MM", "end": "HH:MM"},
    "reel": {"start": "HH:MM", "end": "HH:MM"}
  },
  "pillars_rotation": "balanced" or "weighted",
  "format_variety": boolean,
  "avoid_consecutive_same_format": boolean,
  "reasoning": "brief explanation of choices"
}`;

      const userPrompt = `Create a content plan for this influencer:
- Name: ${influencer.name}
- Niche: ${influencer.niche}
- Bio: ${persona.bio || "Not defined"}
- Voice style: ${persona.voice_style || "Not defined"}
- Content pillars: ${persona.content_pillars || "Not defined"}
- Target audience: Based on niche

Consider:
1. Best practices for ${influencer.niche} niche
2. Optimal posting frequency to avoid burnout
3. Format mix that maximizes engagement
4. Best times for the target audience`;

      try {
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
          }),
        });

        if (aiResponse.ok) {
          const aiData = await aiResponse.json();
          const content = aiData.choices?.[0]?.message?.content || "";
          
          // Extract JSON from response
          const jsonMatch = content.match(/\{[\s\S]*\}/);
          if (jsonMatch) {
            const aiPlan = JSON.parse(jsonMatch[0]);
            contentPlan = {
              ...DEFAULT_CONTENT_PLAN,
              ...aiPlan,
              weekly_mix: { ...DEFAULT_CONTENT_PLAN.weekly_mix, ...aiPlan.weekly_mix },
              best_times: { ...DEFAULT_CONTENT_PLAN.best_times, ...aiPlan.best_times },
            };
            console.log("AI content plan generated successfully");
          } else {
            throw new Error("No valid JSON in AI response");
          }
        } else {
          throw new Error(`AI request failed: ${aiResponse.status}`);
        }
      } catch (aiError) {
        console.error("AI generation failed, using niche-based defaults:", aiError);
        // Fallback to niche-based defaults
        const nicheAdjustments = NICHE_ADJUSTMENTS[influencer.niche] || {};
        contentPlan = { ...DEFAULT_CONTENT_PLAN, ...nicheAdjustments };
      }
    } else {
      // Use niche-based defaults (fast, no AI cost)
      console.log(`Using niche-based defaults for ${influencer.name} (${influencer.niche})`);
      const nicheAdjustments = NICHE_ADJUSTMENTS[influencer.niche] || {};
      contentPlan = { 
        ...DEFAULT_CONTENT_PLAN, 
        ...nicheAdjustments,
        weekly_mix: { ...DEFAULT_CONTENT_PLAN.weekly_mix, ...nicheAdjustments.weekly_mix },
        best_times: { ...DEFAULT_CONTENT_PLAN.best_times, ...nicheAdjustments.best_times },
      };
    }

    // Save to database
    const { error: updateError } = await supabase
      .from("influencers")
      .update({
        content_plan: contentPlan,
        content_plan_source: "ai_default",
        content_plan_generated_at: new Date().toISOString(),
      })
      .eq("id", influencerId);

    if (updateError) {
      console.error("Error saving content plan:", updateError);
      return new Response(JSON.stringify({ error: "Failed to save content plan" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Log activity
    await supabase.from("activity_logs").insert({
      influencer_id: influencerId,
      event_type: "ContentPlanGenerated",
      message: `Content plan ${useAI ? "generated with AI" : "set from niche defaults"} for ${influencer.name}`,
      payload: { content_plan: contentPlan, method: useAI ? "ai" : "niche_default" },
    });

    return new Response(JSON.stringify({ 
      success: true, 
      content_plan: contentPlan,
      source: useAI ? "ai" : "niche_default"
    }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  } catch (error) {
    console.error("Error in generate-content-plan:", error);
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
