import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { sanitizeRunwayPrompt, RUNWAY_CONFIG } from "../_shared/runway-utils.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const RUNWAY_API_KEY = Deno.env.get('RUNWAY_API_KEY');

// Video duration options
const VIDEO_DURATIONS = {
  short: { min: 7, max: 15, scenes: 3 },
  medium: { min: 15, max: 30, scenes: 5 },
  long: { min: 30, max: 45, scenes: 6 }
};

// Music style options per niche
const MUSIC_STYLES: Record<string, string[]> = {
  Food: ['acoustic chill', 'jazzy upbeat', 'cozy ambient'],
  Fitness: ['energetic electronic', 'motivational beats', 'workout intensity'],
  Parenthood: ['warm acoustic', 'playful upbeat', 'gentle ambient'],
  Fashion: ['stylish electronic', 'minimal techno', 'trendy beats'],
  Lifestyle: ['modern chill', 'upbeat pop', 'inspiring ambient'],
  Beauty: ['elegant electronic', 'soft ambient', 'glamorous beats'],
  Travel: ['adventurous orchestral', 'world music fusion', 'epic ambient'],
  Tech: ['futuristic electronic', 'minimal synth', 'tech beats'],
  Wellness: ['meditation ambient', 'nature sounds', 'zen acoustic'],
  default: ['modern chill', 'upbeat ambient', 'lifestyle beats']
};

// Camera movements for video montage
const CAMERA_MOVEMENTS = [
  'slow_zoom_in',
  'slow_zoom_out', 
  'pan_left',
  'pan_right',
  'pan_up',
  'pan_down',
  'ken_burns'
];

function getTodayKey(): string {
  const now = new Date();
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return formatter.format(now);
}

function getRandomMusicStyle(niche: string): string {
  const styles = MUSIC_STYLES[niche] || MUSIC_STYLES.default;
  return styles[Math.floor(Math.random() * styles.length)];
}

function getRandomCameraMovement(): string {
  return CAMERA_MOVEMENTS[Math.floor(Math.random() * CAMERA_MOVEMENTS.length)];
}

// Validate influencer has ready Identity Pack with minimum images
async function validateIdentityPack(supabase: any, influencerId: string): Promise<{
  valid: boolean;
  images: string[];
  message: string;
  anchorImage: string | null;
}> {
  const { data: influencer } = await supabase
    .from("influencers")
    .select("identity_images, identity_pack_status, identity_reference_url")
    .eq("id", influencerId)
    .single();

  if (!influencer) {
    return { valid: false, images: [], message: "Influencer not found", anchorImage: null };
  }

  if (influencer.identity_pack_status !== 'Ready') {
    return { 
      valid: false, 
      images: [], 
      message: `Identity Pack not ready. Status: ${influencer.identity_pack_status || 'None'}`,
      anchorImage: null 
    };
  }

  const images = (influencer.identity_images as string[]) || [];
  
  // Minimum 4 images required for video variety
  if (images.length < 4) {
    return { 
      valid: false, 
      images, 
      message: `Need at least 4 identity images, found ${images.length}`,
      anchorImage: null 
    };
  }

  // First image is always the anchor
  const anchorImage = images[0] || influencer.identity_reference_url;

  return { 
    valid: true, 
    images, 
    message: "Identity Pack valid",
    anchorImage 
  };
}

// Generate video script based on persona and content objective
async function generateVideoScript(
  supabase: any,
  influencerId: string,
  persona: any,
  niche: string,
  objective: string,
  sceneCount: number,
  isPortuguese: boolean
): Promise<{
  topic: string;
  hook: string;
  scenes: Array<{
    sceneNumber: number;
    intention: string;
    duration: number;
    cameraMovement: string;
    imageIndex: number;
  }>;
  caption: string;
  hashtags: string;
  cta: string;
}> {
  const systemPrompt = isPortuguese
    ? `Você é um roteirista de vídeos curtos para Instagram Reels, TikTok e YouTube Shorts.
Crie roteiros impactantes, visuais e que funcionem SEM narração.
NUNCA mencione IA, automação ou sistemas.

PERSONA:
Bio: ${persona.bio || 'Criador de conteúdo autêntico'}
Voz: ${persona.voice_style || 'Engajador e inspirador'}
Nicho: ${niche}

Responda APENAS em JSON válido.`
    : `You are a short video scriptwriter for Instagram Reels, TikTok and YouTube Shorts.
Create impactful, visual scripts that work WITHOUT narration.
NEVER mention AI, automation or systems.

PERSONA:
Bio: ${persona.bio || 'Authentic content creator'}
Voice: ${persona.voice_style || 'Engaging and inspiring'}
Niche: ${niche}

Respond ONLY in valid JSON.`;

  const userPrompt = isPortuguese
    ? `Crie um roteiro de vídeo curto com ${sceneCount} cenas.
Objetivo: ${objective || 'inspirar e engajar'}

O vídeo usará fotos do criador com efeitos de câmera (zoom, pan, transições).
NÃO haverá narração - apenas música de fundo.
O texto será adicionado como legenda depois.

Gere JSON:
{
  "topic": "Tema principal do vídeo (máx 60 chars)",
  "hook": "Gancho inicial que captura atenção (máx 15 palavras)",
  "scenes": [
    {
      "sceneNumber": 1,
      "intention": "O que esta cena comunica visualmente",
      "duration": 3,
      "suggestedMovement": "zoom_in | zoom_out | pan_left | pan_right | ken_burns"
    }
    // repita para ${sceneCount} cenas
  ],
  "caption": "Legenda envolvente (máx 200 chars)",
  "hashtags": "#hashtag1 #hashtag2 (máx 6)",
  "cta": "CTA curto"
}`
    : `Create a short video script with ${sceneCount} scenes.
Objective: ${objective || 'inspire and engage'}

The video will use creator photos with camera effects (zoom, pan, transitions).
There will be NO narration - only background music.
Text will be added as caption later.

Generate JSON:
{
  "topic": "Main video theme (max 60 chars)",
  "hook": "Opening hook that captures attention (max 15 words)",
  "scenes": [
    {
      "sceneNumber": 1,
      "intention": "What this scene visually communicates",
      "duration": 3,
      "suggestedMovement": "zoom_in | zoom_out | pan_left | pan_right | ken_burns"
    }
    // repeat for ${sceneCount} scenes
  ],
  "caption": "Engaging caption (max 200 chars)",
  "hashtags": "#hashtag1 #hashtag2 (max 6)",
  "cta": "Short CTA"
}`;

  const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${LOVABLE_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "google/gemini-2.5-flash",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt }
      ],
      max_tokens: 1024,
      temperature: 0.8,
    }),
  });

  if (!response.ok) {
    throw new Error(`AI API error: ${response.status}`);
  }

  const data = await response.json();
  let content = data.choices?.[0]?.message?.content || "";
  
  // Clean JSON
  if (content.startsWith("```json")) content = content.slice(7);
  if (content.startsWith("```")) content = content.slice(3);
  if (content.endsWith("```")) content = content.slice(0, -3);

  const script = JSON.parse(content.trim());

  // Assign camera movements and image indices to scenes
  const processedScenes = script.scenes.map((scene: any, index: number) => ({
    sceneNumber: scene.sceneNumber || index + 1,
    intention: scene.intention,
    duration: scene.duration || 3,
    cameraMovement: scene.suggestedMovement || getRandomCameraMovement(),
    imageIndex: index // Will be mapped to actual identity images
  }));

  return {
    topic: script.topic,
    hook: script.hook,
    scenes: processedScenes,
    caption: script.caption,
    hashtags: script.hashtags,
    cta: script.cta
  };
}

// Using shared sanitizeRunwayPrompt from _shared/runway-utils.ts

// Generate video using Runway API for real video with motion
async function generateVideoWithRunway(
  anchorImage: string,
  prompt: string,
  duration: number = 5
): Promise<{ success: boolean; videoUrl: string | null; error: string | null }> {
  // Sanitize prompt to ensure it's under 1000 chars (Runway limit)
  const sanitizedPrompt = sanitizeRunwayPrompt(prompt);
  
  if (!RUNWAY_API_KEY) {
    console.log("[Runway] API key not configured, skipping");
    return { success: false, videoUrl: null, error: "RUNWAY_API_KEY not configured" };
  }

  console.log("[Runway] Starting video generation...");

  try {
    // Create image-to-video task with Runway Gen-3 Alpha
    const createResponse = await fetch("https://api.dev.runwayml.com/v1/image_to_video", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${RUNWAY_API_KEY}`,
        "Content-Type": "application/json",
        "X-Runway-Version": "2024-11-06"
      },
      body: JSON.stringify({
        model: "gen3a_turbo",
        promptImage: anchorImage,
        promptText: sanitizedPrompt, // Use sanitized prompt (max 1000 chars)
        duration: duration,
        ratio: "768:1280",
        watermark: false
      }),
    });

    if (!createResponse.ok) {
      const errorText = await createResponse.text();
      console.error("[Runway] Create task error:", createResponse.status, errorText);

      let parsedMessage: string | undefined;
      try {
        const parsed = JSON.parse(errorText);
        parsedMessage = parsed?.error || parsed?.message;
      } catch {
        // ignore
      }

      const msg = parsedMessage || errorText || `Runway API error: ${createResponse.status}`;
      return { success: false, videoUrl: null, error: msg };
    }

    const createData = await createResponse.json();
    const taskId = createData.id;
    console.log("[Runway] Task created:", taskId);

    // Poll for completion (max 2 minutes)
    const maxAttempts = 24;
    const pollInterval = 5000;

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      await new Promise(resolve => setTimeout(resolve, pollInterval));

      const statusResponse = await fetch(`https://api.dev.runwayml.com/v1/tasks/${taskId}`, {
        method: "GET",
        headers: {
          "Authorization": `Bearer ${RUNWAY_API_KEY}`,
          "X-Runway-Version": "2024-11-06"
        }
      });

      if (!statusResponse.ok) {
        console.error("[Runway] Status check failed:", statusResponse.status);
        continue;
      }

      const statusData = await statusResponse.json();
      console.log("[Runway] Status:", statusData.status);

      if (statusData.status === "SUCCEEDED") {
        const videoUrl = statusData.output?.[0] || statusData.artifacts?.[0]?.url;
        if (videoUrl) {
          console.log("[Runway] Video generated successfully:", videoUrl);
          return { success: true, videoUrl, error: null };
        }
        return { success: false, videoUrl: null, error: "No video URL in response" };
      }

      if (statusData.status === "FAILED") {
        const errorMsg = statusData.failure || statusData.failureCode || "Generation failed";
        console.error("[Runway] Generation failed:", errorMsg);
        return { success: false, videoUrl: null, error: errorMsg };
      }
    }

    return { success: false, videoUrl: null, error: "Timeout waiting for video generation" };
  } catch (error) {
    console.error("[Runway] Exception:", error);
    return { success: false, videoUrl: null, error: error instanceof Error ? error.message : "Unknown error" };
  }
}

// Generate video using identity images with motion effects
async function generateVideoFromImages(
  identityImages: string[],
  scenes: any[],
  anchorImage: string,
  musicStyle: string
): Promise<{
  success: boolean;
  videoUrl: string | null;
  duration: number;
  error: string | null;
}> {
  // Map scenes to identity images (ensure anchor appears at least once)
  const imageMapping: string[] = [];
  
  for (let i = 0; i < scenes.length; i++) {
    if (i === 0 || i === scenes.length - 1) {
      // First and last scene use anchor image
      imageMapping.push(anchorImage);
    } else {
      // Other scenes use rotation of identity images
      const imageIndex = i % identityImages.length;
      imageMapping.push(identityImages[imageIndex]);
    }
  }

  // Calculate total duration
  const totalDuration = scenes.reduce((sum: number, scene: any) => sum + (scene.duration || 3), 0);

  // Ensure anchor is a string URL
  let anchorUrl = anchorImage;
  if (typeof anchorUrl === 'object' && anchorUrl !== null) {
    anchorUrl = (anchorUrl as any).url || (anchorUrl as any).publicUrl || String(anchorUrl);
  }

  // Build motion prompt based on scenes
  const sceneDescriptions = scenes.map((scene: any) => scene.intention).join(". ");
  const motionPrompt = `Professional social media video. ${sceneDescriptions}. Style: ${musicStyle}. Smooth, elegant motion. Instagram Reel aesthetic.`;

  // PRIORITY 1: Try Runway API for real video generation
  console.log("[GenerateVideoFromImages] Attempting Runway API...");
  const runwayResult = await generateVideoWithRunway(anchorUrl, motionPrompt, 5);
  
  if (runwayResult.success && runwayResult.videoUrl) {
    console.log("[GenerateVideoFromImages] Runway succeeded!");
    return {
      success: true,
      videoUrl: runwayResult.videoUrl,
      duration: 5,
      error: null
    };
  }
  
  console.log("[GenerateVideoFromImages] Runway failed or unavailable:", runwayResult.error);

  // FALLBACK 2: Try Lovable video-composer (may not be available)
  console.log("[GenerateVideoFromImages] Trying Lovable video-composer fallback...");
  
  const scenePrompts = scenes.map((scene: any, index: number) => ({
    image_url: imageMapping[index],
    duration: scene.duration,
    movement: scene.cameraMovement,
    transition: index < scenes.length - 1 ? 'crossfade' : 'none'
  }));

  try {
    const response = await fetch("https://ai.gateway.lovable.dev/v1/video/generate", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "lovable/video-composer",
        scenes: scenePrompts,
        output: {
          resolution: "1080x1920",
          aspect_ratio: "9:16",
          codec: "h264",
          format: "mp4"
        },
        audio: {
          style: musicStyle,
          volume: 0.7
        }
      }),
    });

    if (response.ok) {
      const data = await response.json();
      if (data.video_url || data.url) {
        console.log("[GenerateVideoFromImages] Lovable composer succeeded");
        return {
          success: true,
          videoUrl: data.video_url || data.url,
          duration: totalDuration,
          error: null
        };
      }
    }
  } catch (e) {
    console.log("[GenerateVideoFromImages] Lovable composer failed:", e);
  }

  // FALLBACK 3: Try image-to-video animation
  console.log("[GenerateVideoFromImages] Trying Lovable animate fallback...");
  
  try {
    const fallbackResponse = await fetch("https://ai.gateway.lovable.dev/v1/images/animate", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        image_url: anchorUrl,
        prompt: motionPrompt,
        duration: 5,
        aspect_ratio: "9:16"
      }),
    });

    if (fallbackResponse.ok) {
      const fallbackData = await fallbackResponse.json();
      let extractedUrl = fallbackData.video_url || fallbackData.url || fallbackData.output_url;
      if (typeof extractedUrl === 'object' && extractedUrl !== null) {
        extractedUrl = extractedUrl.url || extractedUrl.publicUrl || String(extractedUrl);
      }
      
      if (extractedUrl) {
        console.log("[GenerateVideoFromImages] Lovable animate succeeded");
        return {
          success: true,
          videoUrl: extractedUrl,
          duration: 5,
          error: null
        };
      }
    }
  } catch (e) {
    console.log("[GenerateVideoFromImages] Lovable animate failed:", e);
  }

  // FINAL FALLBACK: No provider succeeded
  console.log("[GenerateVideoFromImages] All video APIs unavailable");
  return {
    success: false,
    videoUrl: null,
    duration: 0,
    error: "No video provider available (Runway credit/API issue or provider unavailable)"
  };
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { 
      influencerId, 
      objective,
      duration: durationPreset = 'short',
      platformTargets = ['Instagram Reels', 'TikTok', 'YouTube Shorts'],
      skipAutomationCheck = false
    } = await req.json();

    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY is not configured");
    }

    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
    const today = getTodayKey();

    // Check automation settings
    if (!skipAutomationCheck) {
      const { data: settings } = await supabase
        .from("settings")
        .select("automation_enabled, content_factory_enabled")
        .single();

      if (settings && (!settings.automation_enabled || !settings.content_factory_enabled)) {
        console.log('[GenerateVideoShort] Automation paused');
        return new Response(JSON.stringify({ 
          error: 'Automation paused',
          code: 'AUTOMATION_PAUSED'
        }), {
          status: 403,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
    }

    // Get influencer data
    const { data: influencer, error: infError } = await supabase
      .from("influencers")
      .select("*")
      .eq("id", influencerId)
      .single();

    if (infError || !influencer) {
      throw new Error(`Influencer not found: ${influencerId}`);
    }

    console.log(`[GenerateVideoShort] Starting for ${influencer.name} (${influencer.niche})`);

    // CRITICAL: Validate Identity Pack before proceeding
    const identityValidation = await validateIdentityPack(supabase, influencerId);
    
    if (!identityValidation.valid) {
      console.log(`[GenerateVideoShort] Identity validation failed: ${identityValidation.message}`);
      
      await supabase.from("activity_logs").insert({
        influencer_id: influencerId,
        event_type: "Error",
        message: "VideoShort generation blocked - Identity Pack validation failed",
        payload: { reason: identityValidation.message }
      });

      return new Response(JSON.stringify({
        error: identityValidation.message,
        code: 'IDENTITY_PACK_INVALID'
      }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Get persona
    const { data: persona } = await supabase
      .from("personas")
      .select("*")
      .eq("influencer_id", influencerId)
      .single();

    if (!persona || !persona.bio) {
      return new Response(JSON.stringify({
        error: "Missing Persona. Generate Persona first.",
        code: "MISSING_PERSONA"
      }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const isPortuguese = (persona.language || influencer.language || 'pt-BR') === 'pt-BR';
    const durationConfig = VIDEO_DURATIONS[durationPreset as keyof typeof VIDEO_DURATIONS] || VIDEO_DURATIONS.short;
    const musicStyle = getRandomMusicStyle(influencer.niche);

    console.log(`[GenerateVideoShort] Generating script with ${durationConfig.scenes} scenes...`);

    // 1. Generate video script
    const script = await generateVideoScript(
      supabase,
      influencerId,
      persona,
      influencer.niche,
      objective || 'inspirar e engajar',
      durationConfig.scenes,
      isPortuguese
    );

    console.log(`[GenerateVideoShort] Script generated: "${script.topic}"`);

    // 2. Create content item first (Draft status)
    const contentData = {
      influencer_id: influencerId,
      type: 'VideoShort' as const,
      topic: script.topic,
      hook_a: script.hook,
      caption_v1: script.caption,
      hashtags: script.hashtags,
      cta: script.cta,
      day_key: today,
      format: 'VideoShort',
      format_type: 'video_short',
      language: isPortuguese ? 'pt-BR' : 'en-US',
      status: 'Draft' as const,
      video_status: 'Generating',
      video_scenes: script.scenes,
      video_music_style: musicStyle,
      platform_targets: platformTargets,
      includes_creator_face: true, // Always true for VideoShort
      visual_status: 'None', // Video handles its own visual
      approval_status: 'NeedsReview' // VideoShorts always need review
    };

    const { data: contentItem, error: contentError } = await supabase
      .from("content_items")
      .insert(contentData)
      .select()
      .single();

    if (contentError) {
      throw new Error(`Failed to create content item: ${contentError.message}`);
    }

    console.log(`[GenerateVideoShort] Content item created: ${contentItem.id}`);

    // 3. Generate video from identity images
    console.log(`[GenerateVideoShort] Generating video with ${identityValidation.images.length} identity images...`);
    
    const videoResult = await generateVideoFromImages(
      identityValidation.images,
      script.scenes,
      identityValidation.anchorImage!,
      musicStyle
    );

    if (!videoResult.success || !videoResult.videoUrl) {
      // Mark as failed but keep the content item for retry
      await supabase
        .from("content_items")
        .update({
          video_status: 'Failed',
          video_error: videoResult.error || 'Video generation failed'
        })
        .eq("id", contentItem.id);

      await supabase.from("activity_logs").insert({
        influencer_id: influencerId,
        event_type: "Error",
        message: "VideoShort generation failed",
        payload: { 
          content_id: contentItem.id,
          error: videoResult.error
        }
      });

      return new Response(JSON.stringify({
        success: false,
        content_id: contentItem.id,
        error: videoResult.error,
        code: 'VIDEO_GENERATION_FAILED'
      }), {
        status: 200, // Return 200 as content item was created
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // 4. Download and upload video to Supabase Storage
    console.log(`[GenerateVideoShort] Uploading video to storage...`);
    
    // Ensure videoUrl is a string
    let videoUrlString = videoResult.videoUrl;
    if (typeof videoUrlString === 'object' && videoUrlString !== null) {
      videoUrlString = (videoUrlString as any).url || (videoUrlString as any).publicUrl || String(videoUrlString);
    }
    console.log(`[GenerateVideoShort] Video URL to process: ${videoUrlString}`);
    
    let finalVideoUrl = videoUrlString;
    
    try {
      // Only try to download and re-upload if it's not already in our storage
      if (videoUrlString && !videoUrlString.includes('supabase.co/storage')) {
        const videoResponse = await fetch(videoUrlString);
        const videoBlob = await videoResponse.arrayBuffer();
        const videoBytes = new Uint8Array(videoBlob);
        
        const fileName = `${influencerId}/${contentItem.id}_${Date.now()}.mp4`;
        
        const { error: uploadError } = await supabase.storage
          .from('video-shorts')
          .upload(fileName, videoBytes, {
            contentType: 'video/mp4',
            upsert: true
          });

        if (!uploadError) {
          const { data: publicUrl } = supabase.storage
            .from('video-shorts')
            .getPublicUrl(fileName);
          
          finalVideoUrl = publicUrl.publicUrl;
          console.log(`[GenerateVideoShort] Video uploaded: ${finalVideoUrl}`);
        }
      } else {
        console.log(`[GenerateVideoShort] Using existing storage URL`);
      }
    } catch (uploadErr) {
      console.error("[GenerateVideoShort] Upload failed, using original URL:", uploadErr);
      // Continue with original URL
    }

    // 5. Update content item with final video URL
    await supabase
      .from("content_items")
      .update({
        video_asset_url: finalVideoUrl,
        video_status: 'Ready',
        video_duration_seconds: videoResult.duration,
        video_error: null
      })
      .eq("id", contentItem.id);

    // 6. Log success
    await supabase.from("activity_logs").insert({
      influencer_id: influencerId,
      event_type: "ContentGenerated",
      message: `VideoShort generated: "${script.topic}"`,
      payload: {
        content_id: contentItem.id,
        duration: videoResult.duration,
        scenes: script.scenes.length,
        music_style: musicStyle,
        platforms: platformTargets
      }
    });

    console.log(`[GenerateVideoShort] SUCCESS - Video ready: ${contentItem.id}`);

    return new Response(JSON.stringify({
      success: true,
      content_id: contentItem.id,
      topic: script.topic,
      duration: videoResult.duration,
      video_url: finalVideoUrl,
      scenes: script.scenes.length,
      platforms: platformTargets
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (error) {
    console.error("[GenerateVideoShort] Fatal error:", error);
    
    return new Response(JSON.stringify({
      success: false,
      error: error instanceof Error ? error.message : "Unknown error"
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});

