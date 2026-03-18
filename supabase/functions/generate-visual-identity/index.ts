import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// =====================================================
// DEPRECATED - THIS FUNCTION IS NO LONGER USED
// =====================================================
// All identity generation should go through build-identity-pack
// which enforces anchor protection and similarity thresholds.
// This function is kept only for backwards compatibility and
// will always redirect to build-identity-pack.
// =====================================================

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { influencerId, regenerate } = await req.json().catch(() => ({}));

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    if (!influencerId) {
      throw new Error("influencerId is required");
    }

    console.log(`[GenerateVisualIdentity] DEPRECATED - Redirecting to build-identity-pack`);

    // Get influencer to check if anchor exists
    const { data: influencer, error: queryError } = await supabase
      .from("influencers")
      .select("anchor_face_url, identity_reference_url, identity_pack_status")
      .eq("id", influencerId)
      .single();

    if (queryError || !influencer) {
      throw new Error("Influencer not found");
    }

    const existingAnchor = influencer.anchor_face_url || influencer.identity_reference_url;

    // =====================================================
    // ANCHOR PROTECTION RULE - ABSOLUTE
    // =====================================================
    // This function MUST NOT generate new anchors.
    // If no anchor exists, fail with clear error.
    // All generation must go through build-identity-pack.
    // =====================================================
    if (!existingAnchor) {
      console.error(`[GenerateVisualIdentity] BLOCKED: No anchor exists. User must upload via build-identity-pack.`);
      
      await supabase
        .from("influencers")
        .update({ identity_pack_status: "Failed" })
        .eq("id", influencerId);
      
      return new Response(
        JSON.stringify({ 
          success: false, 
          error: "Âncora não definida. Faça upload de uma foto âncora primeiro.",
          code: "NO_ANCHOR_DEFINED",
          deprecated: true,
          message: "Use build-identity-pack instead"
        }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Redirect to build-identity-pack
    console.log(`[GenerateVisualIdentity] Forwarding to build-identity-pack with existing anchor`);

    const buildResponse = await supabase.functions.invoke("build-identity-pack", {
      body: {
        influencerId,
        regenerate: !!regenerate,
        useUploadedAnchor: true,
        // DO NOT pass uploadedAnchorUrl - let build-identity-pack use the existing anchor
      }
    });

    if (buildResponse.error) {
      throw buildResponse.error;
    }

    return new Response(
      JSON.stringify({
        ...buildResponse.data,
        deprecated: true,
        message: "This endpoint is deprecated. Use build-identity-pack directly."
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error) {
    console.error("[GenerateVisualIdentity] Error:", error);
    
    return new Response(
      JSON.stringify({ 
        error: error instanceof Error ? error.message : "Unknown error",
        deprecated: true,
        message: "Use build-identity-pack instead"
      }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});