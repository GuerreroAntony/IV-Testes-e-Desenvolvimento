import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { 
  enhanceVisualPromptGlobal,
  buildGlobalConstraints,
  VISUAL_ELEMENTS,
  type ContentMemoryEntry
} from "../_shared/influencer-content-rules.ts";
import { 
  isAngelicaInfluencer,
  enhanceVisualPromptForAngelica 
} from "../_shared/angelica-content-rules.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// Language to visual prompt suffix map
const LANGUAGE_VISUAL_RULES: Record<string, string> = {
  "pt-BR": "All visual elements, signs, packaging, labels, and any visible text must be in Brazilian Portuguese. Do not include any English words.",
  "en-US": "All visual elements and any visible text must be in American English.",
  "en-GB": "All visual elements and any visible text must be in British English.",
  "es-ES": "All visual elements, signs, and any visible text must be in Spanish (Spain).",
  "es-MX": "All visual elements, signs, and any visible text must be in Latin American Spanish.",
  "fr-FR": "All visual elements, signs, and any visible text must be in French.",
  "it-IT": "All visual elements, signs, and any visible text must be in Italian.",
};

// Explicit prohibitions to add to all prompts - CRITICAL: NO TEXT IN VISUALS, NO FAKE UI
const VISUAL_PROHIBITIONS = [
  "no unrelated scenarios",
  "no generic stock photo look", 
  "no random objects",
  "no wrong environment",
  "no mismatched context",
  "no text in wrong language",
  // TEXT PROHIBITION - Critical rule
  "ABSOLUTELY NO TEXT, LETTERS, WORDS, NUMBERS, OR TYPOGRAPHY ANYWHERE IN THE IMAGE",
  "no text overlays, no captions, no titles, no labels, no watermarks, no logos with text",
  "no signs with readable text, no packaging with visible text, no screens showing text",
  "pure visual content only without any typographic elements",
  // SOCIAL MEDIA UI PROHIBITION - ENHANCED
  "NEVER generate images that look like social media screenshots",
  "NEVER mimic or recreate Instagram, TikTok, Facebook, or any app interface elements",
  "no fake story UI, no profile avatars, no usernames, no time bars, no progress bars",
  "no social media frames, no fake accounts, no interface mockups",
  "no like/comment/share buttons, no engagement counters, no notification badges",
  "no story reply bars, no message input fields, no emoji reaction buttons",
  "generate ONLY a clean photorealistic image, not a screenshot or mockup of how it would look on any platform",
  // FRAME/BORDER PROHIBITION
  "no phone screen frames, no device mockups, no bezel simulations",
  "no post card layouts, no UI chrome, no interface decorations",
  // EYES RULE - Natural and relaxed, never exaggerated
  "Eyes must be NATURALLY relaxed and open, calm confident gaze - NEVER wide-open startled or scared-looking",
  "the person must have natural, relaxed eyes as if photographed mid-conversation",
  "no squinting, no closed eyes, no drowsy look, no exaggerated wide-open stare"
].join(", ");

// Format aspect ratios - normalized per platform
const FORMAT_ASPECT_RATIOS: Record<string, { ratio: string; width: number; height: number }> = {
  // Instagram Feed: 1:1 or 4:5
  "StaticPhoto": { ratio: "1:1", width: 1080, height: 1080 },
  "SelfiePhoto": { ratio: "4:5", width: 1080, height: 1350 },
  "Carousel": { ratio: "1:1", width: 1080, height: 1080 },
  // Vertical formats: 9:16
  "Story": { ratio: "9:16", width: 1080, height: 1920 },
  "ReelVideo": { ratio: "9:16", width: 1080, height: 1920 },
  "TikTokVideo": { ratio: "9:16", width: 1080, height: 1920 },
  "YouTubeShort": { ratio: "9:16", width: 1080, height: 1920 },
  // YouTube Long: 16:9
  "YouTubeLong": { ratio: "16:9", width: 1920, height: 1080 },
};

// Get format specs
function getFormatSpecs(format: string): { ratio: string; width: number; height: number } {
  return FORMAT_ASPECT_RATIOS[format] || FORMAT_ASPECT_RATIOS["StaticPhoto"];
}

// Check if influencer has valid visual identity (minimum 5 images)
const MIN_IDENTITY_IMAGES = 5;

async function checkVisualIdentity(supabase: any, influencerId: string): Promise<{ valid: boolean; images: string[]; message: string }> {
  try {
    const { data: influencer } = await supabase
      .from("influencers")
      .select("identity_images")
      .eq("id", influencerId)
      .single();
    
    if (!influencer) {
      return { valid: false, images: [], message: "Influencer not found" };
    }
    
    const images = (influencer.identity_images as string[]) || [];
    
    if (images.length < MIN_IDENTITY_IMAGES) {
      return { 
        valid: false, 
        images, 
        message: `Visual identity incomplete: ${images.length}/${MIN_IDENTITY_IMAGES} images uploaded. Upload at least ${MIN_IDENTITY_IMAGES} reference images.` 
      };
    }
    
    return { valid: true, images, message: "Visual identity complete" };
  } catch (error) {
    console.error("Error checking visual identity:", error);
    return { valid: false, images: [], message: "Error checking visual identity" };
  }
}

// Get influencer identity descriptor + face anchor + reference images for consistency
const DEFAULT_SIMILARITY_THRESHOLD = 0.92;

type AnchorType = 'closeup' | 'medium' | 'fullbody';
interface AnchorImage {
  type: AnchorType;
  url: string;
  similarity_score?: number;
}

function getAnchorUrlFromJson(anchorImages: any): string | null {
  if (!anchorImages) return null;
  // anchor_images can be an array of { type, url }
  if (Array.isArray(anchorImages)) {
    const first = anchorImages.find((a) => typeof a?.url === 'string' && a.url.length > 0);
    return first?.url || null;
  }
  return null;
}

async function getInfluencerIdentity(
  supabase: any,
  influencerId: string
): Promise<{ descriptor: string | null; referenceImages: string[]; faceAnchorUrl: string | null; similarityThreshold: number }> {
  try {
    const { data: influencer } = await supabase
      .from("influencers")
      .select("identity_descriptor, identity_reference_url, identity_images, anchor_images, similarity_threshold, gender, name")
      .eq("id", influencerId)
      .single();

    if (!influencer) {
      return {
        descriptor: null,
        referenceImages: [],
        faceAnchorUrl: null,
        similarityThreshold: DEFAULT_SIMILARITY_THRESHOLD,
      };
    }

    const identityImages = (influencer.identity_images as string[]) || [];

    // Prefer explicit anchor_images (uploaded anchor), then identity_reference_url, then first identity image
    const anchorFromJson = getAnchorUrlFromJson(influencer.anchor_images);
    const faceAnchorUrl = anchorFromJson || influencer.identity_reference_url || identityImages[0] || null;

    const similarityThreshold =
      typeof influencer.similarity_threshold === 'number'
        ? influencer.similarity_threshold
        : DEFAULT_SIMILARITY_THRESHOLD;

    // Build identity description from available data
    const parts: string[] = [];

    if (influencer.identity_descriptor) {
      parts.push(influencer.identity_descriptor);
    } else {
      if (influencer.gender && influencer.gender !== "Unknown") {
        parts.push(`${influencer.gender} person`);
      }
      if (influencer.name) {
        parts.push(`named ${influencer.name}`);
      }
    }

    return {
      descriptor: parts.length > 0 ? parts.join(", ") : null,
      referenceImages: identityImages,
      faceAnchorUrl,
      similarityThreshold,
    };
  } catch (error) {
    console.error("Error fetching identity:", error);
    return {
      descriptor: null,
      referenceImages: [],
      faceAnchorUrl: null,
      similarityThreshold: DEFAULT_SIMILARITY_THRESHOLD,
    };
  }
}

// Get language rule for visual prompt
function getLanguageVisualRule(language: string): string {
  return LANGUAGE_VISUAL_RULES[language] || LANGUAGE_VISUAL_RULES["pt-BR"];
}

// Get today's date in America/Sao_Paulo timezone
function getTodayKey(): string {
  const now = new Date();
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  });
  return formatter.format(now);
}

// Get dates for the next 7 days
function getWeekDates(): string[] {
  const dates: string[] = [];
  const today = new Date();
  
  for (let i = 0; i < 7; i++) {
    const date = new Date(today);
    date.setDate(today.getDate() + i);
    const formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Sao_Paulo',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    });
    dates.push(formatter.format(date));
  }
  
  return dates;
}

// Visual Semantic Guard - analyze text and adjust prompt for coherence
async function runVisualSemanticGuard(
  contentItem: any,
  LOVABLE_API_KEY: string
): Promise<{ adjustedPrompt: string; wasAdjusted: boolean; adjustmentSummary: string }> {
  const caption = contentItem.caption_v1 || "";
  const hook = contentItem.hook_a || "";
  const topic = contentItem.topic || "";
  const format = contentItem.format || "StaticPhoto";
  const originalPrompt = contentItem.media_prompt || "";
  const language = contentItem.language || "pt-BR";

  // Build context for semantic analysis
  const textContext = `${hook} ${caption} ${topic}`.toLowerCase();
  
  // Quick semantic checks - common mismatches
  const semanticFlags: string[] = [];
  
  // Time of day check
  if (textContext.includes("manhã") || textContext.includes("morning") || textContext.includes("acordar") || textContext.includes("wake")) {
    if (originalPrompt.toLowerCase().includes("night") || originalPrompt.toLowerCase().includes("noite") || originalPrompt.toLowerCase().includes("evening")) {
      semanticFlags.push("TIME_MISMATCH: Text mentions morning but prompt mentions night");
    }
  }
  
  // Indoor/outdoor check
  if (textContext.includes("ar livre") || textContext.includes("outdoor") || textContext.includes("parque") || textContext.includes("rua")) {
    if (originalPrompt.toLowerCase().includes("indoor") || originalPrompt.toLowerCase().includes("inside") || originalPrompt.toLowerCase().includes("escritório")) {
      semanticFlags.push("LOCATION_MISMATCH: Text mentions outdoor but prompt mentions indoor");
    }
  }
  
  // Food type check
  if (textContext.includes("saudável") || textContext.includes("healthy") || textContext.includes("fit")) {
    if (originalPrompt.toLowerCase().includes("junk") || originalPrompt.toLowerCase().includes("fast food") || originalPrompt.toLowerCase().includes("pizza") || originalPrompt.toLowerCase().includes("burger")) {
      semanticFlags.push("FOOD_MISMATCH: Text mentions healthy but prompt mentions unhealthy food");
    }
  }

  // If no obvious mismatches and prompt looks okay, skip AI validation
  if (semanticFlags.length === 0 && originalPrompt.length > 50) {
    return { 
      adjustedPrompt: originalPrompt, 
      wasAdjusted: false, 
      adjustmentSummary: "No adjustment needed" 
    };
  }

  // Use AI to analyze and potentially adjust the prompt
  try {
    const analysisPrompt = `Analyze this social media content and its visual prompt for coherence.

CONTENT TEXT:
- Hook: "${hook}"
- Caption: "${caption}"
- Topic: "${topic}"
- Format: ${format}
- Language: ${language}

CURRENT VISUAL PROMPT:
"${originalPrompt}"

${semanticFlags.length > 0 ? `DETECTED ISSUES:\n${semanticFlags.join("\n")}` : ""}

TASK:
1. Check if the visual prompt accurately represents the text content
2. If there's a mismatch (wrong time, place, mood, objects), provide a corrected prompt
3. Ensure the visual matches the exact context described in the text

Respond in JSON:
{
  "is_coherent": boolean,
  "issues_found": ["issue1", "issue2"] or [],
  "adjusted_prompt": "corrected visual prompt if needed, or original if fine",
  "adjustment_reason": "explanation if adjusted"
}`;

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [{ role: "user", content: analysisPrompt }],
        max_tokens: 1024,
      }),
    });

    if (!response.ok) {
      console.log("Semantic Guard AI call failed, using original prompt");
      return { adjustedPrompt: originalPrompt, wasAdjusted: false, adjustmentSummary: "AI analysis failed, kept original" };
    }

    const data = await response.json();
    let content = data.choices?.[0]?.message?.content || "";
    
    // Parse JSON response
    if (content.startsWith("```json")) content = content.slice(7);
    if (content.startsWith("```")) content = content.slice(3);
    if (content.endsWith("```")) content = content.slice(0, -3);
    
    const analysis = JSON.parse(content.trim());
    
    if (analysis.is_coherent === false && analysis.adjusted_prompt) {
      return {
        adjustedPrompt: analysis.adjusted_prompt,
        wasAdjusted: true,
        adjustmentSummary: analysis.adjustment_reason || `Fixed: ${(analysis.issues_found || []).join(", ")}`
      };
    }
    
    return { adjustedPrompt: originalPrompt, wasAdjusted: false, adjustmentSummary: "Prompt verified as coherent" };
    
  } catch (error) {
    console.error("Semantic Guard error:", error);
    return { adjustedPrompt: originalPrompt, wasAdjusted: false, adjustmentSummary: "Error in semantic analysis" };
  }
}

// Post-generation validation - check for Instagram UI ONLY (contextual text allowed to save credits)
async function validateGeneratedImage(
  imageUrl: string,
  LOVABLE_API_KEY: string
): Promise<{ valid: boolean; issues: string[]; details: string }> {
  try {
    console.log("[ImageValidation] Checking for Instagram UI (contextual text allowed)...");
    
    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash-lite", // Using lighter model to save credits
        messages: [
          {
            role: "user",
            content: [
              {
                type: "image_url",
                image_url: { url: imageUrl }
              },
              {
                type: "text",
                text: `Analyze this image for INSTAGRAM UI ELEMENTS ONLY.

REJECT ONLY IF the image looks like a SCREENSHOT of Instagram or has fake social media UI:
- Story progress bars at the top (horizontal white/colored lines)
- Instagram profile picture circles with usernames
- Instagram story reaction buttons (heart, laugh, etc.)
- "Reply" or "Send message" input bars
- Like/comment/share icon rows
- Instagram notification badges
- Fake Instagram post frames with engagement counts

ALLOW (these are NOT problems):
- Text on books, magazines, screens, products (contextual text is OK)
- People using phones/laptops (as long as it's not showing Instagram UI)
- Any natural scene text (signs, packaging, clothing with text)
- Watermarks or small logos

RESPOND ONLY WITH JSON:
{
  "has_instagram_ui": boolean,
  "details": "brief explanation"
}

BE STRICT about Instagram UI, but LENIENT about contextual text.`
              }
            ]
          }
        ],
        temperature: 0.1
      }),
    });

    if (!response.ok) {
      console.log("[ImageValidation] API call failed, skipping validation");
      return { valid: true, issues: [], details: "Validation API unavailable" };
    }

    const data = await response.json();
    let content = data.choices?.[0]?.message?.content || "";
    
    // Parse JSON response
    if (content.startsWith("```json")) content = content.slice(7);
    if (content.startsWith("```")) content = content.slice(3);
    if (content.endsWith("```")) content = content.slice(0, -3);
    
    const result = JSON.parse(content.trim());
    
    // Only reject if has_instagram_ui is true
    if (result.has_instagram_ui === true) {
      console.log(`[ImageValidation] REJECTED - Instagram UI detected`);
      return { 
        valid: false, 
        issues: ['instagram_ui'], 
        details: result.details || "Instagram UI detected" 
      };
    }
    
    console.log("[ImageValidation] PASSED");
    return { valid: true, issues: [], details: "Image passed validation" };
    
  } catch (error) {
    console.error("[ImageValidation] Error:", error);
    // On error, allow image to pass (fail-open for availability)
    return { valid: true, issues: [], details: "Validation error - allowed" };
  }
}

// Face similarity scoring - validates generated face against the influencer's anchor/reference
async function scoreFaceSimilarity(
  lovableApiKey: string,
  anchorImageUrl: string,
  generatedImageUrl: string
): Promise<{ score: number; analysis: string; same_person: boolean }> {
  try {
    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${lovableApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          {
            role: "user",
            content: [
              { type: "image_url", image_url: { url: anchorImageUrl } },
              { type: "image_url", image_url: { url: generatedImageUrl } },
              {
                type: "text",
                text: `Compare these two images and determine if they show the SAME PERSON.\n\nThe FIRST image is the ANCHOR (definitive reference).\nThe SECOND image is the newly generated content image.\n\nRespond ONLY with valid JSON in this exact format:\n{"score": 0.XX, "same_person": true/false, "analysis": "brief explanation"}`,
              },
            ],
          },
        ],
      }),
    });

    if (!response.ok) {
      return { score: 0.0, analysis: `API error ${response.status}`, same_person: false };
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content || "";
    const clean = content.replace(/```json\n?|\n?```/g, "").trim();

    const parsed = JSON.parse(clean);
    return {
      score: typeof parsed.score === "number" ? parsed.score : 0.0,
      same_person: parsed.same_person === true,
      analysis: parsed.analysis || "",
    };
  } catch (e) {
    console.error("[FaceSimilarity] Error:", e);
    return { score: 0.0, analysis: "Similarity check error", same_person: false };
  }
}

// Build fallback prompts based on attempt number
function buildFallbackPrompt(
  originalPrompt: string, 
  attempt: number, 
  niche: string,
  includesCreatorFace: boolean
): { prompt: string; shouldDisableFace: boolean } {
  const nicheEnvironments: Record<string, string> = {
    Food: "cozy kitchen, food styling",
    Fitness: "gym environment, workout space",
    Parenthood: "warm family home, playful setting",
    Fashion: "stylish urban backdrop, minimal aesthetic",
    Lifestyle: "modern lifestyle setting, clean aesthetic",
  };

  const environment = nicheEnvironments[niche] || "lifestyle setting";

  if (attempt === 1) {
    // First attempt: use original prompt
    return { prompt: originalPrompt, shouldDisableFace: false };
  } else if (attempt === 2) {
    // Second attempt: simplified prompt
    const simplified = `Instagram lifestyle photo, ${environment}, natural daylight, professional quality, realistic, high resolution, 1:1 aspect ratio. No text overlay, no watermarks.`;
    return { prompt: simplified, shouldDisableFace: false };
  } else {
    // Third attempt: environment only, no person
    const fallback = `Instagram lifestyle photo focused on ${environment} aesthetics and objects, natural light, professional photography, no people, no text overlay, no watermarks. 1:1 aspect ratio.`;
    return { prompt: fallback, shouldDisableFace: true };
  }
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Parse body once at the start
    const body = await req.json();
    const { action, period, content_item_id } = body;
    console.log(`Processing action: ${action}, period: ${period}`);

    if (action === "queue") {
      // Queue content items for visual generation
      const dates = period === 'week' ? getWeekDates() : [getTodayKey()];
      console.log(`Queuing for dates: ${dates.join(', ')}`);

      // Get active influencers
      const { data: influencers, error: infError } = await supabase
        .from("influencers")
        .select("id")
        .eq("status", "Active");

      if (infError) throw infError;
      const influencerIds = influencers.map(i => i.id);

      // Get content items eligible for visual generation
      // RULE: Never queue locked visuals for regeneration
      const { data: contentItems, error: contentError } = await supabase
        .from("content_items")
        .select("id, influencer_id, media_prompt, visual_locked")
        .in("influencer_id", influencerIds)
        .in("day_key", dates)
        .in("status", ["Draft", "Approved"])
        .not("media_prompt", "is", null)
        .in("visual_status", ["None", "VisualFailed"])
        .or("visual_locked.is.null,visual_locked.eq.false");

      if (contentError) throw contentError;
      console.log(`Found ${contentItems?.length || 0} eligible content items`);

      if (!contentItems || contentItems.length === 0) {
        return new Response(
          JSON.stringify({ success: true, queued: 0, message: "No items to queue" }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Get existing visual jobs to avoid duplicates
      const contentIds = contentItems.map(c => c.id);
      const { data: existingJobs } = await supabase
        .from("visual_jobs")
        .select("content_item_id")
        .in("content_item_id", contentIds)
        .in("status", ["Queued", "Processing", "Done"]);

      const existingContentIds = new Set(existingJobs?.map(j => j.content_item_id) || []);
      const itemsToQueue = contentItems.filter(c => !existingContentIds.has(c.id));

      console.log(`Items to queue after filtering: ${itemsToQueue.length}`);

      if (itemsToQueue.length === 0) {
        return new Response(
          JSON.stringify({ success: true, queued: 0, message: "All items already queued" }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Create visual jobs
      const jobs = itemsToQueue.map(item => ({
        content_item_id: item.id,
        influencer_id: item.influencer_id,
        status: "Queued",
        provider: "LovableAI",
        attempts: 0
      }));

      const { error: jobError } = await supabase
        .from("visual_jobs")
        .insert(jobs);

      if (jobError) throw jobError;

      // Update content items visual_status
      const { error: updateError } = await supabase
        .from("content_items")
        .update({ visual_status: "VisualQueued" })
        .in("id", itemsToQueue.map(i => i.id));

      if (updateError) throw updateError;

      // Log activity
      await supabase.from("activity_logs").insert({
        event_type: "ContentGenerated",
        message: `Queued ${itemsToQueue.length} items for visual generation`,
        payload: { action: "VisualQueued", count: itemsToQueue.length, period }
      });

      return new Response(
        JSON.stringify({ success: true, queued: itemsToQueue.length }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (action === "process") {
      // Process queued jobs - limit to 3 per run for cost control
      const JOBS_PER_RUN = 3;
      
      const { data: jobs, error: jobsError } = await supabase
        .from("visual_jobs")
        .select(`
          *,
          content_item:content_items(id, media_prompt, visual_prompt, influencer_id, includes_creator_face, language, visual_rules_version, caption_v1, hook_a, topic, format, campaign_id),
          influencer:influencers(id, risk_level, niche, handle)
        `)
        .eq("status", "Queued")
        .order("created_at", { ascending: true })
        .limit(JOBS_PER_RUN);

      if (jobsError) throw jobsError;
      console.log(`Processing ${jobs?.length || 0} queued jobs (max ${JOBS_PER_RUN} per run)`);

      if (!jobs || jobs.length === 0) {
        return new Response(
          JSON.stringify({ success: true, processed: 0, message: "No jobs to process" }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Get settings for auto-approve
      const { data: settings } = await supabase
        .from("settings")
        .select("auto_approve_all")
        .single();

      const autoApproveAll = settings?.auto_approve_all !== false;
      const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");

      if (!LOVABLE_API_KEY) {
        throw new Error("LOVABLE_API_KEY not configured");
      }

      let processedCount = 0;
      let failedCount = 0;

      for (const job of jobs) {
        const currentAttempt = (job.attempts || 0) + 1;
        const contentItem = job.content_item as any;
        const influencer = job.influencer as any;
        
        try {
          console.log(`Processing job ${job.id}, attempt ${currentAttempt}`);

          // CRITICAL: Check if influencer has valid visual identity before processing
          const identityCheck = await checkVisualIdentity(supabase, job.influencer_id);
          
          if (!identityCheck.valid) {
            console.log(`Visual identity check failed for job ${job.id}: ${identityCheck.message}`);
            
            // Mark job as failed due to missing identity
            await supabase
              .from("visual_jobs")
              .update({
                status: "Failed",
                last_error: identityCheck.message,
                updated_at: new Date().toISOString()
              })
              .eq("id", job.id);

            await supabase
              .from("content_items")
              .update({
                visual_status: "VisualFailed",
                visual_error: identityCheck.message
              })
              .eq("id", job.content_item_id);

            failedCount++;
            continue;
          }

          // Mark as processing
          await supabase
            .from("visual_jobs")
            .update({ 
              status: "Processing", 
              attempts: currentAttempt,
              updated_at: new Date().toISOString() 
            })
            .eq("id", job.id);

          await supabase
            .from("content_items")
            .update({ visual_status: "VisualGenerating" })
            .eq("id", job.content_item_id);

          // Get persona visual guidelines
          const { data: persona } = await supabase
            .from("personas")
            .select("visual_guidelines")
            .eq("influencer_id", job.influencer_id)
            .single();

          const visualGuidelines = persona?.visual_guidelines || "";
          let originalPrompt = contentItem?.visual_prompt || contentItem?.media_prompt || "";
          const niche = influencer?.niche || "Lifestyle";
          const includesCreatorFace = contentItem?.includes_creator_face || false;
          const language = contentItem?.language || "pt-BR";
          const visualRulesVersion = contentItem?.visual_rules_version || 1;
          
          // Get identity reference images + face anchor + similarity threshold for visual generation
          const identityData = await getInfluencerIdentity(supabase, job.influencer_id);
          const referenceImages = identityData.referenceImages;
          const identityDescriptor = identityData.descriptor;
          const faceAnchorUrl = identityData.faceAnchorUrl;
          const similarityThreshold = identityData.similarityThreshold;
          
          // Fetch campaign brand assets if content belongs to a campaign
          let campaignBrandAssets: { logoUrl: string | null; productImages: string[] } = {
            logoUrl: null,
            productImages: []
          };
          
          if (contentItem?.campaign_id) {
            const { data: campaign } = await supabase
              .from("campaigns")
              .select("brand_logo_url, brand_product_images, b2c_company_images")
              .eq("id", contentItem.campaign_id)
              .single();
            
            if (campaign) {
              campaignBrandAssets.logoUrl = campaign.brand_logo_url || null;
              // Check both brand_product_images and b2c_company_images (for B2C campaigns)
              const brandProducts = (campaign.brand_product_images as string[]) || [];
              const b2cImages = (campaign.b2c_company_images as string[]) || [];
              campaignBrandAssets.productImages = [...brandProducts, ...b2cImages].filter(Boolean);
              
              console.log(`Campaign assets found - Logo: ${campaignBrandAssets.logoUrl ? 'Yes' : 'No'}, Products: ${campaignBrandAssets.productImages.length}`);
            }
          }
          
          let adjustmentSummary = "";
          let wasPromptAdjusted = false;
          
          // Check if this is Angélica for enhanced visual rules
          const isAngelica = isAngelicaInfluencer(influencer?.name || '', influencer?.handle || '');
          
          // ========== FETCH CREATIVE MEMORY FOR ANTI-REPETITION ==========
          // IMPORTANT: Exclude the current content_item_id from memory to prevent self-blocking
          // This is critical for regeneration - we want to block OTHER content elements, not our own
          const { data: creativeMemory } = await supabase
            .from("influencer_creative_memory")
            .select("content_item_id, body_direction, framing_type, dominant_emotion, text_structure")
            .eq("influencer_id", job.influencer_id)
            .neq("content_item_id", job.content_item_id) // Exclude current item
            .order("created_at", { ascending: false })
            .limit(5); // Fetch more to ensure variety even after filtering
          
          // Build visual constraints from memory (block recent framings, angles, etc.)
          const memoryEntries: ContentMemoryEntry[] = (creativeMemory || []).map((m: any) => ({
            framing: m.framing_type,
            setting: m.body_direction === 'frente' ? 'frontal' : m.body_direction,
            expression: m.dominant_emotion
          }));
          
          const visualConstraints = buildGlobalConstraints(memoryEntries);
          console.log(`[CreativeMemory] Influencer ${job.influencer_id}: ${memoryEntries.length} OTHER items in memory, blocked framings: [${visualConstraints.blockedFramings.join(', ')}], blocked expressions: [${visualConstraints.blockedExpressions.join(', ')}]`);
          // ========== END CREATIVE MEMORY FETCH ==========

          // Apply Visual Semantic Guard for version 2+ items only
          if (visualRulesVersion >= 2 && currentAttempt === 1) {
            console.log(`Running Visual Semantic Guard for v${visualRulesVersion} content...`);

            const guardResult = await runVisualSemanticGuard(contentItem, LOVABLE_API_KEY);

            if (guardResult.wasAdjusted) {
              originalPrompt = guardResult.adjustedPrompt;
              wasPromptAdjusted = true;
              adjustmentSummary = guardResult.adjustmentSummary;
              console.log(`Semantic Guard adjusted prompt: ${adjustmentSummary}`);

              // Log the adjustment
              await supabase.from("activity_logs").insert({
                influencer_id: job.influencer_id,
                event_type: "VisualPromptAdjusted",
                message: `Visual prompt adjusted for semantic coherence`,
                payload: {
                  content_item_id: job.content_item_id,
                  original_language: language,
                  adjustments_summary: adjustmentSummary,
                },
              });
            }
          }

          // Apply language + prohibitions for ALL versions (v1+)
          const languageRule = getLanguageVisualRule(language);
          originalPrompt = `${originalPrompt}. ${languageRule}. ${VISUAL_PROHIBITIONS}.`;

          // ========== APPLY GLOBAL VISUAL RULES (ALL INFLUENCERS) WITH MEMORY CONSTRAINTS (ALL VERSIONS) ==========
          console.log(
            `[GlobalRules] Applying global visual variation rules with ${visualConstraints.blockedFramings.length > 0 ? 'memory constraints' : 'no constraints'} (v${visualRulesVersion})`
          );
          originalPrompt = enhanceVisualPromptGlobal(originalPrompt, visualConstraints);

          // Apply enhanced Angélica visual rules if applicable (OVERRIDE on top of global)
          if (isAngelica) {
            console.log(`[Angélica] Applying enhanced visual variation rules (override)`);
            originalPrompt = enhanceVisualPromptForAngelica(originalPrompt);
          }

          // Save the final processed prompt
          await supabase
            .from("content_items")
            .update({ media_prompt_final: originalPrompt })
            .eq("id", job.content_item_id);


          // Get format-specific aspect ratio
          const contentFormat = contentItem?.format || "StaticPhoto";
          const formatSpecs = getFormatSpecs(contentFormat);
          
          // Build identity-locked prompt for influencer face content using anchor/reference images
          let identityPrompt = "";
          if (includesCreatorFace && faceAnchorUrl) {
            identityPrompt = `CRITICAL IDENTITY RULES - ANCHOR-BASED CONSISTENCY: You MUST recreate the EXACT SAME PERSON shown in the reference images (anchor). REQUIRED MATCH: same face shape, eyes, nose, lips, skin tone, age, and overall facial proportions. `;
            if (identityDescriptor) {
              identityPrompt += `Additional identity details: ${identityDescriptor}. `;
            }
          } else if (includesCreatorFace && identityDescriptor) {
            // Fallback to text-based identity (should be rare)
            identityPrompt = `IMPORTANT - Identity consistency: The person in this image must match this exact description: ${identityDescriptor}. Same face, same features, same person throughout all content. `;
          }
          
          // Force visual variation directives (prevents the model from simply copying the anchor)
          // We pick elements different from memory and explicitly instruct the model to vary them.
          const pickVaried = (options: string[], blocked: string[]) => {
            const allowed = options.filter((o) => !blocked.includes(o));
            const list = allowed.length > 0 ? allowed : options;
            const idx = Math.abs((Date.now() + (job.content_item_id?.length || 0)) % list.length);
            return list[idx];
          };

          const variationDirectives = `
VARIAÇÃO OBRIGATÓRIA (ANTI-REPETIÇÃO):
- Use um enquadramento DIFERENTE do recente: ${pickVaried(VISUAL_ELEMENTS.framings, visualConstraints.blockedFramings)}
- Use uma expressão DIFERENTE do recente: ${pickVaried(VISUAL_ELEMENTS.expressions, visualConstraints.blockedExpressions)}
- Varie ângulo, cenário, iluminação e pose também: angle=${pickVaried(VISUAL_ELEMENTS.angles, visualConstraints.blockedAngles)}, setting=${pickVaried(VISUAL_ELEMENTS.settings, visualConstraints.blockedSettings)}, lighting=${pickVaried(VISUAL_ELEMENTS.lighting, [])}, pose=${pickVaried(VISUAL_ELEMENTS.poses, visualConstraints.blockedPoses)}
`;

          // Build prompt based on attempt (fallback strategy) with format-specific ratio
          // ANTI-UI: Clean prompt without Instagram terminology
          const cleanGuidelines = (visualGuidelines || "Modern, clean, professional quality")
            .replace(/Instagram[- ]?ready/gi, 'professional quality')
            .replace(/Instagram/gi, 'professional');
          
          // Build MANDATORY visual guidelines block (placed BEFORE the prompt for maximum priority)
          const mandatoryGuidelinesBlock = visualGuidelines 
            ? `\nMANDATORY PERSONA VISUAL RULES (HIGHEST PRIORITY - MUST FOLLOW):\n${visualGuidelines}\n\nAPPLY THESE RULES TO THE IMAGE BELOW:\n` 
            : '';
          
          const { prompt: imagePrompt, shouldDisableFace } = buildFallbackPrompt(
            `${mandatoryGuidelinesBlock}${identityPrompt}${originalPrompt}\n\n${variationDirectives}. Style: ${cleanGuidelines}. Ultra high resolution, professional photography, ${formatSpecs.ratio} aspect ratio (${formatSpecs.width}x${formatSpecs.height}). Clean photorealistic photo. ${VISUAL_PROHIBITIONS}.`,
            currentAttempt,
            niche,
            includesCreatorFace
          );

          console.log(`Attempt ${currentAttempt} prompt (v${visualRulesVersion}), using ${referenceImages.length} reference images: ${imagePrompt.substring(0, 200)}...`);

          // Build message content - include face anchor / identity references AND campaign brand assets
          let messageContent: any = imagePrompt;

          // Determine if we should use multi-modal with reference images
          const hasFaceAnchor = includesCreatorFace && !!faceAnchorUrl && !shouldDisableFace;
          const hasCampaignAssets = campaignBrandAssets.logoUrl || campaignBrandAssets.productImages.length > 0;
          
          if (hasFaceAnchor || hasCampaignAssets) {
            // Build enhanced prompt with brand asset instructions
            let enhancedPrompt = imagePrompt;

            if (hasFaceAnchor) {
              enhancedPrompt = `${enhancedPrompt}. CRITICAL: The face must match the anchor/reference person EXACTLY. If you cannot match the reference identity precisely, do not generate.`;
            }

            if (campaignBrandAssets.logoUrl) {
              enhancedPrompt = `${enhancedPrompt}. IMPORTANT: Include the brand logo from the reference images as a visible element in the composition. The logo should be tastefully integrated - visible but not overwhelming.`;
            }

            if (campaignBrandAssets.productImages.length > 0) {
              enhancedPrompt = `${enhancedPrompt}. CRITICAL: Feature the product exactly as shown in the product reference images. Maintain the product's exact appearance, colors, packaging, and branding. The product must be the central focus or prominently featured.`;
            }

            // Use multi-modal message with all reference images
            const contentArray: any[] = [{ type: "text", text: enhancedPrompt }];

            // Add face anchor first (strongest identity signal)
            if (hasFaceAnchor && faceAnchorUrl) {
              contentArray.push({ type: "image_url", image_url: { url: faceAnchorUrl } });
            }

            // Add extra identity images (up to 1 more) to help with consistency when available
            const extraIdentityImages = referenceImages
              .filter((u) => !!u && u !== faceAnchorUrl)
              .slice(0, 1);
            for (const imgUrl of extraIdentityImages) {
              contentArray.push({ type: "image_url", image_url: { url: imgUrl } });
            }

            // Add brand logo as reference
            if (campaignBrandAssets.logoUrl) {
              contentArray.push({ type: "image_url", image_url: { url: campaignBrandAssets.logoUrl } });
              console.log(`Added brand logo as reference: ${campaignBrandAssets.logoUrl}`);
            }

            // Add product images as reference (up to 2 products)
            const productImagesToUse = campaignBrandAssets.productImages.slice(0, 2);
            for (const imgUrl of productImagesToUse) {
              contentArray.push({ type: "image_url", image_url: { url: imgUrl } });
              console.log(`Added product image as reference: ${imgUrl}`);
            }

            messageContent = contentArray;
            console.log(
              `Built multi-modal request with ${contentArray.length - 1} reference images (face_anchor: ${hasFaceAnchor ? 1 : 0}, extra_identity: ${extraIdentityImages.length}, logo: ${campaignBrandAssets.logoUrl ? 1 : 0}, products: ${productImagesToUse.length})`
            );
          }

          // Map format to supported aspect ratio for Gemini 3 Pro Image
          const supportedAspectRatios: Record<string, string> = {
            "1:1": "1:1",
            "4:5": "3:4",  // Closest supported ratio
            "9:16": "9:16",
            "16:9": "16:9",
          };
          const aspectRatioForApi = supportedAspectRatios[formatSpecs.ratio] || "1:1";
          
          console.log(`Using aspect ratio ${aspectRatioForApi} for format ${contentFormat} (original: ${formatSpecs.ratio})`);

          const aiResponse = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
            method: "POST",
            headers: {
              Authorization: `Bearer ${LOVABLE_API_KEY}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              model: "google/gemini-3-pro-image-preview",
              messages: [
                {
                  role: "user",
                  content: messageContent
                }
              ],
              modalities: ["image", "text"],
              image_generation_config: {
                aspect_ratio: aspectRatioForApi
              }
            }),
          });

          if (!aiResponse.ok) {
            const errorText = await aiResponse.text();
            console.error(`Lovable AI error: ${aiResponse.status} - ${errorText}`);
            throw new Error(`Lovable AI error: ${aiResponse.status} - ${errorText.substring(0, 200)}`);
          }

          const aiData = await aiResponse.json();
          const base64ImageUrl = aiData.choices?.[0]?.message?.images?.[0]?.image_url?.url;

          if (!base64ImageUrl) {
            throw new Error("No image returned from AI");
          }

          console.log(`Image generated successfully for job ${job.id}, validating...`);

          // ========== POST-GENERATION VALIDATION (CRITICAL) ==========
          // Check for prohibited elements before saving
          const validation = await validateGeneratedImage(base64ImageUrl, LOVABLE_API_KEY);
          
          if (!validation.valid) {
            // Image failed validation - treat as generation failure for retry
            const validationError = `Image rejected: ${validation.issues.join(", ")}. ${validation.details}`;
            console.log(`[Validation] REJECTED job ${job.id}: ${validationError}`);
            
            // Log the rejection
            await supabase.from("activity_logs").insert({
              influencer_id: job.influencer_id,
              event_type: "Error",
              message: `Visual rejected - prohibited elements detected`,
              payload: { 
                action: "VisualValidationFailed",
                job_id: job.id, 
                content_id: job.content_item_id,
                issues: validation.issues,
                details: validation.details,
                attempt: currentAttempt
              }
            });
            
            throw new Error(validationError);
          }

          // Face identity validation (campaigns must ALWAYS respect anchor face when includes_creator_face=true)
          const shouldValidateFace = includesCreatorFace && !!faceAnchorUrl && !shouldDisableFace;
          if (shouldValidateFace) {
            console.log(`[FaceSimilarity] Validating generated face against anchor (threshold ${Math.round(similarityThreshold * 100)}%)...`);
            const sim = await scoreFaceSimilarity(LOVABLE_API_KEY, faceAnchorUrl!, base64ImageUrl);

            // Fail closed: must be same_person AND meet threshold
            if (!sim.same_person || sim.score < similarityThreshold) {
              const msg = `Face similarity failed (score ${(sim.score * 100).toFixed(0)}%, threshold ${(similarityThreshold * 100).toFixed(0)}%). ${sim.analysis}`;
              console.log(`[FaceSimilarity] REJECTED job ${job.id}: ${msg}`);
              throw new Error(msg);
            }

            console.log(`[FaceSimilarity] PASSED (score ${(sim.score * 100).toFixed(0)}%)`);
          }

          console.log(`[Validation] PASSED for job ${job.id}, uploading to storage...`);

          // Extract base64 data and upload to storage bucket
          let finalImageUrl = base64ImageUrl;
          
          if (base64ImageUrl.startsWith('data:image')) {
            // Parse base64 data
            const matches = base64ImageUrl.match(/^data:image\/(\w+);base64,(.+)$/);
            if (matches) {
              const imageType = matches[1];
              const base64Data = matches[2];
              const binaryData = Uint8Array.from(atob(base64Data), c => c.charCodeAt(0));
              
              // Generate unique filename
              const filename = `${job.content_item_id}_${Date.now()}.${imageType === 'jpeg' ? 'jpg' : imageType}`;
              const filePath = `content/${filename}`;
              
              // Upload to storage
              const { data: uploadData, error: uploadError } = await supabase
                .storage
                .from('visual-assets')
                .upload(filePath, binaryData, {
                  contentType: `image/${imageType}`,
                  upsert: true
                });
              
              if (uploadError) {
                console.error(`Storage upload error: ${uploadError.message}`);
                throw new Error(`Failed to upload image: ${uploadError.message}`);
              }
              
              // Get public URL
              const { data: publicUrlData } = supabase
                .storage
                .from('visual-assets')
                .getPublicUrl(filePath);
              
              finalImageUrl = publicUrlData.publicUrl;
              console.log(`Image uploaded to storage: ${finalImageUrl}`);
            }
          }

          // Determine approval status
          const riskLevel = influencer?.risk_level;
          let approvalStatus = "AutoApproved";
          let needsApproval = false;

          if (!autoApproveAll && riskLevel === "Medium") {
            approvalStatus = "NeedsReview";
            needsApproval = true;
          }

          // Update content item with generated visual AND LOCK IT
          const updateData: any = {
            visual_status: "VisualGenerated",
            visual_asset_url: finalImageUrl,
            visual_provider: "LovableAI",
            visual_error: null,
            approval_status: approvalStatus,
            needs_approval: needsApproval,
            // RULE: Lock visual after generation - prevents auto-regeneration
            visual_locked: true,
            visual_locked_at: new Date().toISOString()
          };

          // If we disabled face in fallback, update that too
          if (shouldDisableFace && includesCreatorFace) {
            updateData.includes_creator_face = false;
          }

          await supabase
            .from("content_items")
            .update(updateData)
            .eq("id", job.content_item_id);

          // Mark job as done
          await supabase
            .from("visual_jobs")
            .update({
              status: "Done",
              updated_at: new Date().toISOString(),
              last_error: null
            })
            .eq("id", job.id);

          processedCount++;

          // Log success
          await supabase.from("activity_logs").insert({
            influencer_id: job.influencer_id,
            event_type: "VisualBackfilled",
            message: `Visual generated for @${influencer?.handle || 'unknown'}`,
            payload: { 
              action: "VisualGenerated", 
              job_id: job.id, 
              content_id: job.content_item_id,
              provider: "LovableAI",
              attempt: currentAttempt,
              used_fallback: currentAttempt > 1
            }
          });

        } catch (error) {
          console.error(`Failed to process job ${job.id} (attempt ${currentAttempt}):`, error);
          failedCount++;

          const errorMessage = error instanceof Error ? error.message : "Unknown error";
          const newStatus = currentAttempt >= 3 ? "Failed" : "Queued";

          await supabase
            .from("visual_jobs")
            .update({
              status: newStatus,
              attempts: currentAttempt,
              last_error: errorMessage,
              updated_at: new Date().toISOString()
            })
            .eq("id", job.id);

          await supabase
            .from("content_items")
            .update({
              visual_status: newStatus === "Failed" ? "VisualFailed" : "VisualQueued",
              visual_error: errorMessage
            })
            .eq("id", job.content_item_id);

          // Log failure
          await supabase.from("activity_logs").insert({
            influencer_id: job.influencer_id,
            event_type: "Error",
            message: `Visual generation failed (attempt ${currentAttempt}/3)`,
            payload: { 
              action: newStatus === "Failed" ? "VisualFailed" : "VisualRetrying",
              job_id: job.id, 
              content_id: job.content_item_id,
              error: errorMessage,
              attempts: currentAttempt,
              will_retry: newStatus === "Queued"
            }
          });
        }
      }

      return new Response(
        JSON.stringify({ success: true, processed: processedCount, failed: failedCount }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (action === "retry") {
      // Retry failed jobs - reset attempts to 0
      const { data: failedJobs, error: failedError } = await supabase
        .from("visual_jobs")
        .select("id, content_item_id, influencer_id")
        .eq("status", "Failed");

      if (failedError) throw failedError;

      if (!failedJobs || failedJobs.length === 0) {
        return new Response(
          JSON.stringify({ success: true, retried: 0, message: "No jobs to retry" }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Reset jobs to Queued with attempts = 0
      await supabase
        .from("visual_jobs")
        .update({ 
          status: "Queued", 
          attempts: 0,
          last_error: null,
          updated_at: new Date().toISOString() 
        })
        .in("id", failedJobs.map(j => j.id));

      await supabase
        .from("content_items")
        .update({ 
          visual_status: "VisualQueued",
          visual_error: null
        })
        .in("id", failedJobs.map(j => j.content_item_id));

      // Log retry
      await supabase.from("activity_logs").insert({
        event_type: "ContentGenerated",
        message: `Retrying ${failedJobs.length} failed visual jobs`,
        payload: { action: "VisualRetry", count: failedJobs.length }
      });

      return new Response(
        JSON.stringify({ success: true, retried: failedJobs.length }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (action === "retry-single") {
      // Retry a single job by content_item_id (already parsed from body above)
      if (!content_item_id) {
        return new Response(
          JSON.stringify({ error: "content_item_id required" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const { data: job, error: jobError } = await supabase
        .from("visual_jobs")
        .select("id, influencer_id")
        .eq("content_item_id", content_item_id)
        .single();

      if (jobError || !job) {
        // Create new job if doesn't exist
        const { data: contentItem } = await supabase
          .from("content_items")
          .select("influencer_id")
          .eq("id", content_item_id)
          .single();

        if (contentItem) {
          await supabase.from("visual_jobs").insert({
            content_item_id,
            influencer_id: contentItem.influencer_id,
            status: "Queued",
            attempts: 0,
            provider: "LovableAI"
          });

          await supabase
            .from("content_items")
            .update({
              visual_status: "VisualQueued",
              visual_error: null,
              visual_asset_url: null,
              visual_locked: false,
              visual_locked_at: null,
            })
            .eq("id", content_item_id);
        }
      } else {
        // Reset existing job
        await supabase
          .from("visual_jobs")
          .update({
            status: "Queued",
            attempts: 0,
            last_error: null,
            updated_at: new Date().toISOString(),
          })
          .eq("id", job.id);

        await supabase
          .from("content_items")
          .update({
            visual_status: "VisualQueued",
            visual_error: null,
            visual_asset_url: null,
            visual_locked: false,
            visual_locked_at: null,
          })
          .eq("id", content_item_id);

        // CRITICAL: Delete old creative memory for this item to force NEW visual choices
        // This prevents the system from blocking the same elements it needs to change
        await supabase
          .from("influencer_creative_memory")
          .delete()
          .eq("content_item_id", content_item_id);
        
        console.log(`[RetryVisual] Deleted creative memory for content ${content_item_id} to force new visual`);

        // Log retry
        await supabase.from("activity_logs").insert({
          influencer_id: job.influencer_id,
          event_type: "ContentGenerated",
          message: "Visual retry requested - memory cleared for new visual",
          payload: { action: "VisualRetry", content_id: content_item_id, memory_cleared: true }
        });
      }

      return new Response(
        JSON.stringify({ success: true, message: "Job queued for retry" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    return new Response(
      JSON.stringify({ error: "Invalid action" }),
      { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error) {
    console.error("Error in process-visual-queue:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});