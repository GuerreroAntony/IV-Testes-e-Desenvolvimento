import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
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

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
  );

  try {
    const body = await req.json().catch(() => ({}));
    const { sessionToken, action, influencerId, profileData, voiceProfileId } = body;

    // Validate admin session
    const auth = await requireAdminSession(supabase, sessionToken);
    if (!auth.ok) {
      return new Response(JSON.stringify({ error: auth.error }), {
        status: auth.status,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (!influencerId) {
      return new Response(JSON.stringify({ error: "influencerId required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Handle different actions
    if (action === "save") {
      // Save/update voice profile
      const dataToSave = {
        influencer_id: influencerId,
        ...profileData,
        updated_at: new Date().toISOString(),
      };

      let result;
      if (voiceProfileId) {
        // Update existing
        const { data, error } = await supabase
          .from("influencer_voice_profiles")
          .update(dataToSave)
          .eq("id", voiceProfileId)
          .select()
          .maybeSingle();
        
        if (error) throw error;
        result = data;
      } else {
        // Insert new
        const { data, error } = await supabase
          .from("influencer_voice_profiles")
          .upsert(dataToSave, { onConflict: "influencer_id" })
          .select()
          .maybeSingle();
        
        if (error) throw error;
        result = data;
      }

      console.log(`[admin-save-voice-profile] Saved voice profile for influencer ${influencerId}`);

      return new Response(JSON.stringify({ success: true, profile: result }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });

    } else if (action === "updateConsent") {
      // Update consent status
      const updateData: any = {
        consent_confirmed: profileData.consent_confirmed,
        updated_at: new Date().toISOString(),
      };

      if (profileData.consent_confirmed) {
        updateData.consent_confirmed_at = new Date().toISOString();
        updateData.consent_confirmed_by = "admin";
      }

      if (voiceProfileId) {
        const { error } = await supabase
          .from("influencer_voice_profiles")
          .update(updateData)
          .eq("id", voiceProfileId);
        
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("influencer_voice_profiles")
          .insert({
            influencer_id: influencerId,
            voice_provider: "elevenlabs",
            ...updateData,
          });
        
        if (error) throw error;
      }

      return new Response(JSON.stringify({ success: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });

    } else if (action === "updateSamples") {
      // Update sample audio URLs
      const { error } = await supabase
        .from("influencer_voice_profiles")
        .upsert({
          influencer_id: influencerId,
          voice_provider: "elevenlabs",
          sample_audio_urls: profileData.sample_audio_urls,
          updated_at: new Date().toISOString(),
        }, { onConflict: "influencer_id" });

      if (error) throw error;

      return new Response(JSON.stringify({ success: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });

    } else {
      return new Response(JSON.stringify({ error: "Invalid action" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

  } catch (error: unknown) {
    console.error("[admin-save-voice-profile] Error:", error);
    const errorMessage = error instanceof Error ? error.message : "Internal server error";
    return new Response(JSON.stringify({ error: errorMessage }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
