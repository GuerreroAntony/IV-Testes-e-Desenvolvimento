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

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const supabase = createClient(supabaseUrl, supabaseKey);

  try {
    console.log("=== Shareboost Scheduler Started ===");

    // Get all influencers with auto_publish_enabled and not paused
    const { data: rules, error: rulesErr } = await supabase
      .from("posting_rules")
      .select("*")
      .eq("auto_publish_enabled", true)
      .eq("paused", false);

    if (rulesErr) throw rulesErr;
    if (!rules || rules.length === 0) {
      return new Response(JSON.stringify({ message: "No active posting rules", scheduled: 0 }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    let totalScheduled = 0;

    for (const rule of rules) {
      try {
        // Get ready items for this influencer WITH content type and created_at for chronological ordering
        const { data: rawReadyItems } = await supabase
          .from("content_queue")
          .select("id, content_item_id, priority, content_items!inner(type, created_at, day_key)")
          .eq("influencer_id", rule.influencer_id)
          .eq("status", "ready")
          .eq("platform", "shareboost")
          .limit(50);

        // Sort by priority DESC, then by content created_at ASC (oldest content first for backlog)
        const readyItems = (rawReadyItems || []).sort((a: any, b: any) => {
          const pA = a.priority || 0, pB = b.priority || 0;
          if (pA !== pB) return pB - pA; // higher priority first
          const dateA = new Date(a.content_items?.created_at || 0).getTime();
          const dateB = new Date(b.content_items?.created_at || 0).getTime();
          return dateA - dateB; // oldest content first
        });

        if (!readyItems || readyItems.length === 0) continue;

        // Count already queued/publishing today
        const tz = rule.timezone || "America/Sao_Paulo";
        const todayStart = getTodayStart(tz);
        const todayEnd = getTodayEnd(tz);

        // Count today's items BY TYPE
        const { data: todayItems } = await supabase
          .from("content_queue")
          .select("id, content_items!inner(type)")
          .eq("influencer_id", rule.influencer_id)
          .in("status", ["queued", "publishing", "published"])
          .gte("scheduled_for", todayStart)
          .lte("scheduled_for", todayEnd);

        const todayByType: Record<string, number> = {};
        for (const item of todayItems || []) {
          const t = (item as any).content_items?.type || "unknown";
          todayByType[t] = (todayByType[t] || 0) + 1;
        }
        const todayCount = Object.values(todayByType).reduce((a, b) => a + b, 0);

        // Use backlog limits when in backlog_only mode
        const maxToday = rule.backlog_only
          ? (rule.backlog_posts_per_day || 3) + (rule.backlog_stories_per_day || 3) + Math.ceil((rule.backlog_reels_per_week || 7) / 7)
          : rule.posts_per_day + rule.stories_per_day;
        const remainingSlots = Math.max(0, maxToday - todayCount);

        if (remainingSlots === 0) continue;

        // Get last scheduled time for gap calculation
        const { data: lastScheduled } = await supabase
          .from("content_queue")
          .select("scheduled_for")
          .eq("influencer_id", rule.influencer_id)
          .in("status", ["queued", "publishing"])
          .not("scheduled_for", "is", null)
          .order("scheduled_for", { ascending: false })
          .limit(1);

        let nextSlot = getNextAvailableSlot(
          lastScheduled?.[0]?.scheduled_for || null,
          rule.allowed_window_start,
          rule.allowed_window_end,
          rule.min_hours_between_posts,
          tz
        );

        // === DIVERSE TYPE DISTRIBUTION ===
        // Group ready items by type
        const byType: Record<string, typeof readyItems> = {};
        for (const item of readyItems) {
          const t = (item as any).content_items?.type || "unknown";
          if (!byType[t]) byType[t] = [];
          byType[t].push(item);
        }

        // Per-type daily limits (backlog vs normal)
        const typeLimits: Record<string, number> = rule.backlog_only
          ? {
              FeedPost: rule.backlog_posts_per_day || 3,
              Story: rule.backlog_stories_per_day || 3,
              ReelVideo: Math.ceil((rule.backlog_reels_per_week || 7) / 7),
            }
          : {
              FeedPost: rule.posts_per_day || 1,
              Story: rule.stories_per_day || 2,
              ReelVideo: 1,
            };

        // Build schedule: round-robin across types, 1 of each first
        const toSchedule: typeof readyItems = [];
        const typeKeys = Object.keys(byType);
        // Sort by types that have least today first (ensures diversity)
        typeKeys.sort((a, b) => (todayByType[a] || 0) - (todayByType[b] || 0));

        // Round 1: pick 1 from each type that hasn't hit its daily limit
        for (const t of typeKeys) {
          if (toSchedule.length >= remainingSlots) break;
          const usedToday = todayByType[t] || 0;
          const limit = typeLimits[t] || 1;
          if (usedToday < limit && byType[t].length > 0) {
            toSchedule.push(byType[t].shift()!);
          }
        }

        // Round 2+: fill remaining slots, still respecting per-type limits
        let added = true;
        while (added && toSchedule.length < remainingSlots) {
          added = false;
          for (const t of typeKeys) {
            if (toSchedule.length >= remainingSlots) break;
            const usedToday = (todayByType[t] || 0) + toSchedule.filter(
              (s) => (s as any).content_items?.type === t
            ).length;
            const limit = typeLimits[t] || 1;
            if (usedToday < limit && byType[t] && byType[t].length > 0) {
              toSchedule.push(byType[t].shift()!);
              added = true;
            }
          }
        }

        console.log(`Influencer ${rule.influencer_id}: scheduling ${toSchedule.length} items (types: ${toSchedule.map(s => (s as any).content_items?.type).join(', ')})`);
        // Allow scheduling up to tomorrow's end of window (so overnight scheduling works)
        const tomorrowEndStr = getTodayStr(tz);
        const tomorrowEnd = new Date(localTimeToUtc(tomorrowEndStr, rule.allowed_window_end, tz).getTime() + 86400000);

        for (const item of toSchedule) {
          // Allow scheduling into tomorrow, but not further
          if (new Date(nextSlot) > tomorrowEnd) break;

          await supabase
            .from("content_queue")
            .update({ status: "queued", scheduled_for: nextSlot, updated_at: new Date().toISOString() })
            .eq("id", item.id);

          totalScheduled++;

          // Advance to next slot
          nextSlot = new Date(new Date(nextSlot).getTime() + rule.min_hours_between_posts * 3600000).toISOString();
        }
      } catch (ruleErr) {
        console.error(`Scheduler error for influencer ${rule.influencer_id}:`, ruleErr);
      }
    }

    console.log(`=== Scheduler completed: ${totalScheduled} items scheduled ===`);

    return new Response(JSON.stringify({ scheduled: totalScheduled }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  } catch (error: unknown) {
    console.error("Scheduler error:", error);
    const message = error instanceof Error ? error.message : "Unknown error";
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});

/**
 * Get the UTC offset in milliseconds for a given IANA timezone.
 */
function getTimezoneOffsetMs(tz: string): number {
  const now = new Date();
  // Get the local date/time parts in the target timezone
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit",
    hour12: false,
  }).formatToParts(now);

  const get = (type: string) => parseInt(parts.find(p => p.type === type)?.value || "0");
  const localInTz = new Date(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
  // Offset = UTC time - local time in tz (approximate, good enough for scheduling)
  return now.getTime() - localInTz.getTime();
}

/**
 * Convert a local time string (e.g. "08:00:00") on a given date in a timezone to a UTC ISO string.
 */
function localTimeToUtc(dateStr: string, timeStr: string, tz: string): Date {
  // Parse as if UTC, then adjust by offset
  const naive = new Date(`${dateStr}T${timeStr}`);
  const offsetMs = getTimezoneOffsetMs(tz);
  return new Date(naive.getTime() + offsetMs);
}

function getTodayStr(tz: string): string {
  const now = new Date();
  const fmt = new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" });
  return fmt.format(now);
}

function getTodayStart(tz: string): string {
  const dateStr = getTodayStr(tz);
  return localTimeToUtc(dateStr, "00:00:00", tz).toISOString();
}

function getTodayEnd(tz: string): string {
  const dateStr = getTodayStr(tz);
  return localTimeToUtc(dateStr, "23:59:59", tz).toISOString();
}

function getNextAvailableSlot(
  lastScheduledFor: string | null,
  windowStart: string,
  windowEnd: string,
  minHoursBetween: number,
  tz: string
): string {
  const now = new Date();
  const todayStr = getTodayStr(tz);

  const windowStartTime = localTimeToUtc(todayStr, windowStart, tz);
  const windowEndTime = localTimeToUtc(todayStr, windowEnd, tz);

  let candidate = now > windowStartTime ? now : windowStartTime;

  if (lastScheduledFor) {
    const afterLast = new Date(new Date(lastScheduledFor).getTime() + minHoursBetween * 3600000);
    if (afterLast > candidate) candidate = afterLast;
  }

  if (candidate < windowStartTime) candidate = windowStartTime;
  if (candidate > windowEndTime) {
    // Push to next day window start
    const nextDay = new Date(windowStartTime.getTime() + 86400000);
    candidate = nextDay;
  }

  return candidate.toISOString();
}
