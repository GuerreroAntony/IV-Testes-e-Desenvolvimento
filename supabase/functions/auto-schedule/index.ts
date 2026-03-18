import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

// Language to Timezone mapping
const LANGUAGE_TIMEZONE_MAP: Record<string, string> = {
  'pt-BR': 'America/Sao_Paulo',
  'en-US': 'America/New_York',
  'en-GB': 'Europe/London',
  'es-ES': 'Europe/Madrid',
  'es-MX': 'America/Mexico_City',
  'fr-FR': 'Europe/Paris',
  'it-IT': 'Europe/Rome',
};

function resolveTimezone(influencer: any): string {
  // Use explicit timezone if set, otherwise resolve from language
  if (influencer.timezone) return influencer.timezone;
  const language = influencer.language || 'pt-BR';
  return LANGUAGE_TIMEZONE_MAP[language] || 'America/Sao_Paulo';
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

// Get current date in a specific timezone
function getTodayForTimezone(timezone: string): string {
  const now = new Date();
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  });
  return formatter.format(now);
}

// Get timezone offset string (e.g., "-03:00" for São Paulo)
function getTimezoneOffset(timezone: string): string {
  const now = new Date();
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    timeZoneName: 'longOffset'
  });
  const parts = formatter.formatToParts(now);
  const offsetPart = parts.find(p => p.type === 'timeZoneName');
  const offsetStr = offsetPart?.value || 'GMT';
  
  // Parse "GMT-3" or "GMT+5:30" format
  const match = offsetStr.match(/GMT([+-]?)(\d{1,2}):?(\d{2})?/);
  if (match) {
    const sign = match[1] || '+';
    const hours = match[2].padStart(2, '0');
    const minutes = match[3] || '00';
    return `${sign}${hours}:${minutes}`;
  }
  return '-03:00'; // Default to São Paulo
}

function createScheduledDateTime(dateStr: string, timeStr: string, timezone: string): string {
  const { hours, minutes } = parseTime(timeStr);
  const offset = getTimezoneOffset(timezone);
  
  // Create ISO string with the timezone offset
  const isoString = `${dateStr}T${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${Math.floor(Math.random() * 60).toString().padStart(2, '0')}${offset}`;
  
  // Convert to proper ISO format (UTC)
  const date = new Date(isoString);
  return date.toISOString();
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { action, influencerIds, targetDate, targetDates, skipAutomationCheck } = await req.json();
    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    console.log(`Auto-schedule action: ${action}`);

    // Check automation settings
    if (!skipAutomationCheck) {
      const { data: settings } = await supabase
        .from('settings')
        .select('automation_enabled, scheduler_enabled')
        .limit(1)
        .maybeSingle();

      if (settings && (!settings.automation_enabled || !settings.scheduler_enabled)) {
        console.log('[AutoSchedule] Automation paused - aborting');
        
        // Log the block
        await supabase.from('activity_logs').insert({
          event_type: 'AutomationBlocked',
          message: 'Auto-schedule blocked - automation paused',
          payload: { 
            process_name: 'AutoSchedule',
            reason: !settings.automation_enabled ? 'Global automation disabled' : 'Scheduler disabled',
            action
          }
        });

        return new Response(JSON.stringify({ 
          success: false,
          error: 'Automation paused',
          blocked: true,
          results: [],
          summary: { scheduled: 0, skipped: 0, failed: 0 }
        }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
    }

    // Get all scheduled items to check for collisions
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

    // Get influencers with their safety rules and posting rules
    let influencersQuery = supabase
      .from("influencers")
      .select("*, safety_rules(*), posting_rules(*)");
    
    if (influencerIds && influencerIds.length > 0) {
      influencersQuery = influencersQuery.in("id", influencerIds);
    }

    const { data: influencers } = await influencersQuery;
    const activeInfluencers = (influencers || []).filter(i => i.status === "Active");

    const results: any[] = [];

    for (const influencer of activeInfluencers) {
      // Resolve timezone for this influencer
      const timezone = resolveTimezone(influencer);
      const todayForInfluencer = getTodayForTimezone(timezone);
      
      // Use provided dates or calculate based on influencer's timezone
      const dates = targetDates || [targetDate || todayForInfluencer];

      console.log(`Scheduling for ${influencer.handle} in timezone ${timezone}, dates: ${dates.join(', ')}`);

      for (const date of dates) {
        // Check if paused
        const safetyRules = influencer.safety_rules?.[0];
        if (safetyRules?.pause_reason) {
          results.push({
            influencer: influencer.handle,
            date,
            timezone,
            status: "skipped",
            reason: "Paused: " + safetyRules.pause_reason,
          });
          continue;
        }

        const postingRule = influencer.posting_rules?.[0];
        const isBacklogOnly = postingRule?.backlog_only === true && postingRule?.backlog_mode_enabled === true;

        const maxPosts = safetyRules?.max_posts_per_day || 1;

        // Get posting windows from influencer or use defaults
        const feedPostWindow = {
          start: influencer.posting_window_start || '08:30',
          end: influencer.posting_window_end || '21:30'
        };
        const storyWindow = {
          start: '07:00',
          end: '22:30'
        };

        // BACKLOG MODE: Only schedule backlog content when backlog_only is true
        let contentQuery = supabase
          .from("content_items")
          .select("*")
          .eq("influencer_id", influencer.id)
          .order("created_at", { ascending: true });

        if (isBacklogOnly) {
          // In backlog mode: only schedule backlog items, ignore day_key
          contentQuery = contentQuery
            .eq("is_backlog", true)
            .in("status", ["Approved", "Draft"])
            .limit(postingRule.backlog_posts_per_day + postingRule.backlog_stories_per_day);
          
          console.log(`[Backlog] ${influencer.handle}: scheduling backlog content only`);
        } else {
          // Normal mode: schedule by day_key, exclude backlog if backlog_mode not enabled
          contentQuery = contentQuery
            .eq("day_key", date)
            .in("status", ["Approved", "Draft"]);
        }

        const { data: contentItems } = await contentQuery;

        if (!contentItems || contentItems.length === 0) {
          results.push({
            influencer: influencer.handle,
            date,
            timezone,
            status: "skipped",
            reason: isBacklogOnly ? "No backlog content to schedule" : "No content to schedule",
          });
          continue;
        }

        // In backlog mode, use backlog-specific limits
        const effectiveMaxPosts = isBacklogOnly ? (postingRule?.backlog_posts_per_day || 1) : maxPosts;

        // Prioritize Approved items
        const approvedItems = contentItems.filter(i => i.status === "Approved");
        const draftItems = contentItems.filter(i => i.status === "Draft");
        const itemsToSchedule = approvedItems.length > 0 ? approvedItems : draftItems;

        // CAMPAIGN SPACING LOGIC: Separate organic and campaign content
        const organicItems = itemsToSchedule.filter(i => !i.campaign_id);
        const campaignItems = itemsToSchedule.filter(i => !!i.campaign_id);
        
        // Smart interleaving: Ensure campaigns don't dominate the feed
        // Rule: Max 1 campaign post per day, always interspersed with organic
        const orderedItems: typeof itemsToSchedule = [];
        
        // If we have organic content, prioritize it
        if (organicItems.length > 0) {
          // Add organic first
          orderedItems.push(...organicItems);
          // Then add campaign (max 1 per day to maintain authenticity)
          if (campaignItems.length > 0) {
            orderedItems.push(campaignItems[0]);
          }
        } else {
          // Only campaign content - still limit to avoid spammy feel
          orderedItems.push(...campaignItems.slice(0, 1));
        }

        // Separate FeedPosts and Stories from ordered items
        const effectiveMaxStories = isBacklogOnly ? (postingRule?.backlog_stories_per_day || 1) : 1;
        const feedPosts = orderedItems.filter(i => i.type === "FeedPost").slice(0, effectiveMaxPosts);
        const stories = orderedItems.filter(i => i.type === "Story").slice(0, effectiveMaxStories);

        // Schedule FeedPosts
        for (const item of feedPosts) {
          const windowStart = item.scheduled_window_start || feedPostWindow.start;
          const windowEnd = item.scheduled_window_end || feedPostWindow.end;

          let scheduledAt: string | null = null;
          let attempts = 0;
          let expandedWindow = { start: windowStart, end: windowEnd };

          while (!scheduledAt && attempts < 20) {
            const timeStr = getRandomTimeInWindow(expandedWindow.start, expandedWindow.end);
            const candidateDateTime = createScheduledDateTime(date, timeStr, timezone);
            const candidateDate = new Date(candidateDateTime);
            const key = `${date}-${candidateDate.getHours()}-${candidateDate.getMinutes()}`;

            if (!scheduledMinutes.has(key)) {
              scheduledAt = candidateDateTime;
              scheduledMinutes.add(key);
            } else {
              attempts++;
              if (attempts === 10) {
                // Expand window by 20 minutes on each side
                const startTime = parseTime(expandedWindow.start);
                const endTime = parseTime(expandedWindow.end);
                expandedWindow.start = formatTime(Math.max(6, startTime.hours), startTime.minutes);
                expandedWindow.end = formatTime(Math.min(22, endTime.hours + 1), endTime.minutes);
              }
            }
          }

          if (scheduledAt) {
            await supabase
              .from("content_items")
              .update({
                status: "Scheduled",
                scheduled_at: scheduledAt,
                scheduled_window_start: windowStart,
                scheduled_window_end: windowEnd,
                timezone: timezone,
              })
              .eq("id", item.id);

            const isCampaign = !!item.campaign_id;
            await supabase.from("activity_logs").insert({
              influencer_id: influencer.id,
              event_type: "Scheduled",
              message: `${isCampaign ? 'Campaign' : 'Organic'} item scheduled in ${timezone}`,
              payload: {
                content_item_id: item.id,
                influencer_handle: influencer.handle,
                scheduled_at: scheduledAt,
                local_time: getRandomTimeInWindow(windowStart, windowEnd),
                timezone: timezone,
                window_start: windowStart,
                window_end: windowEnd,
                type: item.type,
                source: isCampaign ? 'campaign' : 'organic',
                campaign_id: item.campaign_id || null,
              },
            });

            results.push({
              influencer: influencer.handle,
              date,
              timezone,
              type: item.type,
              source: isCampaign ? 'campaign' : 'organic',
              status: "scheduled",
              scheduled_at: scheduledAt,
            });
          } else {
            results.push({
              influencer: influencer.handle,
              date,
              timezone,
              type: item.type,
              status: "failed",
              reason: "Could not find collision-free slot",
            });
          }
        }

        // Schedule Stories
        for (const item of stories) {
          const windowStart = item.scheduled_window_start || storyWindow.start;
          const windowEnd = item.scheduled_window_end || storyWindow.end;

          let scheduledAt: string | null = null;
          let attempts = 0;

          while (!scheduledAt && attempts < 20) {
            const timeStr = getRandomTimeInWindow(windowStart, windowEnd);
            const candidateDateTime = createScheduledDateTime(date, timeStr, timezone);
            const candidateDate = new Date(candidateDateTime);
            const key = `${date}-${candidateDate.getHours()}-${candidateDate.getMinutes()}`;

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
                scheduled_window_start: windowStart,
                scheduled_window_end: windowEnd,
                timezone: timezone,
              })
              .eq("id", item.id);

            const isCampaign = !!item.campaign_id;
            await supabase.from("activity_logs").insert({
              influencer_id: influencer.id,
              event_type: "Scheduled",
              message: `${isCampaign ? 'Campaign' : 'Organic'} story scheduled in ${timezone}`,
              payload: {
                content_item_id: item.id,
                influencer_handle: influencer.handle,
                scheduled_at: scheduledAt,
                timezone: timezone,
                source: isCampaign ? 'campaign' : 'organic',
                campaign_id: item.campaign_id || null,
              },
            });

            results.push({
              influencer: influencer.handle,
              date,
              timezone,
              type: "Story",
              source: isCampaign ? 'campaign' : 'organic',
              status: "scheduled",
              scheduled_at: scheduledAt,
            });
          }
        }
      }
    }

    console.log("Auto-schedule results:", results);

    return new Response(JSON.stringify({
      success: true,
      results,
      summary: {
        scheduled: results.filter(r => r.status === "scheduled").length,
        skipped: results.filter(r => r.status === "skipped").length,
        failed: results.filter(r => r.status === "failed").length,
      },
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  } catch (error) {
    console.error("Error in auto-schedule:", error);
    return new Response(JSON.stringify({
      error: error instanceof Error ? error.message : "Unknown error",
    }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
