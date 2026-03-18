/**
 * HEYGEN CHECK TRAINING
 * =====================
 * 
 * Verifica o status de treinamento de um Photo Avatar Group.
 * POST /heygen-check-training
 * 
 * Body: {
 *   influencer_id: string
 * }
 */

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { checkTrainingStatus } from "../_shared/heygen-api-client.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface CheckTrainingBody {
  influencer_id: string;
}

serve(async (req) => {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const body: CheckTrainingBody = await req.json();

    if (!body.influencer_id) {
      return new Response(
        JSON.stringify({ success: false, error: "influencer_id is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Get profile
    const { data: profile, error: profileError } = await supabase
      .from("heygen_profiles")
      .select("*")
      .eq("influencer_id", body.influencer_id)
      .single();

    if (profileError || !profile) {
      return new Response(
        JSON.stringify({ 
          success: true, 
          training_status: "not_started",
          message: "No HeyGen profile found for this influencer",
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // If not training, return current status
    if (profile.training_status !== "training" || !profile.heygen_avatar_group_id) {
      return new Response(
        JSON.stringify({ 
          success: true, 
          training_status: profile.training_status,
          group_id: profile.heygen_avatar_group_id,
          last_trained_at: profile.last_trained_at,
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Check training status with HeyGen API
    const statusResult = await checkTrainingStatus(profile.heygen_avatar_group_id);

    if (!statusResult.success) {
      return new Response(
        JSON.stringify({ 
          success: false, 
          error: statusResult.error,
          training_status: profile.training_status,
        }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Map HeyGen status to our status
    let newStatus = profile.training_status;
    if (statusResult.status === "completed" || statusResult.status === "ready") {
      newStatus = "ready";
    } else if (statusResult.status === "failed") {
      newStatus = "failed";
    }

    // Update profile if status changed
    if (newStatus !== profile.training_status) {
      await supabase
        .from("heygen_profiles")
        .update({ 
          training_status: newStatus,
          last_trained_at: newStatus === "ready" ? new Date().toISOString() : profile.last_trained_at,
          notes: `Status updated to ${newStatus} at ${new Date().toISOString()}`,
        })
        .eq("id", profile.id);
    }

    return new Response(
      JSON.stringify({ 
        success: true, 
        training_status: newStatus,
        heygen_status: statusResult.status,
        group_id: profile.heygen_avatar_group_id,
        last_trained_at: newStatus === "ready" ? new Date().toISOString() : profile.last_trained_at,
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error) {
    console.error("[heygen-check-training] Error:", error);
    
    return new Response(
      JSON.stringify({ 
        success: false, 
        error: error instanceof Error ? error.message : "Unknown error" 
      }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
