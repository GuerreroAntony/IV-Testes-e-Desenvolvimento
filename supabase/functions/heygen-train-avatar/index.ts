/**
 * HEYGEN TRAIN AVATAR
 * ===================
 * 
 * Cria e treina um Photo Avatar Group para um influencer.
 * POST /heygen-train-avatar
 * 
 * Body: {
 *   influencer_id: string,
 *   image_urls: string[]
 * }
 */

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { 
  createPhotoAvatarGroup, 
  trainPhotoAvatarGroup, 
  checkTrainingStatus 
} from "../_shared/heygen-api-client.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface TrainAvatarBody {
  influencer_id: string;
  image_urls: string[];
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

    const body: TrainAvatarBody = await req.json();

    // Validate
    if (!body.influencer_id) {
      return new Response(
        JSON.stringify({ success: false, error: "influencer_id is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (!body.image_urls || body.image_urls.length === 0) {
      return new Response(
        JSON.stringify({ success: false, error: "image_urls array is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Get influencer info
    const { data: influencer, error: influencerError } = await supabase
      .from("influencers")
      .select("id, name, handle")
      .eq("id", body.influencer_id)
      .single();

    if (influencerError || !influencer) {
      return new Response(
        JSON.stringify({ success: false, error: "Influencer not found" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log(`[heygen-train-avatar] Starting training for ${influencer.handle}`);

    // Check if profile already exists
    const { data: existingProfile } = await supabase
      .from("heygen_profiles")
      .select("*")
      .eq("influencer_id", body.influencer_id)
      .single();

    if (existingProfile?.training_status === "training") {
      return new Response(
        JSON.stringify({ 
          success: false, 
          error: "Training already in progress",
          profile: existingProfile,
        }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Create or update profile to training status
    const profileData = {
      influencer_id: body.influencer_id,
      training_status: "training",
      notes: `Training started at ${new Date().toISOString()}`,
    };

    if (existingProfile) {
      await supabase
        .from("heygen_profiles")
        .update(profileData)
        .eq("id", existingProfile.id);
    } else {
      await supabase
        .from("heygen_profiles")
        .insert(profileData);
    }

    // Step 1: Create Photo Avatar Group
    const groupName = `InfluencerOS_${influencer.handle}_${Date.now()}`;
    const createResult = await createPhotoAvatarGroup(groupName, body.image_urls);

    if (!createResult.success || !createResult.groupId) {
      await supabase
        .from("heygen_profiles")
        .update({ 
          training_status: "failed",
          notes: `Group creation failed: ${createResult.error}`,
        })
        .eq("influencer_id", body.influencer_id);

      return new Response(
        JSON.stringify({ 
          success: false, 
          error: `Failed to create avatar group: ${createResult.error}` 
        }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Update profile with group ID
    await supabase
      .from("heygen_profiles")
      .update({ 
        heygen_avatar_group_id: createResult.groupId,
        notes: `Group created: ${createResult.groupId}`,
      })
      .eq("influencer_id", body.influencer_id);

    // Step 2: Start training
    const trainResult = await trainPhotoAvatarGroup(createResult.groupId);

    if (!trainResult.success) {
      await supabase
        .from("heygen_profiles")
        .update({ 
          training_status: "failed",
          notes: `Training start failed: ${trainResult.error}`,
        })
        .eq("influencer_id", body.influencer_id);

      return new Response(
        JSON.stringify({ 
          success: false, 
          error: `Failed to start training: ${trainResult.error}` 
        }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log(`[heygen-train-avatar] Training started for group ${createResult.groupId}`);

    // Return success - training is async, will need to poll for completion
    return new Response(
      JSON.stringify({ 
        success: true, 
        message: "Training started",
        groupId: createResult.groupId,
        jobId: trainResult.jobId,
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error) {
    console.error("[heygen-train-avatar] Error:", error);
    
    return new Response(
      JSON.stringify({ 
        success: false, 
        error: error instanceof Error ? error.message : "Unknown error" 
      }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
