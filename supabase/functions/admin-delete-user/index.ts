import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

async function hashPassword(password: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(password + "ai-influencer-os-salt");
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function requireAdminSession(supabase: any, sessionToken?: string) {
  if (!sessionToken) {
    return { ok: false as const, status: 401, error: "Not authenticated" };
  }

  const tokenHash = await hashPassword(sessionToken);
  const { data: session } = await supabase
    .from("auth_sessions")
    .select("id, expires_at")
    .eq("session_token_hash", tokenHash)
    .gte("expires_at", new Date().toISOString())
    .maybeSingle();

  if (!session) {
    return { ok: false as const, status: 401, error: "Invalid session" };
  }

  await supabase
    .from("auth_sessions")
    .update({ last_seen_at: new Date().toISOString() })
    .eq("id", session.id);

  return { ok: true as const };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const supabase: any = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
  );

  try {
    const body = await req.json().catch(() => ({}));
    const { sessionToken, userId, action, targetUserId } = body;

    // Validate admin session
    const auth = await requireAdminSession(supabase, sessionToken);
    if (!auth.ok) {
      return new Response(JSON.stringify({ error: auth.error }), {
        status: auth.status,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (!userId) {
      return new Response(JSON.stringify({ error: "userId is required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    console.log(`[admin-delete-user] Starting deletion of user ${userId}, action: ${action}, targetUserId: ${targetUserId}`);

    // Get user's assets
    const { data: influencers } = await supabase
      .from("influencers")
      .select("id, name")
      .eq("created_by", userId)
      .is("deleted_at", null);

    const { data: campaigns } = await supabase
      .from("campaigns")
      .select("id, name")
      .eq("b2c_user_id", userId);

    const influencerIds = (influencers || []).map((i: any) => i.id);
    const campaignIds = (campaigns || []).map((c: any) => c.id);

    console.log(`[admin-delete-user] User has ${influencerIds.length} influencers and ${campaignIds.length} campaigns`);

    if (action === "reassign" && targetUserId) {
      // Reassign influencers to target user
      if (influencerIds.length > 0) {
        const { error: infError } = await supabase
          .from("influencers")
          .update({ created_by: targetUserId })
          .in("id", influencerIds);
        
        if (infError) {
          console.error("[admin-delete-user] Error reassigning influencers:", infError);
          throw new Error("Failed to reassign influencers");
        }
        console.log(`[admin-delete-user] Reassigned ${influencerIds.length} influencers to ${targetUserId}`);
      }

      // Reassign campaigns to target user
      if (campaignIds.length > 0) {
        const { error: campError } = await supabase
          .from("campaigns")
          .update({ b2c_user_id: targetUserId })
          .in("id", campaignIds);
        
        if (campError) {
          console.error("[admin-delete-user] Error reassigning campaigns:", campError);
          throw new Error("Failed to reassign campaigns");
        }
        console.log(`[admin-delete-user] Reassigned ${campaignIds.length} campaigns to ${targetUserId}`);
      }
    } else if (action === "delete") {
      // Delete all influencers (cascade will handle related tables)
      for (const infId of influencerIds) {
        console.log(`[admin-delete-user] Deleting influencer ${infId}`);
        
        // Delete content items first
        await supabase.from("content_items").delete().eq("influencer_id", infId);
        
        // Delete related tables
        await supabase.from("personas").delete().eq("influencer_id", infId);
        await supabase.from("safety_rules").delete().eq("influencer_id", infId);
        await supabase.from("interaction_rules").delete().eq("influencer_id", infId);
        await supabase.from("content_decision_rules").delete().eq("influencer_id", infId);
        await supabase.from("influencer_credentials").delete().eq("influencer_id", infId);
        await supabase.from("influencer_pricing").delete().eq("influencer_id", infId);
        await supabase.from("influencer_simulated_metrics").delete().eq("influencer_id", infId);
        await supabase.from("influencer_metrics_sim").delete().eq("influencer_id", infId);
        await supabase.from("instagram_accounts").delete().eq("influencer_id", infId);
        await supabase.from("campaign_influencers").delete().eq("influencer_id", infId);
        await supabase.from("activity_logs").delete().eq("influencer_id", infId);
        await supabase.from("follower_memory").delete().eq("influencer_id", infId);
        await supabase.from("interaction_history").delete().eq("influencer_id", infId);
        await supabase.from("influencer_creative_memory").delete().eq("influencer_id", infId);
        
        // Delete the influencer
        await supabase.from("influencers").delete().eq("id", infId);
      }

      // Delete campaigns
      for (const campId of campaignIds) {
        console.log(`[admin-delete-user] Deleting campaign ${campId}`);
        
        // Delete related content and metrics
        await supabase.from("content_items").delete().eq("campaign_id", campId);
        await supabase.from("campaign_influencers").delete().eq("campaign_id", campId);
        await supabase.from("campaign_metrics").delete().eq("campaign_id", campId);
        await supabase.from("campaign_wallet_transactions").delete().eq("campaign_id", campId);
        
        // Delete the campaign
        await supabase.from("campaigns").delete().eq("id", campId);
      }

      console.log(`[admin-delete-user] Deleted all assets for user ${userId}`);
    }

    // Delete user-related records
    await supabase.from("user_roles").delete().eq("user_id", userId);
    await supabase.from("profiles").delete().eq("id", userId);
    await supabase.from("b2c_credit_transactions").delete().eq("user_id", userId);
    await supabase.from("user_wallets").delete().eq("user_id", userId);
    await supabase.from("owner_earnings").delete().eq("owner_user_id", userId);

    // Delete the auth user
    const { error: authError } = await supabase.auth.admin.deleteUser(userId);
    if (authError) {
      console.error("[admin-delete-user] Error deleting auth user:", authError);
      throw new Error("Failed to delete auth user: " + authError.message);
    }

    console.log(`[admin-delete-user] Successfully deleted user ${userId}`);

    return new Response(JSON.stringify({ success: true }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error: any) {
    console.error("[admin-delete-user] Error:", error);
    return new Response(JSON.stringify({ error: error.message || "Internal server error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
