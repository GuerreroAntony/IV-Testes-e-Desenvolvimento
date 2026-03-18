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
    const { conversationId, influencerId, replyText } = await req.json();

    if (!conversationId || !influencerId || !replyText) {
      return new Response(JSON.stringify({ error: "Missing conversationId, influencerId, or replyText" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Get the original message to find sender
    const { data: originalMessage } = await supabase
      .from("dm_conversations")
      .select("*")
      .eq("id", conversationId)
      .single();

    if (!originalMessage) {
      return new Response(JSON.stringify({ error: "Conversation not found" }), {
        status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Get TikTok connection for this influencer
    const { data: connection } = await supabase
      .from("platform_connections")
      .select("*")
      .eq("influencer_id", influencerId)
      .eq("platform", "tiktok")
      .eq("is_connected", true)
      .single();

    if (!connection) {
      return new Response(JSON.stringify({ error: "No active TikTok connection" }), {
        status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Send message via TikTok Business Messaging API
    const sendResponse = await fetch(
      "https://business-api.tiktok.com/open_api/v1.3/business/message/send/",
      {
        method: "POST",
        headers: {
          "Access-Token": connection.access_token,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          business_id: connection.platform_user_id,
          user_id: originalMessage.sender_id,
          message_type: "text",
          text: {
            text: replyText,
          },
        }),
      }
    );

    const sendData = await sendResponse.json();
    console.log("[TikTok Reply] Send response:", JSON.stringify(sendData));

    // Save outbound message
    await supabase.from("dm_conversations").insert({
      influencer_id: influencerId,
      platform: "tiktok",
      sender_id: connection.platform_user_id,
      sender_username: connection.platform_username,
      message_text: replyText,
      message_type: "text",
      direction: "outbound",
      thread_id: originalMessage.thread_id,
      reply_sent: true,
      is_read: true,
    });

    // Update original message with AI reply
    await supabase.from("dm_conversations").update({
      ai_generated_reply: replyText,
      reply_sent: true,
      is_read: true,
      updated_at: new Date().toISOString(),
    }).eq("id", conversationId);

    // Log activity
    await supabase.from("activity_logs").insert({
      influencer_id: influencerId,
      event_type: "MessageSent",
      message: `[TikTok DM] Reply sent to @${originalMessage.sender_username}`,
      payload: {
        recipientId: originalMessage.sender_id,
        recipientUsername: originalMessage.sender_username,
        replyLength: replyText.length,
        platform: "tiktok",
      },
    });

    return new Response(JSON.stringify({ success: true, sent: true }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error("[TikTok Reply] Error:", message);
    return new Response(JSON.stringify({ error: message }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
