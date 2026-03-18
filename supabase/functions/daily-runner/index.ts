import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

// Fire-and-forget: dispatch a single generate-content call without waiting for completion
function fireGenerateContent(
  influencer: any,
  contentType: string,
  resolvedLanguage: string,
): void {
  fetch(`${SUPABASE_URL}/functions/v1/generate-content`, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      influencerId: influencer.id,
      name: influencer.name,
      niche: influencer.niche,
      tone: influencer.tone,
      contentType,
      language: resolvedLanguage,
    }),
  }).then(r => r.text().catch(() => '')).catch(err => {
    console.error(`[Daily Runner] Fire-and-forget error for ${influencer.name} ${contentType}: ${err}`);
  });
}

// Fire-and-forget: dispatch persona generation without waiting
function fireGeneratePersona(
  influencer: any,
  resolvedLanguage: string,
): void {
  fetch(`${SUPABASE_URL}/functions/v1/generate-persona`, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      influencerId: influencer.id,
      name: influencer.name,
      niche: influencer.niche,
      tone: influencer.tone,
      language: resolvedLanguage,
    }),
  }).then(r => r.text().catch(() => '')).catch(err => {
    console.error(`[Daily Runner] Fire-and-forget persona error for ${influencer.name}: ${err}`);
  });
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

  // Check automation settings
  const { data: settings } = await supabase
    .from('settings')
    .select('automation_enabled, content_factory_enabled, default_influencer_language')
    .limit(1)
    .maybeSingle();

  if (settings && (!settings.automation_enabled || !settings.content_factory_enabled)) {
    console.log('[Daily Runner] Automation paused - aborting');
    await supabase.from('activity_logs').insert({
      event_type: 'AutomationBlocked',
      message: 'Daily runner blocked - automation paused',
      payload: { process_name: 'DailyRunner' }
    });
    return new Response(JSON.stringify({ success: false, message: 'Automation paused' }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  // Calculate today in BRT
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric', month: '2-digit', day: '2-digit',
  });
  const today = formatter.format(new Date());
  const defaultLanguage = settings?.default_influencer_language || "pt-BR";

  console.log(`[Daily Runner] Starting for ${today}`);

  try {
    // Get all active influencers
    const { data: allInfluencers, error: influencersError } = await supabase
      .from("influencers")
      .select("id, name, niche, tone, language, posting_frequency, status")
      .eq("status", "Active");

    if (influencersError) throw new Error(`Fetch influencers failed: ${influencersError.message}`);
    if (!allInfluencers?.length) {
      return new Response(JSON.stringify({ success: true, message: "No active influencers" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Filter by posting frequency
    const dayOfWeek = new Date().getDay();
    const isWeekday = dayOfWeek >= 1 && dayOfWeek <= 5;

    const influencers = allInfluencers.filter((inf: any) => {
      const freq = inf.posting_frequency || 'Daily';
      if (freq === 'Daily') return true;
      if (freq === '5xWeek') return isWeekday;
      if (freq === 'Weekly') return dayOfWeek === 6;
      return true;
    });

    console.log(`[Daily Runner] ${influencers.length}/${allInfluencers.length} influencers scheduled for today`);

    // --- SCALABLE: Check what's needed and dispatch fire-and-forget ---
    // Batch-fetch ALL existing content for today in a SINGLE query
    const influencerIds = influencers.map((inf: any) => inf.id);
    const { data: allTodayContent } = await supabase
      .from("content_items")
      .select("influencer_id, type")
      .in("influencer_id", influencerIds)
      .eq("day_key", today)
      .in("status", ["Draft", "Approved", "Scheduled", "Published"]);

    // Batch-fetch ALL personas in a SINGLE query
    const { data: allPersonas } = await supabase
      .from("personas")
      .select("influencer_id, bio")
      .in("influencer_id", influencerIds);

    // Build lookup maps
    const contentByInfluencer = new Map<string, Set<string>>();
    for (const c of (allTodayContent || [])) {
      if (!contentByInfluencer.has(c.influencer_id)) {
        contentByInfluencer.set(c.influencer_id, new Set());
      }
      contentByInfluencer.get(c.influencer_id)!.add(c.type);
    }

    const personaByInfluencer = new Map<string, boolean>();
    for (const p of (allPersonas || [])) {
      personaByInfluencer.set(p.influencer_id, !!p.bio);
    }

    // Dispatch all needed generations (fire-and-forget)
    let dispatched = { personas: 0, feedposts: 0, stories: 0 };

    for (const inf of influencers) {
      const lang = inf.language || defaultLanguage;
      const existingTypes = contentByInfluencer.get(inf.id) || new Set();
      const hasPersona = personaByInfluencer.get(inf.id) || false;

      // Dispatch persona if missing
      if (!hasPersona) {
        fireGeneratePersona(inf, lang);
        dispatched.personas++;
      }

      // Dispatch FeedPost if missing
      if (!existingTypes.has("FeedPost")) {
        fireGenerateContent(inf, "FeedPost", lang);
        dispatched.feedposts++;
      }

      // Dispatch Story if missing
      if (!existingTypes.has("Story")) {
        fireGenerateContent(inf, "Story", lang);
        dispatched.stories++;
      }
    }

    const stats = {
      date: today,
      mode: 'fire-and-forget',
      influencers_checked: influencers.length,
      dispatched,
    };

    // Log the run
    await supabase.from("activity_logs").insert({
      event_type: "DailyAutoRun",
      message: `Daily content dispatched: ${dispatched.feedposts} posts, ${dispatched.stories} stories, ${dispatched.personas} personas (fire-and-forget)`,
      payload: stats,
    });

    console.log(`[Daily Runner] Done. Dispatched ${dispatched.feedposts} posts, ${dispatched.stories} stories, ${dispatched.personas} personas`);

    return new Response(JSON.stringify({ success: true, stats }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  } catch (error) {
    const msg = error instanceof Error ? error.message : "Unknown error";
    console.error("[Daily Runner] Fatal:", msg);
    await supabase.from("activity_logs").insert({
      event_type: "Error",
      message: `Daily runner failed: ${msg}`,
    });
    return new Response(JSON.stringify({ error: msg }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
