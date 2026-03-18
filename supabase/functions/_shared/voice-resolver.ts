/**
 * VOICE RESOLVER
 * ==============
 * 
 * Função central para resolver qual voz usar para gerar áudio
 * de um influencer. Consulta influencer_voice_profiles e retorna
 * a voz ativa ou bloqueia a geração.
 */

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

export type VoiceResolveMode = "USE_EXISTING_VOICE" | "REQUIRE_VOICE_SETUP" | "ALLOW_FALLBACK";

export interface VoiceResolveResult {
  mode: VoiceResolveMode;
  voice_provider: "elevenlabs";
  voice_id: string | null;
  voice_name: string | null;
  reason: string;
}

export interface VoiceResolveOptions {
  allow_fallback_voice?: boolean; // default false, admin-only override
}

/**
 * Resolve qual voz usar para um influencer.
 * 
 * Prioridade:
 * 1. Voz ativa no perfil (is_active + status=Ready + provider=elevenlabs)
 * 2. Se não encontrada e fallback proibido: REQUIRE_VOICE_SETUP
 * 3. Se fallback permitido (admin): buscar default_fallback_voice_id
 */
export async function resolveInfluencerVoice(
  influencerId: string,
  options: VoiceResolveOptions = {}
): Promise<VoiceResolveResult> {
  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const supabase = createClient(supabaseUrl, supabaseKey);

  const allowFallback = options.allow_fallback_voice ?? false;

  console.log(`[VoiceResolver] Resolving voice for influencer ${influencerId}, allowFallback=${allowFallback}`);

  // 1. Buscar voz ativa no perfil do influencer
  const { data: voiceProfile, error } = await supabase
    .from("influencer_voice_profiles")
    .select("voice_id, voice_name, voice_provider, status, is_active")
    .eq("influencer_id", influencerId)
    .eq("voice_provider", "elevenlabs")
    .eq("is_active", true)
    .eq("status", "Ready")
    .limit(1)
    .maybeSingle();

  if (error) {
    console.error("[VoiceResolver] DB error:", error.message);
    return {
      mode: "REQUIRE_VOICE_SETUP",
      voice_provider: "elevenlabs",
      voice_id: null,
      voice_name: null,
      reason: `db_error: ${error.message}`,
    };
  }

  // Encontrou voz ativa
  if (voiceProfile?.voice_id) {
    console.log(`[VoiceResolver] Found active voice: ${voiceProfile.voice_name} (${voiceProfile.voice_id})`);
    return {
      mode: "USE_EXISTING_VOICE",
      voice_provider: "elevenlabs",
      voice_id: voiceProfile.voice_id,
      voice_name: voiceProfile.voice_name,
      reason: "active_voice_profile_found",
    };
  }

  // Não encontrou voz ativa
  if (!allowFallback) {
    console.warn(`[VoiceResolver] No active voice for influencer ${influencerId}, blocking generation`);
    return {
      mode: "REQUIRE_VOICE_SETUP",
      voice_provider: "elevenlabs",
      voice_id: null,
      voice_name: null,
      reason: "no_active_voice_profile",
    };
  }

  // Fallback permitido (admin) — buscar voz default do sistema
  console.log("[VoiceResolver] Fallback allowed, looking for system default voice");

  const { data: setting } = await supabase
    .from("system_settings")
    .select("value")
    .eq("key", "default_fallback_voice_id")
    .maybeSingle();

  const fallbackVoiceId = setting?.value || "CwhRBWXzGAHq8TQ4Fs17"; // Roger as last resort

  return {
    mode: "ALLOW_FALLBACK",
    voice_provider: "elevenlabs",
    voice_id: fallbackVoiceId,
    voice_name: "System Fallback",
    reason: "fallback_voice_allowed_by_admin",
  };
}

/**
 * Gera áudio via ElevenLabs usando o voice_id resolvido.
 * Retorna a URL pública do áudio no storage.
 */
export async function generateAudioWithResolvedVoice(
  voiceId: string,
  text: string,
  influencerId: string
): Promise<{ success: boolean; audioUrl?: string; durationEstimate?: number; error?: string }> {
  const ELEVENLABS_API_KEY = Deno.env.get("ELEVENLABS_API_KEY");
  if (!ELEVENLABS_API_KEY) {
    return { success: false, error: "ELEVENLABS_API_KEY not configured" };
  }

  if (!text || text.trim().length === 0) {
    return { success: false, error: "Empty text for TTS" };
  }

  console.log(`[VoiceResolver] Generating audio: voice=${voiceId}, textLen=${text.length}`);

  const response = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}?output_format=mp3_44100_128`,
    {
      method: "POST",
      headers: {
        "xi-api-key": ELEVENLABS_API_KEY,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        text,
        model_id: "eleven_multilingual_v2",
        voice_settings: {
          stability: 0.5,
          similarity_boost: 0.75,
          style: 0.5,
          use_speaker_boost: true,
        },
      }),
    }
  );

  if (!response.ok) {
    const errorText = await response.text();
    console.error(`[VoiceResolver] ElevenLabs error: ${response.status} - ${errorText}`);
    return { success: false, error: `ElevenLabs API error: ${response.status}` };
  }

  const audioBuffer = await response.arrayBuffer();
  console.log(`[VoiceResolver] Audio generated: ${audioBuffer.byteLength} bytes`);

  // Upload to Supabase Storage
  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const supabase = createClient(supabaseUrl, supabaseKey);

  const fileName = `${influencerId}/${Date.now()}.mp3`;

  const { error: uploadError } = await supabase.storage
    .from("voice-audio")
    .upload(fileName, audioBuffer, {
      contentType: "audio/mpeg",
      upsert: true,
    });

  if (uploadError) {
    console.error("[VoiceResolver] Upload error:", uploadError);
    return { success: false, error: `Storage upload failed: ${uploadError.message}` };
  }

  const { data: publicUrlData } = supabase.storage
    .from("voice-audio")
    .getPublicUrl(fileName);

  const durationEstimate = Math.ceil(text.length / 15); // ~15 chars/sec

  console.log(`[VoiceResolver] Audio uploaded: ${publicUrlData.publicUrl}`);

  return {
    success: true,
    audioUrl: publicUrlData.publicUrl,
    durationEstimate,
  };
}
