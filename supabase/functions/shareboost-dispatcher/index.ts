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
    console.log("=== Shareboost Dispatcher Started ===");

    const now = new Date().toISOString();

    // Get queued items where scheduled_for <= now
    const { data: items, error: itemsErr } = await supabase
      .from("content_queue")
      .select("id, content_item_id, influencer_id")
      .eq("status", "queued")
      .eq("platform", "shareboost")
      .lte("scheduled_for", now)
      .order("scheduled_for", { ascending: true })
      .limit(10);

    if (itemsErr) throw itemsErr;

    if (!items || items.length === 0) {
      return new Response(JSON.stringify({ message: "No items to dispatch", dispatched: 0 }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    console.log(`Found ${items.length} items to dispatch`);
    let dispatched = 0;

    for (const item of items) {
      try {
        // Call shareboost-publish internally
        const publishResponse = await fetch(
          `${supabaseUrl}/functions/v1/shareboost-publish`,
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${supabaseKey}`,
              "Content-Type": "application/json",
              "x-internal-cron": "true",
            },
            body: JSON.stringify({ contentItemId: item.content_item_id }),
          }
        );

        const publishData = await publishResponse.json();

        if (publishResponse.ok && !publishData.error) {
          dispatched++;
          console.log(`Dispatched content ${item.content_item_id}: jobId=${publishData.jobId}`);
        } else if (publishData.idempotent) {
          // Already publishing/posted - update queue status accordingly
          await supabase
            .from("content_queue")
            .update({ status: "publishing", publish_job_id: publishData.jobId })
            .eq("id", item.id);
          dispatched++;
        } else {
          // Failed to dispatch
          await supabase
            .from("content_queue")
            .update({ status: "failed", error_message: publishData.error || "Dispatch failed" })
            .eq("id", item.id);
          console.error(`Dispatch failed for ${item.content_item_id}:`, publishData.error);
        }
      } catch (dispatchErr) {
        console.error(`Dispatch error for ${item.content_item_id}:`, dispatchErr);
        await supabase
          .from("content_queue")
          .update({ status: "failed", error_message: dispatchErr instanceof Error ? dispatchErr.message : "Unknown" })
          .eq("id", item.id);
      }
    }

    console.log(`=== Dispatcher completed: ${dispatched}/${items.length} dispatched ===`);

    return new Response(JSON.stringify({ dispatched, total: items.length }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  } catch (error: unknown) {
    console.error("Dispatcher error:", error);
    const message = error instanceof Error ? error.message : "Unknown error";
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
