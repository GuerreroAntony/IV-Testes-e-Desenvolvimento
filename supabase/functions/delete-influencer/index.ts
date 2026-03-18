import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { influencerId, confirmationHandle, reason } = await req.json();
    
    if (!influencerId) {
      return new Response(
        JSON.stringify({ error: "influencerId is required" }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (!confirmationHandle) {
      return new Response(
        JSON.stringify({ error: "confirmationHandle is required for safety" }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log(`[delete-influencer] Starting permanent deletion for: ${influencerId}`);

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Get influencer data first
    const { data: influencer, error: fetchError } = await supabase
      .from("influencers")
      .select("id, name, handle")
      .eq("id", influencerId)
      .single();

    if (fetchError || !influencer) {
      console.error("[delete-influencer] Influencer not found:", fetchError);
      return new Response(
        JSON.stringify({ error: "Influencer not found" }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Validate confirmation handle matches
    const normalizedConfirmation = confirmationHandle.replace(/^@/, '').toLowerCase().trim();
    const normalizedHandle = influencer.handle.replace(/^@/, '').toLowerCase().trim();

    if (normalizedConfirmation !== normalizedHandle) {
      console.error("[delete-influencer] Handle mismatch:", { 
        expected: normalizedHandle, 
        received: normalizedConfirmation 
      });
      return new Response(
        JSON.stringify({ error: "Confirmation handle does not match" }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log(`[delete-influencer] Confirmed deletion for ${influencer.name} (@${influencer.handle})`);

    // Preserve info for logging before deletion
    const influencerInfo = {
      name: influencer.name,
      handle: influencer.handle,
      deleted_at: new Date().toISOString(),
      reason: reason || "User requested permanent deletion",
    };

    // Step 1: Anonymize activity logs (keep for audit trail)
    await supabase
      .from("activity_logs")
      .update({ 
        message: `[DELETED: ${influencerInfo.handle}] ` + (await supabase
          .from("activity_logs")
          .select("message")
          .eq("influencer_id", influencerId)
          .limit(1)
          .single()).data?.message || "",
        influencer_id: null,
      })
      .eq("influencer_id", influencerId);

    console.log("[delete-influencer] Activity logs anonymized");

    // Step 2: Update content items to preserve history but unlink
    await supabase
      .from("content_items")
      .update({
        publish_pipeline_status: "NotConnected",
      })
      .eq("influencer_id", influencerId);

    // Step 3: Delete credentials (sensitive data)
    await supabase
      .from("influencer_credentials")
      .delete()
      .eq("influencer_id", influencerId);
    console.log("[delete-influencer] Credentials deleted");

    // Step 4: Delete Instagram accounts (tokens)
    await supabase
      .from("instagram_accounts")
      .delete()
      .eq("influencer_id", influencerId);
    console.log("[delete-influencer] Instagram accounts deleted");

    // Step 5: Delete platform connections
    await supabase
      .from("platform_connections")
      .delete()
      .eq("influencer_id", influencerId);
    console.log("[delete-influencer] Platform connections deleted");

    // Step 6: Delete persona
    await supabase
      .from("personas")
      .delete()
      .eq("influencer_id", influencerId);
    console.log("[delete-influencer] Persona deleted");

    // Step 7: Delete safety rules
    await supabase
      .from("safety_rules")
      .delete()
      .eq("influencer_id", influencerId);
    console.log("[delete-influencer] Safety rules deleted");

    // Step 8: Delete content decision rules
    await supabase
      .from("content_decision_rules")
      .delete()
      .eq("influencer_id", influencerId);
    console.log("[delete-influencer] Content decision rules deleted");

    // Step 9: Delete interaction rules
    await supabase
      .from("interaction_rules")
      .delete()
      .eq("influencer_id", influencerId);
    console.log("[delete-influencer] Interaction rules deleted");

    // Step 10: Delete follower memory
    await supabase
      .from("follower_memory")
      .delete()
      .eq("influencer_id", influencerId);
    console.log("[delete-influencer] Follower memory deleted");

    // Step 10b: Delete character data (generation jobs, episode memory, scene memory, reference assets, profile)
    const { data: charProfile } = await supabase
      .from("character_profiles")
      .select("id")
      .eq("influencer_id", influencerId)
      .maybeSingle();

    if (charProfile) {
      await supabase.from("character_generation_jobs").delete().eq("character_profile_id", charProfile.id);
      await supabase.from("character_episode_memory").delete().eq("character_profile_id", charProfile.id);
      await supabase.from("character_scene_memory").delete().eq("character_profile_id", charProfile.id);
      await supabase.from("character_reference_assets").delete().eq("character_profile_id", charProfile.id);
      await supabase.from("character_profiles").delete().eq("id", charProfile.id);
      console.log("[delete-influencer] Character profile and related data deleted");
    }

    // Step 11: Delete interaction history
    await supabase
      .from("interaction_history")
      .delete()
      .eq("influencer_id", influencerId);
    console.log("[delete-influencer] Interaction history deleted");

    // Step 12: Delete interaction intents
    await supabase
      .from("interaction_intents")
      .delete()
      .eq("influencer_id", influencerId);
    console.log("[delete-influencer] Interaction intents deleted");

    // Step 13: Delete visual jobs
    await supabase
      .from("visual_jobs")
      .delete()
      .eq("influencer_id", influencerId);
    console.log("[delete-influencer] Visual jobs deleted");

    // Step 14: Delete publish jobs
    await supabase
      .from("publish_jobs")
      .delete()
      .eq("influencer_id", influencerId);
    console.log("[delete-influencer] Publish jobs deleted");

    // Step 15: Delete content items
    await supabase
      .from("content_items")
      .delete()
      .eq("influencer_id", influencerId);
    console.log("[delete-influencer] Content items deleted");

    // Step 16: Delete campaign_influencers entries
    await supabase
      .from("campaign_influencers")
      .delete()
      .eq("influencer_id", influencerId);
    console.log("[delete-influencer] Campaign influencer links deleted");

    // Step 17: Delete pricing data
    await supabase
      .from("influencer_pricing")
      .delete()
      .eq("influencer_id", influencerId);
    console.log("[delete-influencer] Pricing data deleted");

    // Step 18: Delete simulated metrics
    await supabase
      .from("influencer_simulated_metrics")
      .delete()
      .eq("influencer_id", influencerId);
    console.log("[delete-influencer] Simulated metrics deleted");

    // Step 19: Delete metrics sim
    await supabase
      .from("influencer_metrics_sim")
      .delete()
      .eq("influencer_id", influencerId);
    console.log("[delete-influencer] Metrics sim deleted");

    // Step 21: Delete campaign metrics
    await supabase
      .from("campaign_metrics")
      .delete()
      .eq("influencer_id", influencerId);
    console.log("[delete-influencer] Campaign metrics deleted");

    // Step 22: Delete owner earnings
    await supabase
      .from("owner_earnings")
      .delete()
      .eq("influencer_id", influencerId);
    console.log("[delete-influencer] Owner earnings deleted");

    // Step 23: Delete angelica system identity
    await supabase
      .from("angelica_system_identity")
      .delete()
      .eq("influencer_id", influencerId);
    console.log("[delete-influencer] Angelica system identity deleted");

    // Step 24: Finally, delete the influencer
    const { error: deleteError } = await supabase
      .from("influencers")
      .delete()
      .eq("id", influencerId);

    if (deleteError) {
      throw deleteError;
    }
    console.log("[delete-influencer] Influencer record deleted");

    // Log the permanent deletion (as system event, no influencer_id)
    await supabase.from("activity_logs").insert({
      influencer_id: null,
      event_type: "Error", // Using Error as closest match for deletion events
      message: `Influencer permanently deleted: ${influencerInfo.name} (@${influencerInfo.handle})`,
      payload: { 
        action: "influencer_permanently_deleted",
        ...influencerInfo,
      },
    });

    console.log(`[delete-influencer] Completed permanent deletion of ${influencerInfo.name}`);

    return new Response(
      JSON.stringify({ 
        success: true, 
        action: "deleted", 
        influencer: influencerInfo.name,
        handle: influencerInfo.handle,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error: unknown) {
    console.error("[delete-influencer] Error:", error);
    const errorMessage = error instanceof Error ? error.message : "Internal server error";
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
