/**
 * shareboost-sync-analytics v6
 *
 * =====================================================
 * ENDPOINT: POST /social-media-posting/statistics?locationId={locationId}
 * =====================================================
 * - locationId vai como QUERY PARAM
 * - startDate/endDate NÃO são aceitos — API usa os últimos 7 dias automaticamente
 * - Body: { profileIds: string[], platforms: string[] }
 *
 * V6 additions:
 *  - Post-level metrics: upserts into content_item_metrics
 *  - Followers carry-forward fix (never overwrite with 0)
 *  - Shareboost connection status flag per influencer
 */

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-session-token, x-internal-cron",
};

const LC_BASE = "https://services.leadconnectorhq.com/social-media-posting";
const LC_VERSION = "2021-07-28";

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
  );

  console.log("=== shareboost-sync-analytics v6 started ===");

  let targetInfluencerId: string | null = null;
  let dryRun = false;
  try {
    const body = await req.json().catch(() => ({}));
    targetInfluencerId = body?.influencer_id || null;
    dryRun = body?.dry_run === true;
  } catch { /* no-op */ }

  // Load integration for Influencer OS (default client)
  const { data: integration } = await supabase
    .from("shareboost_integrations")
    .select("id, location_id, access_token, brand_client_id")
    .eq("brand_client_id", "00000000-0000-0000-0000-000000000001")
    .single();

  if (!integration?.access_token || !integration?.location_id) {
    return new Response(JSON.stringify({ error: "No valid Influencer OS integration found" }), {
      status: 404,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const token = integration.access_token;
  const locationId = integration.location_id;

  // Load influencer → shareboost account links (with profileId)
  let linksQuery = supabase
    .from("influencer_shareboost_links")
    .select(`
      influencer_id,
      shareboost_accounts(
        id,
        account_id,
        display_name,
        shareboost_profile_id,
        platform,
        meta
      )
    `)
    .eq("enabled", true);

  if (targetInfluencerId) {
    linksQuery = linksQuery.eq("influencer_id", targetInfluencerId);
  }

  const { data: links } = await linksQuery;

  if (!links?.length) {
    return new Response(JSON.stringify({ error: "No enabled Shareboost links found" }), {
      status: 404,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  // Filter to instagram accounts only, extract profileId
  const targets: Array<{
    influencerId: string;
    profileId: string;
    accountRowId: string;
    displayName: string;
  }> = [];

  for (const link of links) {
    const acc = link.shareboost_accounts as any;
    if (!acc || acc.platform !== "instagram") continue;

    const profileId = acc.shareboost_profile_id || acc.meta?.profileId;

    if (!profileId) {
      console.warn(`⚠️ No profileId for account ${acc.display_name} — skipping`);
      continue;
    }

    targets.push({
      influencerId: link.influencer_id,
      profileId,
      accountRowId: acc.id,
      displayName: acc.display_name,
    });
  }

  if (!targets.length) {
    return new Response(JSON.stringify({ error: "No Instagram accounts with profileId found" }), {
      status: 404,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  console.log(`Processing ${targets.length} Instagram accounts via /statistics + /accounts`);

  // ── Fetch real followers from /accounts endpoint ──
  const accountFollowers = await fetchAccountFollowers({ locationId, token });
  console.log(`  Account followers map: ${JSON.stringify(accountFollowers)}`);

  const endDate = new Date();
  const startDate = new Date(Date.now() - 7 * 86400000);
  const startDateStr = startDate.toISOString().slice(0, 10);
  const endDateStr = endDate.toISOString().slice(0, 10);

  const results: any[] = [];

  for (const target of targets) {
    console.log(`\n→ Processing: ${target.displayName} (profileId: ${target.profileId})`);

    const statsResult = await fetchStatistics({
      locationId,
      token,
      profileId: target.profileId,
      startDate: startDateStr,
      endDate: endDateStr,
    });

    // Enrich followers from /accounts endpoint
    const realFollowers = accountFollowers[target.profileId] ?? accountFollowers[target.displayName] ?? null;
    if (realFollowers !== null && statsResult.success && statsResult.metrics) {
      console.log(`  Enriching followers from /accounts: ${statsResult.metrics.followers} → ${realFollowers}`);
      statsResult.metrics.followers = realFollowers;
    }

    const syncedAt = new Date().toISOString();
    const accountUpdateData: any = {
      last_analytics_sync_at: syncedAt,
    };

    if (!statsResult.success) {
      console.error(`❌ ${target.displayName}: ${statsResult.error}`);
      accountUpdateData.last_analytics_status = "error";
      accountUpdateData.last_analytics_error = statsResult.error;
      if (statsResult.traceId) accountUpdateData.last_analytics_trace_id = statsResult.traceId;

      await supabase
        .from("shareboost_accounts")
        .update(accountUpdateData)
        .eq("id", target.accountRowId);

      results.push({
        influencer_id: target.influencerId,
        account: target.displayName,
        success: false,
        error: statsResult.error,
        raw_status: statsResult.rawStatus,
      });
      continue;
    }

    const m = statsResult.metrics!;
    console.log(`✅ ${target.displayName}: followers=${m.followers}, impressions=${m.impressions}, likes=${m.likes}, comments=${m.comments}, reach=${m.reach}`);

    if (!dryRun) {
      // Get existing row to avoid overwriting with nulls/zeros
      const { data: existing } = await supabase
        .from("influencer_metrics_sim")
        .select("followers_count, following_count, reach_7d")
        .eq("influencer_id", target.influencerId)
        .maybeSingle();

      // Followers carry-forward: NEVER overwrite with 0 if we had a real value
      const rawFollowersValue = m.followers;
      const followersUnavailable = m.followers === 0;
      let followersCount = m.followers;
      let followersSource = "api";
      
      if (followersUnavailable && existing?.followers_count && existing.followers_count > 0) {
        followersCount = existing.followers_count;
        followersSource = "carry_forward";
        console.log(`  ⚠️ API returned followers=0, carrying forward previous value: ${followersCount}`);
      }
      
      const reach7d = m.reach > 0 ? m.reach : (existing?.reach_7d ?? 0);
      const likes7d = m.likes;
      const comments7d = m.comments;
      const impressions7d = m.impressions;
      const postsCount = m.posts > 0 ? m.posts : 0;

      // Engagement rate: ((likes + comments) / max(followers, 1)) * 100
      const engagementRate =
        followersCount > 0
          ? parseFloat((((likes7d + comments7d) / followersCount) * 100).toFixed(2))
          : 0;

      const tier = calculateTier(followersCount);

      const { error: upsertErr } = await supabase
        .from("influencer_metrics_sim")
        .upsert({
          influencer_id: target.influencerId,
          followers_count: followersCount,
          following_count: existing?.following_count ?? 0,
          posts_count: postsCount,
          reach_7d: reach7d,
          impressions_7d: impressions7d,
          profile_visits_7d: m.profileVisits ?? 0,
          likes_7d: likes7d,
          comments_7d: comments7d,
          saves_7d: m.saves ?? 0,
          shares_7d: m.shares ?? 0,
          engagement_rate: engagementRate,
          tier,
          updated_at: syncedAt,
          last_synced_at: syncedAt,
          last_sync_source: "shareboost_statistics",
          raw_followers_value: rawFollowersValue,
          followers_source: followersSource,
        }, { onConflict: "influencer_id" });

      if (upsertErr) {
        console.error(`DB upsert error for ${target.displayName}:`, upsertErr.message);
      }

      // === POST-LEVEL METRICS ===
      if (statsResult.postPerformance && statsResult.postPerformance.length > 0) {
        await ingestPostLevelMetrics({
          supabase,
          influencerId: target.influencerId,
          profileId: target.profileId,
          posts: statsResult.postPerformance,
          syncedAt,
        });
      } else {
        console.log(`  No post-level performance data available for ${target.displayName}`);
      }

      // Update diagnostics note for followers unavailability
      if (followersUnavailable) {
        accountUpdateData.last_analytics_error = "followers_unavailable_carry_forward";
      }
    }

    accountUpdateData.last_analytics_status = "success";
    if (statsResult.traceId) accountUpdateData.last_analytics_trace_id = statsResult.traceId;

    await supabase
      .from("shareboost_accounts")
      .update(accountUpdateData)
      .eq("id", target.accountRowId);

    results.push({
      influencer_id: target.influencerId,
      account: target.displayName,
      success: true,
      dry_run: dryRun,
      metrics: statsResult.metrics,
      post_performance_count: statsResult.postPerformance?.length ?? 0,
      trace_id: statsResult.traceId,
      raw_payload_preview: statsResult.rawPreview,
    });
  }

  const syncedCount = results.filter((r) => r.success).length;
  console.log(`\n=== Done: ${syncedCount}/${results.length} synced ===`);

  return new Response(
    JSON.stringify({
      success: true,
      synced: syncedCount,
      total: results.length,
      date_range: { start: startDateStr, end: endDateStr },
      results,
    }),
    { headers: { ...corsHeaders, "Content-Type": "application/json" } }
  );
});

// ============================================================
// Ingest post-level metrics into content_item_metrics
// ============================================================
async function ingestPostLevelMetrics(opts: {
  supabase: any;
  influencerId: string;
  profileId: string;
  posts: PostPerformanceItem[];
  syncedAt: string;
}) {
  const { supabase, influencerId, profileId, posts, syncedAt } = opts;

  // Fetch recently published content items for this influencer (last 30 days)
  const { data: publishedJobs } = await supabase
    .from("publish_jobs")
    .select("id, content_item_id, platform_post_id, lc_post_id, created_at, updated_at")
    .eq("influencer_id", influencerId)
    .eq("status", "Posted")
    .eq("platform", "shareboost")
    .order("updated_at", { ascending: false })
    .limit(30);

  console.log(`  Post-level: ${posts.length} posts from API, ${publishedJobs?.length ?? 0} published jobs in DB`);

  for (const post of posts) {
    // Try to match by lc_post_id / platform_post_id
    let contentItemId: string | null = null;
    let matchMethod: string = "none";
    let matchConfidence = 0;

    if (post.postId && publishedJobs) {
      const match = publishedJobs.find(
        (j: any) => j.lc_post_id === post.postId || j.platform_post_id === post.postId
      );
      if (match) {
        contentItemId = match.content_item_id;
        matchMethod = "externalPostId";
        matchConfidence = 100;
      }
    }

    // Fallback: match by published_at window (±30 min) against most recent jobs
    if (!contentItemId && post.publishedAt && publishedJobs?.length > 0) {
      const postTime = new Date(post.publishedAt).getTime();
      const match = publishedJobs.find((j: any) => {
        const jobTime = new Date(j.updated_at).getTime();
        return Math.abs(postTime - jobTime) < 30 * 60 * 1000; // 30 min window
      });
      if (match) {
        contentItemId = match.content_item_id;
        matchMethod = "fingerprint";
        matchConfidence = 75;
      }
    }

    // Last resort: heuristic sequential match
    if (!contentItemId && publishedJobs && publishedJobs.length > 0) {
      const idx = posts.indexOf(post);
      if (idx < publishedJobs.length) {
        contentItemId = publishedJobs[idx].content_item_id;
        matchMethod = "heuristic";
        matchConfidence = 40;
      }
    }

    if (!contentItemId) {
      console.log(`  Skipping post ${post.postId} — no matching content item`);
      continue;
    }

    const followersForEngagement = Math.max(post.followers ?? 1, 1);
    const engRate = parseFloat(
      (((post.likes + post.comments) / followersForEngagement) * 100).toFixed(2)
    );

    const hasMetrics = (post.reach ?? 0) > 0 || (post.impressions ?? 0) > 0 || (post.likes ?? 0) > 0;
    const metricsAvailability = hasMetrics ? "available" : "processing";

    const { error } = await supabase
      .from("content_item_metrics")
      .upsert({
        content_item_id: contentItemId,
        platform: "instagram",
        shareboost_profile_id: profileId,
        shareboost_post_ref: post.postId ?? null,
        published_at: post.publishedAt ?? null,
        reach: post.reach ?? 0,
        impressions: post.impressions ?? 0,
        likes: post.likes ?? 0,
        comments: post.comments ?? 0,
        shares: post.shares ?? 0,
        saves: post.saves ?? 0,
        engagement_rate: engRate,
        last_synced_at: syncedAt,
        source: "shareboost_statistics",
        metrics_availability: metricsAvailability,
        content_type: post.contentType ?? null,
        match_method: matchMethod,
        match_confidence: matchConfidence,
      }, { onConflict: "content_item_id,platform" });

    if (error) {
      console.error(`  DB error upserting post metrics for content ${contentItemId}:`, error.message);
    } else {
      console.log(`  ✅ Post metrics saved for content ${contentItemId} (likes=${post.likes}, reach=${post.reach}, method=${matchMethod}@${matchConfidence}%)`);
    }
  }
}

// ============================================================
// Types
// ============================================================
interface PostPerformanceItem {
  postId?: string;
  publishedAt?: string;
  contentType?: string;
  reach: number;
  impressions: number;
  likes: number;
  comments: number;
  shares: number;
  saves: number;
  followers?: number;
}

interface StatsResult {
  success: boolean;
  error?: string;
  rawStatus?: number;
  traceId?: string;
  rawPreview?: string;
  metrics?: {
    followers: number;
    impressions: number;
    likes: number;
    comments: number;
    shares: number;
    saves: number;
    reach: number;
    posts: number;
    profileVisits: number;
  };
  postPerformance?: PostPerformanceItem[];
}

// ============================================================
// Call LC /statistics endpoint
// ============================================================
async function fetchStatistics(opts: {
  locationId: string;
  token: string;
  profileId: string;
  startDate: string;
  endDate: string;
}): Promise<StatsResult> {
  const { locationId, token, profileId, startDate, endDate } = opts;

  const url = `${LC_BASE}/statistics?locationId=${locationId}`;
  const payload = {
    profileIds: [profileId],
    platforms: ["instagram"],
  };

  console.log(`  POST ${url}`, JSON.stringify(payload));

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        Version: LC_VERSION,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    const traceId = res.headers.get("x-request-id") || res.headers.get("trace-id") || undefined;
    const rawBody = await res.text();
    console.log(`  Response status: ${res.status}`);
    console.log(`  Response preview: ${rawBody.slice(0, 800)}`);

    if (!res.ok) {
      return await fetchStatisticsGet({ locationId, token, profileId, startDate, endDate, traceId, rawStatus: res.status });
    }

    let data: any;
    try { data = JSON.parse(rawBody); } catch {
      return { success: false, error: `Invalid JSON response`, rawStatus: res.status };
    }

    return parseStatisticsResponse(data, traceId, rawBody);

  } catch (e: any) {
    return { success: false, error: `Network error: ${e.message}` };
  }
}

async function fetchStatisticsGet(opts: {
  locationId: string;
  token: string;
  profileId: string;
  startDate: string;
  endDate: string;
  traceId?: string;
  rawStatus?: number;
}): Promise<StatsResult> {
  const { locationId, token, profileId, startDate, endDate } = opts;

  const params = new URLSearchParams({
    profileIds: profileId,
    platforms: "instagram",
    startDate,
    endDate,
  });

  const url = `${LC_BASE}/${locationId}/statistics?${params}`;
  console.log(`  GET fallback: ${url}`);

  try {
    const res = await fetch(url, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        Version: LC_VERSION,
      },
    });

    const traceId = res.headers.get("x-request-id") || res.headers.get("trace-id") || opts.traceId;
    const rawBody = await res.text();
    console.log(`  GET status: ${res.status}, preview: ${rawBody.slice(0, 500)}`);

    if (!res.ok) {
      return {
        success: false,
        error: `LC /statistics returned ${res.status} (POST) and ${opts.rawStatus ?? '?'} (GET). Raw: ${rawBody.slice(0, 300)}`,
        rawStatus: res.status,
        traceId,
      };
    }

    let data: any;
    try { data = JSON.parse(rawBody); } catch {
      return { success: false, error: `Invalid JSON response (GET)`, rawStatus: res.status, traceId };
    }

    return parseStatisticsResponse(data, traceId, rawBody);

  } catch (e: any) {
    return { success: false, error: `GET network error: ${e.message}` };
  }
}

function parseStatisticsResponse(data: any, traceId?: string, rawBody?: string): StatsResult {
  console.log("  Full response keys:", Object.keys(data || {}).join(", "));

  const results = data?.results || data;
  const totals = results?.totals || {};
  const breakdowns = results?.breakdowns || {};

  // Followers: check all possible paths
  let followers = 0;
  const platformTotals = results?.platformTotals || {};
  
  if (totals?.followers > 0) {
    followers = totals.followers;
  } else if (breakdowns?.followers?.total > 0) {
    followers = breakdowns.followers.total;
  } else if (platformTotals?.followers?.instagram?.total > 0) {
    followers = platformTotals.followers.instagram.total;
  } else if (platformTotals?.followers?.instagram > 0) {
    followers = platformTotals.followers.instagram;
  }
  // If followers is still 0, try demographics totals (sum of gender groups = real follower count)
  if (followers === 0) {
    const demographics = results?.demographics;
    if (demographics?.gender?.totals) {
      const genderTotals = demographics.gender.totals;
      let demographicSum = 0;
      for (const gender of Object.values(genderTotals) as any[]) {
        demographicSum += gender?.total ?? 0;
      }
      if (demographicSum > 0) {
        followers = demographicSum;
        console.log(`  Using demographics gender sum for followers: ${followers}`);
      }
    }
  }
  // Last resort: check series for last value
  if (followers === 0) {
    const series = platformTotals?.followers?.instagram?.series;
    if (Array.isArray(series) && series.length > 0) {
      const lastVal = series[series.length - 1];
      if (lastVal > 0) {
        followers = lastVal;
        console.log(`  Using last series value for followers: ${followers}`);
      }
    }
  }

  let impressions = totals?.impressions ?? breakdowns?.impressions?.total ?? 0;
  let likes = totals?.likes ?? 0;
  let comments = totals?.comments ?? 0;
  let posts = totals?.posts ?? breakdowns?.posts?.total ?? 0;
  let reach = breakdowns?.reach?.total ?? 0;

  // Engagement from breakdowns if needed
  const engBreakdown = breakdowns?.engagement;
  if (engBreakdown) {
    const igLikes: number[] = engBreakdown?.instagram?.likes || [];
    const igComments: number[] = engBreakdown?.instagram?.comments || [];
    if (likes === 0 && igLikes.length) {
      likes = igLikes.reduce((a: number, b: number) => a + b, 0);
    }
    if (comments === 0 && igComments.length) {
      comments = igComments.reduce((a: number, b: number) => a + b, 0);
    }
  }

  const shares = 0;
  const saves = 0;
  const profileVisits = 0;

  // === Post performance parsing ===
  // LC may return postPerformance, topPosts, or posts array
  const postPerformance: PostPerformanceItem[] = [];
  const rawPosts = results?.postPerformance || results?.topPosts || results?.posts || [];

  if (Array.isArray(rawPosts)) {
    for (const p of rawPosts) {
      postPerformance.push({
        postId: p.postId || p.id || p._id || undefined,
        publishedAt: p.publishedAt || p.createdAt || p.published_at || undefined,
        reach: p.reach ?? p.stats?.reach ?? 0,
        impressions: p.impressions ?? p.stats?.impressions ?? 0,
        likes: p.likes ?? p.stats?.likes ?? 0,
        comments: p.comments ?? p.stats?.comments ?? 0,
        shares: p.shares ?? p.stats?.shares ?? 0,
        saves: p.saves ?? p.stats?.saves ?? 0,
        followers: followers,
      });
    }
  }

  const hasData = followers > 0 || impressions > 0 || likes > 0 || posts > 0 || reach > 0;

  console.log(`  Parsed: followers=${followers}, impressions=${impressions}, likes=${likes}, comments=${comments}, posts=${posts}, reach=${reach}`);
  console.log(`  Post performance entries: ${postPerformance.length}`);

  if (!hasData) {
    console.warn("  ⚠️ Response parsed but all metrics are 0. Raw preview:", rawBody?.slice(0, 500));
  }

  return {
    success: true,
    traceId,
    rawPreview: rawBody?.slice(0, 600),
    metrics: {
      followers,
      impressions,
      likes,
      comments,
      shares,
      saves,
      reach,
      posts,
      profileVisits,
    },
    postPerformance,
  };
}

function calculateTier(followers: number): string {
  if (followers >= 1_000_000) return "mega";
  if (followers >= 100_000) return "macro";
  if (followers >= 10_000) return "mid";
  if (followers >= 1_000) return "micro";
  return "nano";
}

// ============================================================
// Fetch followers count from /accounts endpoint
// Returns a map of profileId/displayName → followers
// ============================================================
async function fetchAccountFollowers(opts: {
  locationId: string;
  token: string;
}): Promise<Record<string, number>> {
  const { locationId, token } = opts;
  const url = `${LC_BASE}/${locationId}/accounts`;
  console.log(`  GET ${url} (fetching account followers)`);

  try {
    const res = await fetch(url, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        Version: LC_VERSION,
      },
    });

    if (!res.ok) {
      const body = await res.text();
      console.warn(`  ⚠️ /accounts returned ${res.status}: ${body.slice(0, 200)}`);
      return {};
    }

    const rawBody = await res.text();
    console.log(`  /accounts raw response (first 1000 chars): ${rawBody.slice(0, 1000)}`);
    
    let data: any;
    try { data = JSON.parse(rawBody); } catch { return {}; }
    const map: Record<string, number> = {};

    // LC returns various structures, try all known ones
    const accounts = data?.accounts || data?.socialMediaAccounts || data || [];
    const list = Array.isArray(accounts) ? accounts : [];

    for (const acc of list) {
      if (acc.platform !== "instagram") continue;

      const followers = acc.followersCount ?? acc.followers_count ?? acc.followers ?? acc.meta?.followersCount ?? 0;
      const profileId = acc.profileId ?? acc.id ?? "";
      const name = acc.name ?? acc.displayName ?? "";

      if (followers > 0) {
        if (profileId) map[profileId] = followers;
        if (name) map[name] = followers;
        console.log(`  Account ${name}: ${followers} followers (profileId: ${profileId})`);
      }
    }

    return map;
  } catch (e: any) {
    console.warn(`  ⚠️ /accounts fetch error: ${e.message}`);
    return {};
  }
}
