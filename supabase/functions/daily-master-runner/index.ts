import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');

// Time windows for scheduling
const TIME_WINDOWS = [
  { name: 'morning', start: '08:40', end: '10:25' },
  { name: 'noon', start: '11:10', end: '13:05' },
  { name: 'afternoon', start: '14:30', end: '16:20' },
  { name: 'evening', start: '18:10', end: '20:15' },
];

function getTodayKey(): string {
  const now = new Date();
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  });
  return formatter.format(now);
}

function parseTime(timeStr: string): { hours: number; minutes: number } {
  const [hours, minutes] = timeStr.split(':').map(Number);
  return { hours, minutes };
}

function formatTime(hours: number, minutes: number): string {
  return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
}

function getRandomTimeInWindow(start: string, end: string): string {
  const startTime = parseTime(start);
  const endTime = parseTime(end);
  const startMinutes = startTime.hours * 60 + startTime.minutes;
  const endMinutes = endTime.hours * 60 + endTime.minutes;
  const randomMinutes = startMinutes + Math.floor(Math.random() * (endMinutes - startMinutes));
  return formatTime(Math.floor(randomMinutes / 60), randomMinutes % 60);
}

function createScheduledDateTime(dateStr: string, timeStr: string): string {
  const { hours, minutes } = parseTime(timeStr);
  const date = new Date(dateStr + 'T00:00:00-03:00');
  date.setHours(hours, minutes, Math.floor(Math.random() * 60), 0);
  return date.toISOString();
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
  const today = getTodayKey();

  console.log(`[Master Runner] Starting for ${today}`);

  const stats = {
    date: today,
    influencers_processed: 0,
    content_generated: { personas: 0, feedposts: 0, stories: 0 },
    visuals_generated: 0,
    visuals_skipped: 0,
    items_scheduled: 0,
    items_ready_to_send: 0,
    errors: [] as string[],
    blocked: false,
  };

  try {
    // Get settings first to check automation state
    const { data: settings } = await supabase
      .from("settings")
      .select("*")
      .limit(1)
      .maybeSingle();

    // Check if automation is enabled
    if (settings && !settings.automation_enabled) {
      console.log('[Master Runner] Global automation disabled - aborting');
      
      await supabase.from("activity_logs").insert({
        event_type: "AutomationBlocked",
        message: "Master Runner blocked - automation paused",
        payload: { 
          process_name: "DailyMasterRunner",
          reason: "Global automation disabled",
          date: today
        }
      });

      return new Response(JSON.stringify({ 
        success: false, 
        blocked: true,
        message: "Automation is paused",
        stats: { ...stats, blocked: true }
      }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" }
      });
    }

    // Log start
    await supabase.from("activity_logs").insert({
      event_type: "ContentGenerated",
      message: "Master Runner started",
      payload: { action: "MasterRunnerStarted", date: today }
    });

    const config = {
      auto_generate_content: settings?.auto_generate_content !== false && settings?.content_factory_enabled !== false,
      auto_generate_visual: settings?.auto_generate_visual !== false && settings?.visual_factory_enabled !== false,
      auto_schedule_posts: settings?.auto_schedule_posts !== false && settings?.scheduler_enabled !== false,
      auto_approve_all: settings?.auto_approve_all !== false,
      visual_provider_default: settings?.visual_provider_default || "LovableAI",
      max_visual_jobs_per_run: settings?.max_visual_jobs_per_run || 10,
      default_language: settings?.default_influencer_language || "pt-BR",
    };

    console.log("[Master Runner] Config:", config);

    // Get active influencers
    const { data: influencers, error: infError } = await supabase
      .from("influencers")
      .select("*, safety_rules(*)")
      .eq("status", "Active");

    if (infError) throw infError;
    if (!influencers || influencers.length === 0) {
      console.log("[Master Runner] No active influencers");
      return new Response(JSON.stringify({ success: true, stats }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" }
      });
    }

    console.log(`[Master Runner] Processing ${influencers.length} influencers`);

    // ====================
    // STEP 1: CONTENT GENERATION
    // ====================
    if (config.auto_generate_content) {
      console.log("[Master Runner] Step 1: Content Generation");

      for (const influencer of influencers) {
        // Skip paused influencers
        const safetyRules = influencer.safety_rules?.[0];
        if (safetyRules?.pause_reason) {
          console.log(`[Master Runner] Skipping paused influencer: ${influencer.name}`);
          continue;
        }

        const resolvedLanguage = influencer.language || config.default_language;
        stats.influencers_processed++;

        try {
          // Check/generate persona
          const { data: persona } = await supabase
            .from("personas")
            .select("*")
            .eq("influencer_id", influencer.id)
            .maybeSingle();

          if (!persona || !persona.bio) {
            console.log(`[Master Runner] Generating persona for ${influencer.name}`);
            const personaResp = await fetch(`${SUPABASE_URL}/functions/v1/generate-persona`, {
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
            });

            if (personaResp.ok) {
              stats.content_generated.personas++;
              await new Promise(r => setTimeout(r, 1000));
            } else {
              const errText = await personaResp.text();
              stats.errors.push(`Persona ${influencer.name}: ${errText}`);
            }
          }

          // Check existing content
          const { data: existingContent } = await supabase
            .from("content_items")
            .select("type")
            .eq("influencer_id", influencer.id)
            .eq("day_key", today)
            .in("status", ["Draft", "Approved", "Scheduled", "Published"]);

          const hasFeedPost = existingContent?.some(c => c.type === "FeedPost");
          const hasStory = existingContent?.some(c => c.type === "Story");

          // Generate FeedPost
          if (!hasFeedPost) {
            console.log(`[Master Runner] Generating FeedPost for ${influencer.name}`);
            const feedResp = await fetch(`${SUPABASE_URL}/functions/v1/generate-content`, {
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
                contentType: "FeedPost",
                language: resolvedLanguage,
              }),
            });

            if (feedResp.ok) {
              stats.content_generated.feedposts++;
              await supabase.from("activity_logs").insert({
                influencer_id: influencer.id,
                event_type: "ContentGenerated",
                message: "FeedPost generated",
                payload: { type: "FeedPost", day_key: today }
              });
            } else {
              stats.errors.push(`FeedPost ${influencer.name}: ${await feedResp.text()}`);
            }
            await new Promise(r => setTimeout(r, 2000));
          }

          // Generate Story
          if (!hasStory) {
            console.log(`[Master Runner] Generating Story for ${influencer.name}`);
            const storyResp = await fetch(`${SUPABASE_URL}/functions/v1/generate-content`, {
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
                contentType: "Story",
                language: resolvedLanguage,
              }),
            });

            if (storyResp.ok) {
              stats.content_generated.stories++;
              await supabase.from("activity_logs").insert({
                influencer_id: influencer.id,
                event_type: "ContentGenerated",
                message: "Story generated",
                payload: { type: "Story", day_key: today }
              });
            } else {
              stats.errors.push(`Story ${influencer.name}: ${await storyResp.text()}`);
            }
            await new Promise(r => setTimeout(r, 2000));
          }

        } catch (err) {
          stats.errors.push(`Content ${influencer.name}: ${err}`);
        }
      }
    }

    // ====================
    // STEP 2: VISUAL GENERATION
    // ====================
    if (config.auto_generate_visual) {
      console.log("[Master Runner] Step 2: Visual Generation");

      // Get content items needing visuals
      const { data: contentItems } = await supabase
        .from("content_items")
        .select("id, influencer_id, media_prompt")
        .eq("day_key", today)
        .in("status", ["Draft", "Approved"])
        .not("media_prompt", "is", null)
        .in("visual_status", ["None", "VisualFailed"])
        .limit(config.max_visual_jobs_per_run);

      if (contentItems && contentItems.length > 0) {
        console.log(`[Master Runner] Processing ${contentItems.length} visual jobs`);

        for (const item of contentItems) {
          if (stats.visuals_generated >= config.max_visual_jobs_per_run) {
            console.log("[Master Runner] Visual limit reached");
            stats.visuals_skipped++;
            await supabase.from("activity_logs").insert({
              event_type: "ContentGenerated",
              message: "Visual limit reached for this run",
              payload: { action: "VisualLimitReached", limit: config.max_visual_jobs_per_run }
            });
            break;
          }

          try {
            // Mark as generating
            await supabase
              .from("content_items")
              .update({ visual_status: "VisualGenerating" })
              .eq("id", item.id);

            // Get persona visual guidelines
            const { data: persona } = await supabase
              .from("personas")
              .select("visual_guidelines")
              .eq("influencer_id", item.influencer_id)
              .single();

            // ANTI-UI: Clean prompt without Instagram terminology
            const cleanGuidelines = (persona?.visual_guidelines || "Modern, clean, professional quality")
              .replace(/Instagram[- ]?ready/gi, 'professional quality')
              .replace(/for Instagram/gi, '');
            const imagePrompt = `${item.media_prompt}. Style: ${cleanGuidelines}. Ultra high resolution, professional photography, 1:1 aspect ratio, clean photorealistic photo.`;

            console.log(`[Master Runner] Generating visual for item ${item.id}`);

            if (!LOVABLE_API_KEY) {
              throw new Error("LOVABLE_API_KEY not configured");
            }

            const aiResp = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
              method: "POST",
              headers: {
                Authorization: `Bearer ${LOVABLE_API_KEY}`,
                "Content-Type": "application/json",
              },
              body: JSON.stringify({
                model: "google/gemini-2.5-flash-image-preview",
                messages: [{ role: "user", content: imagePrompt }],
                modalities: ["image", "text"]
              }),
            });

            if (!aiResp.ok) {
              throw new Error(`AI error: ${aiResp.status}`);
            }

            const aiData = await aiResp.json();
            const imageUrl = aiData.choices?.[0]?.message?.images?.[0]?.image_url?.url;

            if (!imageUrl) {
              throw new Error("No image returned");
            }

            // Update content item
            await supabase
              .from("content_items")
              .update({
                visual_status: "VisualGenerated",
                visual_asset_url: imageUrl,
                visual_provider: "LovableAI",
                visual_error: null,
                approval_status: config.auto_approve_all ? "AutoApproved" : "NeedsReview",
                needs_approval: !config.auto_approve_all
              })
              .eq("id", item.id);

            stats.visuals_generated++;

            await supabase.from("activity_logs").insert({
              influencer_id: item.influencer_id,
              event_type: "ContentGenerated",
              message: "Visual generated",
              payload: { action: "VisualGenerated", content_item_id: item.id, provider: "LovableAI" }
            });

            // Rate limiting
            await new Promise(r => setTimeout(r, 3000));

          } catch (err) {
            console.error(`[Master Runner] Visual error for ${item.id}:`, err);
            await supabase
              .from("content_items")
              .update({
                visual_status: "VisualFailed",
                visual_error: err instanceof Error ? err.message : "Unknown error"
              })
              .eq("id", item.id);
            stats.errors.push(`Visual ${item.id}: ${err}`);
          }
        }
      }
    }

    // ====================
    // STEP 3: AUTO-APPROVAL (already done in Step 2)
    // ====================
    console.log("[Master Runner] Step 3: Auto-approval (handled in Step 2)");

    // ====================
    // STEP 4: SCHEDULING
    // ====================
    if (config.auto_schedule_posts) {
      console.log("[Master Runner] Step 4: Scheduling");

      // Get ready items
      const { data: readyItems } = await supabase
        .from("content_items")
        .select("*, influencer:influencers(*, safety_rules(*))")
        .eq("day_key", today)
        .eq("visual_status", "VisualGenerated")
        .eq("approval_status", "AutoApproved")
        .in("status", ["Draft", "Approved"]);

      if (readyItems && readyItems.length > 0) {
        // Get existing scheduled times
        const { data: existingScheduled } = await supabase
          .from("content_items")
          .select("scheduled_at")
          .eq("status", "Scheduled")
          .not("scheduled_at", "is", null);

        const scheduledMinutes = new Set(
          (existingScheduled || []).map(item => {
            if (!item.scheduled_at) return null;
            const date = new Date(item.scheduled_at);
            return `${date.toISOString().split('T')[0]}-${date.getHours()}-${date.getMinutes()}`;
          }).filter(Boolean)
        );

        // Group by influencer
        const byInfluencer = new Map<string, typeof readyItems>();
        for (const item of readyItems) {
          const infId = (item.influencer as any)?.id;
          if (!infId) continue;
          if (!byInfluencer.has(infId)) byInfluencer.set(infId, []);
          byInfluencer.get(infId)!.push(item);
        }

        for (const [infId, items] of byInfluencer) {
          const influencer = (items[0].influencer as any);
          const safetyRules = influencer?.safety_rules?.[0];
          
          if (safetyRules?.pause_reason) continue;

          const maxPosts = safetyRules?.max_posts_per_day || 1;
          const feedPosts = items.filter(i => i.type === "FeedPost").slice(0, maxPosts);
          const stories = items.filter(i => i.type === "Story").slice(0, 1);

          const dateHash = today.split('-').reduce((a: number, b: string) => a + parseInt(b), 0);
          const infHash = influencer?.name?.length || 0;

          for (const item of [...feedPosts, ...stories]) {
            const windowIndex = (dateHash + infHash + (item.type === "Story" ? 2 : 0)) % TIME_WINDOWS.length;
            const window = TIME_WINDOWS[windowIndex];

            let scheduledAt: string | null = null;
            let attempts = 0;

            while (!scheduledAt && attempts < 20) {
              const timeStr = getRandomTimeInWindow(window.start, window.end);
              const candidateDateTime = createScheduledDateTime(today, timeStr);
              const candidateDate = new Date(candidateDateTime);
              const key = `${today}-${candidateDate.getHours()}-${candidateDate.getMinutes()}`;

              if (!scheduledMinutes.has(key)) {
                scheduledAt = candidateDateTime;
                scheduledMinutes.add(key);
              }
              attempts++;
            }

            if (scheduledAt) {
              await supabase
                .from("content_items")
                .update({
                  status: "Scheduled",
                  scheduled_at: scheduledAt,
                  scheduled_window_start: window.start,
                  scheduled_window_end: window.end,
                })
                .eq("id", item.id);

              stats.items_scheduled++;

              await supabase.from("activity_logs").insert({
                influencer_id: infId,
                event_type: "Scheduled",
                message: `${item.type} scheduled`,
                payload: { content_item_id: item.id, scheduled_at: scheduledAt }
              });
            }
          }
        }
      }
    }

    // ====================
    // STEP 5: READY TO SEND
    // ====================
    console.log("[Master Runner] Step 5: Set ReadyToSend");

    const { data: scheduledItems } = await supabase
      .from("content_items")
      .select("id")
      .eq("day_key", today)
      .eq("status", "Scheduled")
      .neq("publish_pipeline_status", "ReadyToSend");

    if (scheduledItems && scheduledItems.length > 0) {
      await supabase
        .from("content_items")
        .update({ publish_pipeline_status: "ReadyToSend" })
        .in("id", scheduledItems.map(i => i.id));

      stats.items_ready_to_send = scheduledItems.length;

      await supabase.from("activity_logs").insert({
        event_type: "Published",
        message: `${scheduledItems.length} items set to ReadyToSend`,
        payload: { action: "ReadyToSend", count: scheduledItems.length }
      });
    }

    // Log completion
    await supabase.from("activity_logs").insert({
      event_type: "ContentGenerated",
      message: "Master Runner completed",
      payload: { action: "MasterRunnerCompleted", stats }
    });

    console.log("[Master Runner] Completed:", stats);

    return new Response(JSON.stringify({ success: true, stats }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" }
    });

  } catch (error) {
    const errMsg = error instanceof Error ? error.message : "Unknown error";
    console.error("[Master Runner] Fatal error:", errMsg);

    await supabase.from("activity_logs").insert({
      event_type: "Error",
      message: `Master Runner failed: ${errMsg}`,
      payload: { stats, error: errMsg }
    });

    return new Response(JSON.stringify({ error: errMsg, stats }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" }
    });
  }
});
