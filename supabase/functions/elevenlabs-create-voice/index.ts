import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const ELEVENLABS_API_KEY = Deno.env.get("ELEVENLABS_API_KEY");
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

  try {
    const { influencerId, voiceName, sampleAudioUrls, adminUserId } = await req.json();

    if (!ELEVENLABS_API_KEY) {
      return new Response(
        JSON.stringify({ error: "ELEVENLABS_API_KEY not configured" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (!influencerId || !voiceName || !sampleAudioUrls || sampleAudioUrls.length === 0) {
      return new Response(
        JSON.stringify({ error: "Missing required fields: influencerId, voiceName, sampleAudioUrls" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Verify consent was confirmed
    const { data: voiceProfile, error: profileError } = await supabase
      .from("influencer_voice_profiles")
      .select("consent_confirmed, consent_confirmed_at")
      .eq("influencer_id", influencerId)
      .single();

    if (profileError || !voiceProfile?.consent_confirmed) {
      return new Response(
        JSON.stringify({ 
          error: "Consent not confirmed. Please confirm you have authorization to clone this voice.",
          code: "CONSENT_REQUIRED"
        }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log(`[CreateVoice] Starting voice cloning for influencer ${influencerId}`);
    console.log(`[CreateVoice] Voice name: ${voiceName}, Samples: ${sampleAudioUrls.length}`);

    // Update status to Pending
    await supabase
      .from("influencer_voice_profiles")
      .update({ status: "Pending", error_message: null })
      .eq("influencer_id", influencerId);

    // Download audio samples and prepare FormData for ElevenLabs
    const formData = new FormData();
    formData.append("name", voiceName);
    formData.append("description", `Voice for influencer ${influencerId}`);
    
    // Add labels for better organization
    formData.append("labels", JSON.stringify({
      accent: "neutral",
      use_case: "social_media",
      platform: "influenceros"
    }));

    // Download and attach each audio sample
    for (let i = 0; i < sampleAudioUrls.length; i++) {
      const url = sampleAudioUrls[i];
      console.log(`[CreateVoice] Downloading sample ${i + 1}: ${url.substring(0, 50)}...`);
      
      try {
        const audioResponse = await fetch(url);
        if (!audioResponse.ok) {
          throw new Error(`Failed to download sample ${i + 1}`);
        }
        
        const audioBlob = await audioResponse.blob();
        const fileName = `sample_${i + 1}.mp3`;
        formData.append("files", audioBlob, fileName);
        
        console.log(`[CreateVoice] Sample ${i + 1} downloaded: ${audioBlob.size} bytes`);
      } catch (downloadError) {
        console.error(`[CreateVoice] Failed to download sample ${i + 1}:`, downloadError);
        throw new Error(`Failed to download audio sample ${i + 1}`);
      }
    }

    // Call ElevenLabs Add Voice API
    console.log("[CreateVoice] Calling ElevenLabs Add Voice API...");
    
    const response = await fetch("https://api.elevenlabs.io/v1/voices/add", {
      method: "POST",
      headers: {
        "xi-api-key": ELEVENLABS_API_KEY,
      },
      body: formData,
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error(`[CreateVoice] ElevenLabs API error: ${response.status} - ${errorText}`);
      
      // Update profile with error
      await supabase
        .from("influencer_voice_profiles")
        .update({ 
          status: "Failed", 
          error_message: `ElevenLabs API error: ${response.status} - ${errorText.substring(0, 200)}`
        })
        .eq("influencer_id", influencerId);

      return new Response(
        JSON.stringify({ error: `ElevenLabs API error: ${response.status}`, details: errorText }),
        { status: response.status, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const voiceData = await response.json();
    const voiceId = voiceData.voice_id;
    
    console.log(`[CreateVoice] Voice created successfully! ID: ${voiceId}`);

    // Update profile with success
    await supabase
      .from("influencer_voice_profiles")
      .update({
        voice_id: voiceId,
        voice_name: voiceName,
        voice_provider: "elevenlabs",
        status: "Ready",
        is_active: true,
        error_message: null,
        updated_at: new Date().toISOString(),
      })
      .eq("influencer_id", influencerId);

    // Log activity for audit
    await supabase.from("activity_logs").insert({
      influencer_id: influencerId,
      event_type: "SettingsUpdated",
      message: `[VoiceCloning] Voice created: ${voiceName} (${voiceId})`,
      payload: {
        voice_id: voiceId,
        voice_name: voiceName,
        samples_count: sampleAudioUrls.length,
        admin_user_id: adminUserId,
        consent_confirmed_at: voiceProfile.consent_confirmed_at,
      },
    });

    return new Response(
      JSON.stringify({
        success: true,
        voice_id: voiceId,
        voice_name: voiceName,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error) {
    console.error("[CreateVoice] Fatal error:", error);
    
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
