import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
  );

  try {
    const STUCK_THRESHOLD_MINUTES = 30;
    const cutoff = new Date(Date.now() - STUCK_THRESHOLD_MINUTES * 60 * 1000).toISOString();

    // Find jobs stuck in "Publishing" for more than threshold
    const { data: stuckJobs, error: stuckErr } = await supabase
      .from("publish_jobs")
      .select("id, influencer_id, content_item_id, created_at, status, influencers(name, handle)")
      .eq("status", "Publishing")
      .lt("updated_at", cutoff);

    if (stuckErr) throw stuckErr;

    // Also find jobs that failed recently (last hour)
    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString();
    const { data: failedJobs, error: failErr } = await supabase
      .from("publish_jobs")
      .select("id, influencer_id, content_item_id, last_error, influencers(name, handle)")
      .eq("status", "Failed")
      .gte("updated_at", oneHourAgo);

    if (failErr) throw failErr;

    const stuckCount = stuckJobs?.length ?? 0;
    const failedCount = failedJobs?.length ?? 0;
    const totalIssues = stuckCount + failedCount;

    if (totalIssues === 0) {
      // Resolve any existing unresolved alerts of this type
      await supabase
        .from("system_alerts")
        .update({ is_resolved: true, resolved_at: new Date().toISOString(), resolved_by: "auto" })
        .eq("alert_type", "publishing_stuck")
        .eq("is_resolved", false);

      return new Response(
        JSON.stringify({ status: "healthy", stuck: 0, failed: 0 }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Build affected influencers summary
    const affectedInfluencers = new Set<string>();
    stuckJobs?.forEach((j: any) => {
      const name = j.influencers?.name || j.influencers?.handle || "Desconhecido";
      affectedInfluencers.add(name);
    });
    failedJobs?.forEach((j: any) => {
      const name = j.influencers?.name || j.influencers?.handle || "Desconhecido";
      affectedInfluencers.add(name);
    });

    const influencerList = Array.from(affectedInfluencers).slice(0, 5).join(", ");
    const moreCount = affectedInfluencers.size > 5 ? ` +${affectedInfluencers.size - 5}` : "";

    // Check if there's already an unresolved alert to avoid duplicates
    const { data: existing } = await supabase
      .from("system_alerts")
      .select("id")
      .eq("alert_type", "publishing_stuck")
      .eq("is_resolved", false)
      .limit(1);

    if (existing && existing.length > 0) {
      // Update existing alert with fresh data
      await supabase
        .from("system_alerts")
        .update({
          title: `⚠️ ${totalIssues} publicações com problema`,
          message: `${stuckCount} travadas há +${STUCK_THRESHOLD_MINUTES}min, ${failedCount} falharam na última hora.\n\nInfluencers afetados: ${influencerList}${moreCount}`,
          metadata: {
            stuck_count: stuckCount,
            failed_count: failedCount,
            stuck_job_ids: stuckJobs?.map((j: any) => j.id) ?? [],
            failed_job_ids: failedJobs?.map((j: any) => j.id) ?? [],
            checked_at: new Date().toISOString(),
          },
          is_read: false,
          updated_at: new Date().toISOString(),
        })
        .eq("id", existing[0].id);
    } else {
      // Create new alert
      await supabase.from("system_alerts").insert({
        alert_type: "publishing_stuck",
        severity: stuckCount > 5 ? "critical" : "warning",
        title: `⚠️ ${totalIssues} publicações com problema`,
        message: `${stuckCount} travadas há +${STUCK_THRESHOLD_MINUTES}min, ${failedCount} falharam na última hora.\n\nInfluencers afetados: ${influencerList}${moreCount}`,
        metadata: {
          stuck_count: stuckCount,
          failed_count: failedCount,
          stuck_job_ids: stuckJobs?.map((j: any) => j.id) ?? [],
          failed_job_ids: failedJobs?.map((j: any) => j.id) ?? [],
          checked_at: new Date().toISOString(),
        },
      });
    }

    return new Response(
      JSON.stringify({ status: "unhealthy", stuck: stuckCount, failed: failedCount }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    console.error("Health check error:", err);
    return new Response(
      JSON.stringify({ error: String(err) }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
