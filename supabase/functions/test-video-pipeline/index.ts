/**
 * TEST VIDEO PIPELINE
 * ===================
 * 
 * Pipeline de teste para geração de vídeo ultra-realista:
 * 1. Analisa imagem com Gemini Vision
 * 2. Gera prompt cinematográfico baseado na análise
 * 3. Gera áudio com ElevenLabs
 * 4. Gera vídeo com Runway Lip Sync
 */

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY")!;
const ELEVENLABS_API_KEY = Deno.env.get("ELEVENLABS_API_KEY")!;
const RUNWAY_API_KEY = Deno.env.get("RUNWAY_API_KEY")!;

// Template baseado no prompt de sucesso do usuário
const VIDEO_PROMPT_TEMPLATE = `Transform the provided image into a realistic, calm and emotionally grounded video.

The person in the image is {influencer_name}. They must remain exactly the same person, preserving facial structure, skin texture, hair, expression and overall identity. Do not stylize, beautify excessively or alter their appearance. Keep everything natural and human.

Persona and tone:
{persona_description}

Image analysis:
{image_analysis}

Animate subtle, natural movements over time:
- Gentle breathing visible in shoulders and chest
- Soft micro facial expressions while speaking
- Natural eye movement, sometimes looking slightly away, sometimes back toward the camera
- Occasional blinking
- Very subtle head movements, conveying reflection and presence
- Minimal body movement, grounded and calm

Camera behavior:
- Static or extremely slow cinematic push in
- Close framing, intimate and personal
- No camera shake
- Focus remains on face and eyes

Lighting:
- Soft natural daylight
- Warm, neutral tones
- Realistic skin texture
- No artificial glow, no dramatic contrast

Audio and speech:
{influencer_name} speaks in Brazilian Portuguese, with a calm, gentle and reflective tone, perfectly lip synced. Pacing is slow enough to allow the full text to be spoken comfortably, with natural pauses between ideas.

Spoken text:
"{script_text}"

Style and quality:
- Ultra realistic
- Human, intimate and emotionally safe
- Spiritual and psychological presence without religious framing
- No AI artifacts
- No distortions
- No exaggerated emotion

Video duration:
{duration} seconds

Aspect ratio:
Vertical 9:16, optimized for Reels and Stories`;

interface PipelineResult {
  success: boolean;
  steps: {
    imageAnalysis?: { success: boolean; analysis?: string; error?: string };
    promptGeneration?: { success: boolean; prompt?: string; error?: string };
    audioGeneration?: { success: boolean; audioUrl?: string; duration?: number; error?: string };
    videoGeneration?: { success: boolean; videoUrl?: string; taskId?: string; error?: string };
  };
  finalVideoUrl?: string;
  finalAudioUrl?: string;
  error?: string;
}

// Step 1: Analyze image with Gemini Vision
async function analyzeImageWithVision(imageUrl: string): Promise<{ success: boolean; analysis?: string; error?: string }> {
  console.log("[Step 1] Analyzing image with Gemini Vision...");
  
  try {
    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          {
            role: "system",
            content: `You are an expert cinematographer and visual analyst. Analyze images to describe them for video generation.
            
Your analysis should include:
1. Subject description (pose, expression, clothing, hair)
2. Environment/background details
3. Lighting conditions and mood
4. Color palette
5. Emotional tone conveyed

Be detailed but concise. Focus on elements that would be important for recreating the scene in video form.
Output in English for better API compatibility.`
          },
          {
            role: "user",
            content: [
              {
                type: "text",
                text: "Analyze this image in detail for video generation. Describe the person, their pose, expression, environment, lighting, and emotional mood."
              },
              {
                type: "image_url",
                image_url: { url: imageUrl }
              }
            ]
          }
        ],
        max_tokens: 500,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("[Step 1] Vision API error:", response.status, errorText);
      return { success: false, error: `Vision API error: ${response.status}` };
    }

    const data = await response.json();
    const analysis = data.choices?.[0]?.message?.content;
    
    console.log("[Step 1] Image analysis complete:", analysis?.substring(0, 200));
    return { success: true, analysis };
  } catch (error) {
    console.error("[Step 1] Exception:", error);
    return { success: false, error: error instanceof Error ? error.message : "Unknown error" };
  }
}

// Step 2: Generate video prompt based on analysis
function generateVideoPrompt(params: {
  influencerName: string;
  personaDescription: string;
  imageAnalysis: string;
  scriptText: string;
  duration: number;
}): { success: boolean; prompt?: string; error?: string } {
  console.log("[Step 2] Generating video prompt...");
  
  try {
    const prompt = VIDEO_PROMPT_TEMPLATE
      .replace(/{influencer_name}/g, params.influencerName)
      .replace("{persona_description}", params.personaDescription)
      .replace("{image_analysis}", params.imageAnalysis)
      .replace("{script_text}", params.scriptText)
      .replace("{duration}", params.duration.toString());
    
    console.log("[Step 2] Prompt generated, length:", prompt.length);
    return { success: true, prompt };
  } catch (error) {
    console.error("[Step 2] Exception:", error);
    return { success: false, error: error instanceof Error ? error.message : "Unknown error" };
  }
}

// Step 3: Generate audio with ElevenLabs
// VOICE SETTINGS FOR NATURAL HUMAN SPEECH:
// - Lower stability = more expressive, less robotic
// - Higher style = more natural prosody and emotion
// - Speed slightly slower for reflective content
async function generateAudioWithElevenLabs(params: {
  text: string;
  voiceId: string;
  influencerId: string;
}): Promise<{ success: boolean; audioUrl?: string; duration?: number; error?: string }> {
  console.log("[Step 3] Generating audio with ElevenLabs (human-like settings)...");
  
  try {
    // Clean text for speech - remove emojis, hashtags, mentions
    const cleanText = params.text
      .replace(/[\u{1F300}-\u{1F9FF}]/gu, "") // All emojis
      .replace(/#\w+/g, "")
      .replace(/@\w+/g, "")
      .replace(/https?:\/\/\S+/g, "")
      .trim();
    
    console.log("[Step 3] Clean text for speech:", cleanText);
    
    // HUMAN-LIKE VOICE SETTINGS
    // Lower stability (0.25-0.35) = more expressive, natural variation
    // Higher style (0.5-0.7) = more emotional, natural prosody
    // Similarity boost medium = balance between clarity and naturalness
    const response = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${params.voiceId}?output_format=mp3_44100_128`,
      {
        method: "POST",
        headers: {
          "xi-api-key": ELEVENLABS_API_KEY,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          text: cleanText,
          model_id: "eleven_multilingual_v2",
          voice_settings: {
            stability: 0.30,        // LOW = more expressive, human-like variation
            similarity_boost: 0.75, // Medium = natural but clear
            style: 0.65,            // HIGH = emotional, natural prosody
            use_speaker_boost: true,
            speed: 0.85,            // Slightly slower for reflective, calm tone
          },
        }),
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      console.error("[Step 3] ElevenLabs API error:", response.status, errorText);
      return { success: false, error: `ElevenLabs API error: ${response.status}` };
    }

    const audioBuffer = await response.arrayBuffer();
    console.log("[Step 3] Audio generated, size:", audioBuffer.byteLength);

    // Estimate duration (rough: ~150 words per minute for slow speech)
    const wordCount = cleanText.split(/\s+/).length;
    const estimatedDuration = Math.ceil((wordCount / 150) * 60);
    console.log("[Step 3] Estimated duration:", estimatedDuration, "seconds");

    // Upload to Supabase Storage
    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
    const fileName = `test-pipeline/${params.influencerId}-${Date.now()}.mp3`;
    
    const { error: uploadError } = await supabase.storage
      .from("voice-audio")
      .upload(fileName, audioBuffer, {
        contentType: "audio/mpeg",
        upsert: true,
      });

    if (uploadError) {
      console.error("[Step 3] Upload error:", uploadError);
      return { success: false, error: `Upload error: ${uploadError.message}` };
    }

    const { data: urlData } = supabase.storage.from("voice-audio").getPublicUrl(fileName);
    console.log("[Step 3] Audio uploaded:", urlData.publicUrl);

    return { 
      success: true, 
      audioUrl: urlData.publicUrl,
      duration: estimatedDuration
    };
  } catch (error) {
    console.error("[Step 3] Exception:", error);
    return { success: false, error: error instanceof Error ? error.message : "Unknown error" };
  }
}

// Step 4: Generate video with Runway Lip Sync
async function generateVideoWithRunway(params: {
  imageUrl: string;
  audioUrl: string;
  duration?: number;
}): Promise<{ success: boolean; videoUrl?: string; taskId?: string; error?: string }> {
  console.log("[Step 4] Generating video with Runway Lip Sync...");
  
  try {
    // Create lip sync task
    const createResponse = await fetch("https://api.dev.runwayml.com/v1/lipsync", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${RUNWAY_API_KEY}`,
        "Content-Type": "application/json",
        "X-Runway-Version": "2024-11-06",
      },
      body: JSON.stringify({
        model: "gen3a_turbo",
        input_image: params.imageUrl,
        input_audio: params.audioUrl,
        duration: 10, // Runway only accepts exactly 5 or 10
        options: {
          aspect_ratio: "9:16",
          watermark: false,
        }
      }),
    });

    if (!createResponse.ok) {
      const errorText = await createResponse.text();
      console.error("[Step 4] Runway create error:", createResponse.status, errorText);
      
      // If lip sync fails, try image_to_video as fallback
      console.log("[Step 4] Trying image_to_video fallback...");
      return await generateVideoWithImageToVideo(params);
    }

    const createData = await createResponse.json();
    const taskId = createData.id;
    console.log("[Step 4] Runway task created:", taskId);

    // Poll for completion (max 5 minutes)
    const maxAttempts = 60;
    const pollInterval = 5000;

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      await new Promise(resolve => setTimeout(resolve, pollInterval));

      const statusResponse = await fetch(`https://api.dev.runwayml.com/v1/tasks/${taskId}`, {
        method: "GET",
        headers: {
          "Authorization": `Bearer ${RUNWAY_API_KEY}`,
          "X-Runway-Version": "2024-11-06",
        }
      });

      if (!statusResponse.ok) {
        console.error("[Step 4] Status check failed:", statusResponse.status);
        continue;
      }

      const statusData = await statusResponse.json();
      console.log(`[Step 4] Status: ${statusData.status} (attempt ${attempt + 1})`);

      if (statusData.status === "SUCCEEDED") {
        const videoUrl = statusData.output?.[0] || statusData.artifacts?.[0]?.url;
        if (videoUrl) {
          console.log("[Step 4] Video ready:", videoUrl);
          return { success: true, videoUrl, taskId };
        }
        return { success: false, taskId, error: "No video URL in response" };
      }

      if (statusData.status === "FAILED") {
        const errorMsg = statusData.failure || statusData.failureCode || "Generation failed";
        console.error("[Step 4] Generation failed:", errorMsg);
        return { success: false, taskId, error: errorMsg };
      }
    }

    return { success: false, taskId, error: "Timeout waiting for video" };

  } catch (error) {
    console.error("[Step 4] Exception:", error);
    return { success: false, error: error instanceof Error ? error.message : "Unknown error" };
  }
}

// Fallback: Image to video (without lip sync)
async function generateVideoWithImageToVideo(params: {
  imageUrl: string;
  audioUrl?: string;
  duration?: number;
}): Promise<{ success: boolean; videoUrl?: string; taskId?: string; error?: string }> {
  console.log("[Step 4 Fallback] Using image_to_video...");
  
  try {
    const promptText = "Subtle natural human movements: gentle breathing in shoulders and chest, soft micro facial expressions, natural eye movement with occasional glances away, occasional blinking, very subtle head movements conveying reflection. Cinematic, intimate framing. Warm natural lighting. Ultra realistic, no AI artifacts.";

    const createResponse = await fetch("https://api.dev.runwayml.com/v1/image_to_video", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${RUNWAY_API_KEY}`,
        "Content-Type": "application/json",
        "X-Runway-Version": "2024-11-06",
      },
      body: JSON.stringify({
        model: "gen3a_turbo",
        promptImage: params.imageUrl,
        promptText: promptText,
        duration: 5, // Runway only accepts exactly 5 or 10
        ratio: "768:1280",
        watermark: false,
      }),
    });

    if (!createResponse.ok) {
      const errorText = await createResponse.text();
      console.error("[Step 4 Fallback] Runway error:", createResponse.status, errorText);
      return { success: false, error: `Runway API error: ${createResponse.status} - ${errorText}` };
    }

    const createData = await createResponse.json();
    const taskId = createData.id;
    console.log("[Step 4 Fallback] Task created:", taskId);

    // Poll for completion
    const maxAttempts = 30;
    const pollInterval = 5000;

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      await new Promise(resolve => setTimeout(resolve, pollInterval));

      const statusResponse = await fetch(`https://api.dev.runwayml.com/v1/tasks/${taskId}`, {
        method: "GET",
        headers: {
          "Authorization": `Bearer ${RUNWAY_API_KEY}`,
          "X-Runway-Version": "2024-11-06",
        }
      });

      if (!statusResponse.ok) continue;

      const statusData = await statusResponse.json();
      console.log(`[Step 4 Fallback] Status: ${statusData.status} (attempt ${attempt + 1})`);

      if (statusData.status === "SUCCEEDED") {
        const videoUrl = statusData.output?.[0] || statusData.artifacts?.[0]?.url;
        if (videoUrl) {
          console.log("[Step 4 Fallback] Video ready:", videoUrl);
          return { success: true, videoUrl, taskId };
        }
      }

      if (statusData.status === "FAILED") {
        return { success: false, taskId, error: statusData.failure || "Generation failed" };
      }
    }

    return { success: false, taskId, error: "Timeout" };

  } catch (error) {
    console.error("[Step 4 Fallback] Exception:", error);
    return { success: false, error: error instanceof Error ? error.message : "Unknown error" };
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { contentItemId, voiceId } = await req.json();
    
    // Default voice if none provided (Laura - calm, reflective)
    const selectedVoiceId = voiceId || "FGY2WhTYpPnrIDTdsKH5";

    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    // Fetch content item with influencer data
    const { data: content, error: contentError } = await supabase
      .from("content_items")
      .select(`
        id,
        topic,
        caption_v1,
        visual_asset_url,
        influencer_id,
        influencers (
          id,
          name,
          handle,
          gender,
          niche
        )
      `)
      .eq("id", contentItemId)
      .single();

    if (contentError || !content) {
      return new Response(JSON.stringify({ 
        success: false, 
        error: "Content not found" 
      }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Fetch persona
    const { data: persona } = await supabase
      .from("personas")
      .select("bio, voice_style, personality, content_pillars")
      .eq("influencer_id", content.influencer_id)
      .single();

    const influencer = content.influencers as any;
    const result: PipelineResult = { success: false, steps: {} };

    console.log("=== STARTING VIDEO PIPELINE TEST ===");
    console.log("Content ID:", contentItemId);
    console.log("Influencer:", influencer?.name);
    console.log("Caption:", content.caption_v1);
    console.log("Image URL:", content.visual_asset_url);

    // Step 1: Analyze image
    const imageAnalysis = await analyzeImageWithVision(content.visual_asset_url);
    result.steps.imageAnalysis = imageAnalysis;

    if (!imageAnalysis.success) {
      result.error = "Image analysis failed";
      return new Response(JSON.stringify(result), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Step 2: Generate prompt
    const personaDescription = persona 
      ? `${persona.personality || ""} ${persona.voice_style || ""}`.trim()
      : `${influencer?.name} is warm, reflective, emotionally present and deeply human. Their tone is calm, thoughtful and inviting.`;

    // Calculate duration based on text length
    const caption = content.caption_v1 || "";
    const wordCount = caption.split(/\s+/).length;
    const estimatedDuration = Math.max(5, Math.min(10, Math.ceil((wordCount / 120) * 60)));

    const promptGeneration = generateVideoPrompt({
      influencerName: influencer?.name || "the influencer",
      personaDescription,
      imageAnalysis: imageAnalysis.analysis || "",
      scriptText: caption,
      duration: estimatedDuration,
    });
    result.steps.promptGeneration = promptGeneration;

    if (!promptGeneration.success) {
      result.error = "Prompt generation failed";
      return new Response(JSON.stringify(result), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Step 3: Generate audio
    const audioGeneration = await generateAudioWithElevenLabs({
      text: caption,
      voiceId: selectedVoiceId,
      influencerId: content.influencer_id,
    });
    result.steps.audioGeneration = audioGeneration;
    result.finalAudioUrl = audioGeneration.audioUrl;

    if (!audioGeneration.success) {
      result.error = "Audio generation failed";
      return new Response(JSON.stringify(result), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Step 4: Generate video with Runway
    const videoGeneration = await generateVideoWithRunway({
      imageUrl: content.visual_asset_url,
      audioUrl: audioGeneration.audioUrl!,
      duration: audioGeneration.duration,
    });
    result.steps.videoGeneration = videoGeneration;
    result.finalVideoUrl = videoGeneration.videoUrl;

    if (!videoGeneration.success) {
      result.error = "Video generation failed";
      return new Response(JSON.stringify(result), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    result.success = true;

    console.log("=== PIPELINE COMPLETE ===");
    console.log("Final Video:", result.finalVideoUrl);
    console.log("Final Audio:", result.finalAudioUrl);

    return new Response(JSON.stringify(result), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  } catch (error) {
    console.error("Pipeline error:", error);
    return new Response(JSON.stringify({ 
      success: false, 
      error: error instanceof Error ? error.message : "Unknown error" 
    }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
