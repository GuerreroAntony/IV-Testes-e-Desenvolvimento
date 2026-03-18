import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-api-key",
};

function mapPostType(
  type: string,
  format: string | null,
  sourceType: string | null
): "feed" | "stories" | "reels" {
  if (sourceType === "imported") return "reels";
  if (type === "Story") return "stories";
  if (type === "ReelVideo" || format === "VideoShort") return "reels";
  return "feed";
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  // Auth via x-api-key header
  const apiKey = req.headers.get("x-api-key");
  const expectedKey = Deno.env.get("POSTING_QUEUE_API_KEY");
  if (!apiKey || apiKey !== expectedKey) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
  );

  const url = new URL(req.url);

  // ──────────────── GET: list pending posts ────────────────
  if (req.method === "GET") {
    const influencerId = url.searchParams.get("influencer_id");

    let query = supabase
      .from("content_items")
      .select(
        "id, influencer_id, type, format, source_type, status, caption_v1, hashtags, scheduled_at, visual_asset_url, video_asset_url, publish_pipeline_status, platform_targets"
      )
      .eq("status", "Approved")
      .eq("publish_pipeline_status", "pending")
      .order("scheduled_at", { ascending: true, nullsFirst: false });

    if (influencerId) {
      query = query.eq("influencer_id", influencerId);
    }

    const { data, error } = await query;
    if (error) {
      return new Response(JSON.stringify({ error: error.message }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const result = (data || []).map((item: any) => ({
      id: item.id,
      influencer_id: item.influencer_id,
      media_url: item.video_asset_url || item.visual_asset_url,
      caption: item.caption_v1 || "",
      hashtags: item.hashtags
        ? item.hashtags
            .split(/[\s,]+/)
            .map((h: string) => h.replace(/^#/, "").trim())
            .filter(Boolean)
        : [],
      post_type: mapPostType(item.type, item.format, item.source_type),
      scheduled_at: item.scheduled_at,
      status: "pending",
      platform_targets: item.platform_targets || ["instagram"],
    }));

    return new Response(JSON.stringify({ data: result }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  // ──────────────── PATCH: mark as posted ────────────────
  if (req.method === "PATCH") {
    const body = await req.json();
    const { id, external_post_id } = body;

    if (!id) {
      return new Response(
        JSON.stringify({ error: "Missing required field: id" }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const { error } = await supabase
      .from("content_items")
      .update({
        publish_pipeline_status: "posted",
        published_at: new Date().toISOString(),
        status: "Published",
      })
      .eq("id", id);

    if (error) {
      return new Response(JSON.stringify({ error: error.message }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Log the posting event
    if (external_post_id) {
      await supabase.from("activity_logs").insert({
        event_type: "content_published",
        message: `Content posted externally (ID: ${external_post_id})`,
        payload: { content_item_id: id, external_post_id },
      });
    }

    return new Response(
      JSON.stringify({ success: true, id, status: "posted" }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }

  return new Response(JSON.stringify({ error: "Method not allowed" }), {
    status: 405,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
});
