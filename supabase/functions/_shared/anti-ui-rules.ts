/**
 * ANTI-UI GENERATION RULES
 * 
 * These rules MUST be applied to ALL image generation prompts
 * to prevent the AI from generating fake social media UI/screenshots.
 * 
 * This is a CRITICAL guardrail - Instagram-like UI in generated images is FORBIDDEN.
 */

// ========== MANDATORY ANTI-UI PREFIX ==========
// This MUST be prepended to ALL image generation prompts
export const ANTI_UI_PREFIX = `
═══════════════════════════════════════════════════════════════
ABSOLUTE RULES (MUST FOLLOW - NON-NEGOTIABLE):
═══════════════════════════════════════════════════════════════

1. OUTPUT MUST BE A CLEAN PHOTO ONLY
   - Generate a photorealistic image, NOT a screenshot or mockup
   - The result must look like a real photograph taken by a camera

2. ZERO SOCIAL MEDIA UI
   - Do NOT generate any app UI, social media UI, or screenshots
   - No username bars, no headers, no icons, no buttons, no counters
   - No profile avatars, no usernames, no follower counts
   - No story progress bars, no time indicators, no navigation elements

3. ZERO FRAMES OR BORDERS
   - No post borders, no story borders, no phone frames
   - No device mockups, no screen bezels, no UI chrome
   - No Instagram-like frames, no card layouts, no profile cards

4. ZERO TEXT OF ANY KIND
   - No text, letters, words, numbers, or typography
   - No captions, labels, titles, watermarks, or logos
   - No UI glyphs, icons with text, or symbolic UI elements

5. CLEAN PHOTO ONLY
   - Pure photographic content with natural composition
   - Professional photography aesthetic
   - Real-world lighting and environment

IF ANY UI ELEMENTS APPEAR, THE RESULT IS INVALID AND WILL BE REJECTED.
═══════════════════════════════════════════════════════════════

`;

// ========== RETRY PREFIX FOR UI VIOLATIONS ==========
// Used when a generated image is rejected for containing UI elements
export const ANTI_UI_RETRY_PREFIX = `
!!! RETRY - UI VIOLATION DETECTED !!!

THE PREVIOUS IMAGE WAS REJECTED BECAUSE IT CONTAINED SOCIAL MEDIA UI OR SCREENSHOT ELEMENTS.

YOU MUST GENERATE A COMPLETELY CLEAN PHOTO:
- NO Instagram/social media interface elements whatsoever
- NO username bars, headers, icons, buttons, or counters
- NO story progress bars, no profile avatars, no navigation
- NO frames, borders, or device mockups
- NO text of any kind

GENERATE A PURE PHOTOGRAPHIC IMAGE ONLY.
The image must look like it was taken by a real camera, not a screenshot.

`;

// ========== VISUAL PROHIBITIONS (Expanded) ==========
export const VISUAL_PROHIBITIONS_EXPANDED = [
  // Context and quality
  'no unrelated scenarios',
  'no generic stock photo look',
  'no random objects',
  'no wrong environment',
  'no mismatched context',
  
  // TEXT PROHIBITION - Critical rule
  'ABSOLUTELY NO TEXT, LETTERS, WORDS, NUMBERS, OR TYPOGRAPHY ANYWHERE IN THE IMAGE',
  'no text overlays, no captions, no titles, no labels, no watermarks, no logos with text',
  'no signs with readable text, no packaging with visible text, no screens showing text',
  'pure visual content only without any typographic elements',
  
  // SOCIAL MEDIA UI PROHIBITION - Critical
  'NEVER generate images that look like social media screenshots',
  'NEVER mimic or recreate Instagram, TikTok, Facebook, or any app interface',
  'no fake Instagram story UI, no profile avatars, no usernames, no time bars, no progress bars',
  'no Instagram-like frames, no fake accounts, no social media interface mockups',
  'no like/comment/share buttons, no engagement counters, no notification badges',
  'no story reply bars, no message input fields, no emoji reaction buttons',
  'no profile headers, no username displays, no follower counts',
  'generate ONLY the content image, not a screenshot or mockup of how it would look on any platform',
  
  // FRAME/BORDER PROHIBITION
  'no phone screen frames, no device mockups, no bezel simulations',
  'no post card layouts, no UI chrome, no interface decorations',
  
  // EYES RULE - Natural and relaxed, never exaggerated
  'Eyes must be NATURALLY relaxed and open, calm confident gaze - NEVER wide-open startled or scared-looking',
  'the person must have natural, relaxed eyes as if photographed mid-conversation',
  'no squinting, no closed eyes, no drowsy look, no exaggerated wide-open stare'
];

// Joined version for prompt injection
export const VISUAL_PROHIBITIONS_STRING = VISUAL_PROHIBITIONS_EXPANDED.join('. ');

// ========== CLEAN STYLE REPLACEMENT ==========
// Use these instead of "Instagram-ready" or similar terms
export const CLEAN_PHOTO_STYLE = 'clean photorealistic lifestyle photo, professional photography, natural lighting, high resolution';

// For different content types
export const CLEAN_STYLES = {
  lifestyle: 'clean photorealistic lifestyle photo, authentic moment, natural lighting, professional quality',
  portrait: 'clean photorealistic portrait, natural expression, professional studio or environmental lighting',
  product: 'clean photorealistic product photography, professional lighting, high resolution detail',
  story: 'clean vertical photorealistic scene, full-frame composition, professional photography, 9:16 aspect ratio',
  feed: 'clean photorealistic photo, professional photography, aesthetically pleasing composition, high resolution',
  selfie: 'clean authentic selfie-style photo, natural phone camera look, casual creator vibe, no filters',
  campaign: 'clean photorealistic advertising photo, product integration, professional lighting, magazine quality',
};

// ========== UI DETECTION RESULT INTERFACE ==========
export interface UIDetectionResult {
  has_ui: boolean;
  ui_types: string[];
  confidence: number;
  evidence: string;
  has_text: boolean;
  text_evidence: string;
}

// ========== UI DETECTION PROMPT ==========
export const UI_DETECTION_PROMPT = `Analyze this image for SOCIAL MEDIA UI ELEMENTS and TEXT.

DETECT AND REPORT:

1. SOCIAL MEDIA UI ELEMENTS:
   - Story progress bars (horizontal lines at top)
   - Profile picture circles with usernames
   - Like/comment/share button rows
   - Notification badges or counters
   - Reply/message input bars
   - Instagram/TikTok/Facebook interface elements
   - Post frames or card layouts
   - Phone/device bezels or mockups
   - Any element that makes it look like a screenshot

2. TEXT OR GLYPHS:
   - Any readable text (usernames, captions, labels)
   - Numbers or counters
   - UI icons that simulate buttons
   - Watermarks or logos with text

RESPOND WITH VALID JSON ONLY:
{
  "has_ui": boolean,
  "ui_types": ["story_bar", "profile_avatar", "button_row", "post_frame", "device_bezel", "other"],
  "confidence": 0.0-1.0,
  "evidence": "brief description of UI elements found",
  "has_text": boolean,
  "text_evidence": "description of text found if any"
}

RULES:
- has_ui = true if ANY social media UI element is detected
- has_text = true if ANY readable text or UI glyphs are present
- confidence should reflect how certain you are
- List ALL ui_types that apply

BE STRICT: If the image looks like a screenshot or has any UI elements, mark has_ui = true.`;

/**
 * Build a clean prompt by removing Instagram-inducing terms
 * and adding anti-UI prefix
 */
export function buildCleanPrompt(
  basePrompt: string,
  contentType: 'lifestyle' | 'portrait' | 'product' | 'story' | 'feed' | 'selfie' | 'campaign' = 'lifestyle',
  isRetry: boolean = false
): string {
  // Remove Instagram-inducing terms
  let cleanedPrompt = basePrompt
    .replace(/Instagram[- ]?ready/gi, 'professional quality')
    .replace(/Instagram[- ]?quality/gi, 'professional quality')
    .replace(/Instagram[- ]?aesthetic/gi, 'clean aesthetic')
    .replace(/Instagram[- ]?style/gi, 'clean style')
    .replace(/Instagram lifestyle photo/gi, 'clean lifestyle photo')
    .replace(/Instagram photo/gi, 'clean photo')
    .replace(/Instagram Story frame/gi, 'vertical scene')
    .replace(/Single Instagram Story/gi, 'Single vertical')
    .replace(/for Instagram/gi, '')
    .replace(/fits the feed perfectly/gi, 'aesthetically pleasing composition')
    .replace(/profile card/gi, '')
    .replace(/social media post/gi, 'photo')
    .replace(/feed post/gi, 'photo');

  // Get appropriate style for content type
  const style = CLEAN_STYLES[contentType] || CLEAN_STYLES.lifestyle;

  // Build final prompt
  const prefix = isRetry ? ANTI_UI_RETRY_PREFIX + ANTI_UI_PREFIX : ANTI_UI_PREFIX;
  
  return `${prefix}${cleanedPrompt}

Style: ${style}

${VISUAL_PROHIBITIONS_STRING}`;
}
