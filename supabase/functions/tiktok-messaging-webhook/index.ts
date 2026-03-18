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

  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

  try {
    // TikTok webhook verification (GET)
    if (req.method === "GET") {
      const url = new URL(req.url);
      const challenge = url.searchParams.get("challenge");
      if (challenge) {
        console.log("[TikTok Messaging] Webhook verification, challenge:", challenge);
        return new Response(challenge, { status: 200, headers: { "Content-Type": "text/plain" } });
      }
      return new Response("OK", { status: 200 });
    }

    // Handle incoming message (POST)
    const body = await req.json();
    console.log("[TikTok Messaging] Webhook received:", JSON.stringify(body));

    // TikTok Business Messaging webhook format
    const event = body.event || body.type;

    if (event === "receive_message" || body.content) {
      const senderId = body.from_user_id || body.sender?.open_id || body.open_id;
      const senderUsername = body.from_user_name || body.sender?.display_name || "unknown";
      const messageText = body.content?.text || body.text || body.content || "";
      const messageType = body.content?.message_type || body.message_type || "text";
      const conversationId = body.conversation_id || body.thread_id || `${senderId}`;

      if (!senderId) {
        console.error("[TikTok Messaging] No sender ID found");
        return new Response(JSON.stringify({ error: "No sender ID" }), {
          status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Find which influencer this message is for
      // Match by open_id in platform_connections
      const { data: connections } = await supabase
        .from("platform_connections")
        .select("influencer_id, platform_user_id")
        .eq("platform", "tiktok")
        .eq("is_connected", true);

      // For now, route to the first connected TikTok account
      // In production, TikTok webhook includes the receiver's open_id
      const receiverOpenId = body.to_user_id || body.receiver?.open_id;
      let influencerId: string | null = null;

      if (receiverOpenId && connections) {
        const match = connections.find((c: any) => c.platform_user_id === receiverOpenId);
        if (match) influencerId = match.influencer_id;
      }

      if (!influencerId && connections && connections.length > 0) {
        influencerId = connections[0].influencer_id;
      }

      if (!influencerId) {
        console.error("[TikTok Messaging] No matching influencer found");
        return new Response(JSON.stringify({ error: "No matching influencer" }), {
          status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Save inbound message
      const { error: insertError } = await supabase.from("dm_conversations").insert({
        influencer_id: influencerId,
        platform: "tiktok",
        sender_id: senderId,
        sender_username: senderUsername,
        message_text: messageText,
        message_type: messageType,
        direction: "inbound",
        thread_id: conversationId,
        is_read: false,
        metadata: { raw_event: body },
      });

      if (insertError) {
        console.error("[TikTok Messaging] Insert error:", insertError);
        throw insertError;
      }

      console.log(`[TikTok Messaging] Saved inbound message from ${senderUsername} for influencer ${influencerId}`);

      // Log activity
      await supabase.from("activity_logs").insert({
        influencer_id: influencerId,
        event_type: "MessageReceived",
        message: `[TikTok DM] Message from @${senderUsername}: ${messageText.substring(0, 100)}`,
        payload: { senderId, senderUsername, platform: "tiktok", threadId: conversationId },
      });

      return new Response(JSON.stringify({ success: true, saved: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Unknown event
    console.log("[TikTok Messaging] Unknown event type:", event);
    return new Response(JSON.stringify({ success: true, ignored: true }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error("[TikTok Messaging] Error:", message);
    return new Response(JSON.stringify({ error: message }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
