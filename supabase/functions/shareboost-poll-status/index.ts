import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const LEADCONNECTOR_API = "https://services.leadconnectorhq.com/social-media-posting";
const MAX_POLL_ATTEMPTS = 60;
// Auto-promote threshold: if a job has been Publishing for > 5 min with an API ack, mark as Posted
const AUTO_PROMOTE_MINUTES = 5;

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const supabase = createClient(supabaseUrl, supabaseKey);

  try {
    console.log("=== Shareboost Poll Status Started ===");

    const now = new Date().toISOString();
    const autoPromoteCutoff = new Date(Date.now() - AUTO_PROMOTE_MINUTES * 60 * 1000).toISOString();

    // SAFETY: Never poll jobs already Posted — only poll Publishing jobs
    const { data: jobs, error: jobsError } = await supabase
      .from("publish_jobs")
      .select("id, content_item_id, influencer_id, platform_post_id, status, attempts, http_status, confirmation_source, created_at, updated_at")
      .eq("status", "Publishing")
      .eq("platform", "shareboost")
      .or(`next_poll_at.is.null,next_poll_at.lte.${now}`)
      .limit(20);

    if (jobsError) throw jobsError;

    if (!jobs || jobs.length === 0) {
      console.log("No jobs to poll");
      return new Response(JSON.stringify({ message: "No jobs to poll", polled: 0 }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    console.log(`Found ${jobs.length} jobs to poll`);

    const results: any[] = [];

    for (const job of jobs) {
      try {
        const currentAttempts = (job.attempts || 0) + 1;

        // =========================================================
        // AUTO-PROMOTE: If job has been Publishing for > 5 min AND
        // the API returned 200/201 (http_status exists), mark as Posted.
        // This handles the case where LC response IDs don't match post list.
        // =========================================================
        if (job.http_status && job.http_status >= 200 && job.http_status < 300) {
          const jobAge = Date.now() - new Date(job.updated_at || job.created_at).getTime();
          if (jobAge > AUTO_PROMOTE_MINUTES * 60 * 1000 || currentAttempts > 3) {
            console.log(`Job ${job.id}: auto-promoting to Posted (API returned ${job.http_status}, age=${Math.round(jobAge/60000)}min)`);
            
            await supabase
              .from("publish_jobs")
              .update({
                status: "Posted",
                last_checked_at: now,
                attempts: currentAttempts,
                confirmation_source: "auto_promote",
                state_transition: "Publishing -> Posted (auto-promote)",
                finished_at: now,
              })
              .eq("id", job.id);

            await supabase
              .from("content_items")
              .update({ status: "Published", published_at: now, publish_pipeline_status: "Published" })
              .eq("id", job.content_item_id);

            await supabase
              .from("content_queue")
              .update({ status: "published" })
              .eq("content_item_id", job.content_item_id)
              .eq("platform", "shareboost");

            await supabase.from("activity_logs").insert({
              influencer_id: job.influencer_id,
              event_type: "PublishSuccess",
              message: "Content auto-promoted to Published (API had confirmed acceptance)",
              payload: { job_id: job.id, content_id: job.content_item_id, confirmation_source: "auto_promote" },
            });

            results.push({ job_id: job.id, status: "auto_promoted" });
            continue;
          }
        }

        // Max attempts check
        if (currentAttempts > MAX_POLL_ATTEMPTS) {
          // If API accepted (200/201), promote instead of failing
          if (job.http_status && job.http_status >= 200 && job.http_status < 300) {
            await supabase
              .from("publish_jobs")
              .update({
                status: "Posted",
                last_checked_at: now,
                attempts: currentAttempts,
                confirmation_source: "timeout_promote",
                state_transition: "Publishing -> Posted (timeout-promote, API was 2xx)",
                finished_at: now,
              })
              .eq("id", job.id);

            await supabase
              .from("content_items")
              .update({ status: "Published", published_at: now, publish_pipeline_status: "Published" })
              .eq("id", job.content_item_id);

            results.push({ job_id: job.id, status: "timeout_promoted" });
            continue;
          }

          await supabase
            .from("publish_jobs")
            .update({
              status: "Failed",
              last_error: "Polling timeout: exceeded max attempts",
              error_code: "POLL_TIMEOUT",
              last_checked_at: now,
              state_transition: "Publishing -> Failed (poll timeout)",
              finished_at: now,
            })
            .eq("id", job.id);

          results.push({ job_id: job.id, status: "timeout" });
          continue;
        }

        // If no platform_post_id, we can't match against post list
        if (!job.platform_post_id) {
          // Auto-promote after a few attempts since we have no ID to poll
          if (currentAttempts > 3) {
            await supabase
              .from("publish_jobs")
              .update({
                status: "Posted",
                last_checked_at: now,
                attempts: currentAttempts,
                confirmation_source: "no_id_promote",
                state_transition: "Publishing -> Posted (no postId available)",
                finished_at: now,
              })
              .eq("id", job.id);

            await supabase
              .from("content_items")
              .update({ status: "Published", published_at: now, publish_pipeline_status: "Published" })
              .eq("id", job.content_item_id);

            results.push({ job_id: job.id, status: "no_id_promoted" });
          } else {
            await supabase
              .from("publish_jobs")
              .update({
                attempts: currentAttempts,
                last_checked_at: now,
                next_poll_at: new Date(Date.now() + 120000).toISOString(),
              })
              .eq("id", job.id);
            results.push({ job_id: job.id, status: "pending", reason: "no_post_id" });
          }
          continue;
        }

        // Try to get credentials for this influencer
        const { data: links } = await supabase
          .from("influencer_shareboost_links")
          .select("*, shareboost_accounts(id, account_id, shareboost_integrations(location_id, access_token))")
          .eq("influencer_id", job.influencer_id)
          .eq("enabled", true)
          .limit(1);

        const account = links?.[0] ? (links[0] as any).shareboost_accounts : null;
        const integration = account?.shareboost_integrations;

        if (!integration?.access_token || !integration?.location_id) {
          // No credentials — auto-promote after a few attempts
          if (currentAttempts > 3) {
            await supabase
              .from("publish_jobs")
              .update({
                status: "Posted",
                confirmation_source: "no_creds_promote",
                state_transition: "Publishing -> Posted (no credentials for polling)",
                finished_at: now,
                attempts: currentAttempts,
              })
              .eq("id", job.id);

            await supabase
              .from("content_items")
              .update({ status: "Published", published_at: now, publish_pipeline_status: "Published" })
              .eq("id", job.content_item_id);

            results.push({ job_id: job.id, status: "no_creds_promoted" });
          } else {
            results.push({ job_id: job.id, status: "skipped", reason: "no_credentials" });
          }
          continue;
        }

        // Fetch recent posts for matching
        let recentPosts: any[] = [];
        try {
          const response = await fetch(
            `${LEADCONNECTOR_API}/${integration.location_id}/posts/list`,
            {
              method: "POST",
              headers: {
                Authorization: `Bearer ${integration.access_token}`,
                Version: "2021-07-28",
                "Content-Type": "application/json",
              },
              body: JSON.stringify({
                skip: "0",
                limit: "50",
                includeUsers: "false",
                accounts: account.account_id,
              }),
            }
          );

          if (response.ok) {
            const data = await response.json();
            recentPosts = data.posts || data.data || [];
          } else {
            const errText = await response.text().catch(() => "");
            console.error(`List posts error ${response.status}: ${errText.slice(0, 300)}`);
          }
        } catch (err) {
          console.error(`Failed to list posts:`, err);
        }

        // Try to match
        const traceId = job.platform_post_id;
        let matchedPost = recentPosts.find((p: any) =>
          p.traceId === traceId ||
          p._id === traceId ||
          p.id === traceId
        );

        if (!matchedPost && recentPosts.length > 0) {
          // If no direct match after several attempts, auto-promote
          if (currentAttempts > 5) {
            console.log(`Job ${job.id}: no match after ${currentAttempts} attempts, auto-promoting`);
            await supabase
              .from("publish_jobs")
              .update({
                status: "Posted",
                confirmation_source: "no_match_promote",
                state_transition: "Publishing -> Posted (no match in post list after retries)",
                finished_at: now,
                attempts: currentAttempts,
              })
              .eq("id", job.id);

            await supabase
              .from("content_items")
              .update({ status: "Published", published_at: now, publish_pipeline_status: "Published" })
              .eq("id", job.content_item_id);

            await supabase
              .from("content_queue")
              .update({ status: "published" })
              .eq("content_item_id", job.content_item_id)
              .eq("platform", "shareboost");

            results.push({ job_id: job.id, status: "no_match_promoted" });
            continue;
          }

          const backoffMs = Math.min(currentAttempts * 120000, 600000);
          await supabase
            .from("publish_jobs")
            .update({
              attempts: currentAttempts,
              last_checked_at: now,
              next_poll_at: new Date(Date.now() + backoffMs).toISOString(),
            })
            .eq("id", job.id);

          results.push({ job_id: job.id, status: "pending", reason: "no_match_in_list" });
          continue;
        }

        if (matchedPost) {
          const externalStatus = (matchedPost.status || "").toLowerCase();
          console.log(`Job ${job.id}: matched post ${matchedPost._id}, status=${externalStatus}`);

          if (externalStatus === "published" || externalStatus === "success" || externalStatus === "completed") {
            const permalink = matchedPost.permalink || matchedPost.url || null;
            const actualPostId = matchedPost._id || matchedPost.id;

            await supabase
              .from("publish_jobs")
              .update({
                status: "Posted",
                platform_permalink: permalink,
                platform_post_id: actualPostId,
                lc_post_id: actualPostId,
                last_checked_at: now,
                attempts: currentAttempts,
                confirmation_source: "poll_confirmed",
                state_transition: "Publishing -> Posted (poll confirmed)",
                finished_at: now,
              })
              .eq("id", job.id);

            await supabase
              .from("content_items")
              .update({ status: "Published", published_at: now, publish_pipeline_status: "Published" })
              .eq("id", job.content_item_id);

            await supabase
              .from("content_queue")
              .update({ status: "published" })
              .eq("content_item_id", job.content_item_id)
              .eq("platform", "shareboost");

            await supabase.from("activity_logs").insert({
              influencer_id: job.influencer_id,
              event_type: "PublishSuccess",
              message: "Content confirmed published via Shareboost poll",
              payload: { job_id: job.id, content_id: job.content_item_id, permalink, actual_post_id: actualPostId },
            });

            results.push({ job_id: job.id, status: "posted", permalink });
          } else if (externalStatus === "failed" || externalStatus === "error") {
            const errorMsg = matchedPost.errorMessage || matchedPost.error || "Post failed on platform";

            await supabase
              .from("publish_jobs")
              .update({
                status: "Failed",
                last_error: errorMsg,
                error_code: "PLATFORM_FAILED",
                error_response_summary: JSON.stringify(matchedPost).slice(0, 500),
                last_checked_at: now,
                attempts: currentAttempts,
                state_transition: "Publishing -> Failed (platform reported failure)",
                finished_at: now,
              })
              .eq("id", job.id);

            results.push({ job_id: job.id, status: "failed", error: errorMsg });
          } else {
            await supabase
              .from("publish_jobs")
              .update({
                attempts: currentAttempts,
                last_checked_at: now,
                next_poll_at: new Date(Date.now() + 120000).toISOString(),
              })
              .eq("id", job.id);

            results.push({ job_id: job.id, status: "pending", externalStatus });
          }
        } else {
          // No posts at all returned — auto-promote after retries
          if (currentAttempts > 5) {
            await supabase
              .from("publish_jobs")
              .update({
                status: "Posted",
                confirmation_source: "empty_list_promote",
                state_transition: "Publishing -> Posted (empty post list after retries)",
                finished_at: now,
                attempts: currentAttempts,
              })
              .eq("id", job.id);

            await supabase
              .from("content_items")
              .update({ status: "Published", published_at: now, publish_pipeline_status: "Published" })
              .eq("id", job.content_item_id);

            results.push({ job_id: job.id, status: "empty_list_promoted" });
          } else {
            await supabase
              .from("publish_jobs")
              .update({
                attempts: currentAttempts,
                last_checked_at: now,
                next_poll_at: new Date(Date.now() + 120000).toISOString(),
              })
              .eq("id", job.id);
            results.push({ job_id: job.id, status: "pending", reason: "empty_post_list" });
          }
        }

      } catch (pollErr: unknown) {
        const msg = pollErr instanceof Error ? pollErr.message : "Unknown";
        console.error(`Poll error for job ${job.id}:`, pollErr);
        results.push({ job_id: job.id, status: "error", reason: msg });
      }
    }

    console.log("=== Shareboost Poll Status Completed ===");

    return new Response(JSON.stringify({ polled: results.length, results }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  } catch (error: unknown) {
    console.error("Shareboost poll error:", error);
    const message = error instanceof Error ? error.message : "Unknown error";
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
