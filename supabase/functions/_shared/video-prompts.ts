/**
 * VIDEO GENERATION PROMPTS
 * ========================
 * 
 * Prompts globais para geração de vídeos de Reels com aparência ultra-realista.
 * Usados quando APIs suportam prompts de texto (ex: Runway Image-to-Video).
 * 
 * NOTA: HeyGen usa lip-sync automático e não suporta prompts de texto customizados.
 *       Para HeyGen, as diretrizes são aplicadas através das configurações de API.
 */

/**
 * PROMPT BASE GLOBAL - Para vídeos de Reels (9:16)
 * 
 * Usado em todas as gerações de vídeo que suportam prompts de texto.
 * Garante aparência humana real, sem estética de IA/avatar.
 */
export const GLOBAL_REELS_VIDEO_PROMPT = `Generate an ultra-realistic vertical 9:16 video with the appearance of real human footage for Instagram Reels. Treat the received image as the initial frame of a real recording and make the entire scene come to life naturally and continuously, without any AI appearance.

Identity and fidelity:
- Fully preserve the identity of the influencer present in the image.
- Do not alter features, proportions, face shape, eyes, nose, mouth, jaw, skin tone, apparent age, or any individual characteristics.
- Prohibit face "reinterpretation". The face must remain faithful to the original in all frames.

Complete human animation (not just the face):
- Animate face, head, neck, shoulders, and torso with continuous human micro-movements.
- Include visible subtle breathing, small posture adjustments, head micro-tilts, and natural variations of facial tension while speaking.
- No body part can appear frozen, rigid, or repetitive.

Speech and expressiveness:
- Extremely precise and human lip synchronization with natural movements of mouth, jaw, cheeks, and lips.
- Spontaneous micro-expressions coherent with the audio content.
- Irregular and natural blinking, realistic eye movements, human focus, no fixed stare.

Visual realism:
- Skin with realistic texture, subtle micro-imperfections, and natural light response during movement.
- Coherent and real lighting (soft natural light or professional studio), no "plastic shine".
- Slight and realistic depth of field when applicable.

Scenery and rest of the image:
- Background and scene elements may have natural micro-variations (slight parallax, subtle variation of light and depth) only when compatible with the original image.
- Prohibit distortions, warping, artificial tremors, and geometry changes in the environment.

Mandatory final style:
- Appearance of real video recorded by professional camera, natural and human.
- Completely avoid: avatar visual, digital puppet, CGI, cartoon, AI filter, exaggerated expression, mechanical movements, pattern repetition.
- The result must be indistinguishable from a real human video, ready for Reels.

If there is a conflict between realism and movement, always prioritize: identity fidelity + human naturalness + total absence of synthetic appearance.`;

/**
 * Prompt compacto para APIs com limite de caracteres (ex: Runway 990 chars)
 */
export const COMPACT_REELS_VIDEO_PROMPT = `Ultra-realistic 9:16 vertical video for Instagram Reels. Preserve exact face identity from source image. Animate head, shoulders, torso with natural human micro-movements. Include subtle breathing, natural blinking, human eye focus. Lip sync must be precise and organic. Skin with realistic texture and natural lighting. No AI appearance, no avatar look, no CGI, no frozen parts. Result must look like real professional camera footage of a real human.`;

/**
 * Construir prompt completo para geração de vídeo
 * Combina o prompt base com contexto específico do conteúdo
 */
export function buildVideoGenerationPrompt(options: {
  baseImageDescription?: string;
  speakingAction?: boolean;
  cameraMovement?: "static" | "subtle_zoom" | "slight_pan";
  duration?: number;
  compact?: boolean;
}): string {
  const basePrompt = options.compact ? COMPACT_REELS_VIDEO_PROMPT : GLOBAL_REELS_VIDEO_PROMPT;
  
  const additions: string[] = [];
  
  if (options.speakingAction) {
    additions.push("The subject is speaking directly to camera with engaging expression.");
  }
  
  if (options.cameraMovement === "subtle_zoom") {
    additions.push("Apply very subtle slow zoom in during the video.");
  } else if (options.cameraMovement === "slight_pan") {
    additions.push("Apply very slight natural camera movement.");
  }
  
  if (options.duration) {
    additions.push(`Target duration: ${options.duration} seconds.`);
  }
  
  if (additions.length > 0) {
    return `${basePrompt}\n\nAdditional context:\n${additions.join("\n")}`;
  }
  
  return basePrompt;
}

/**
 * Diretrizes de qualidade para HeyGen (documentação, não prompt)
 * HeyGen não usa prompts de texto, mas estas são as diretrizes internas
 */
export const HEYGEN_QUALITY_GUIDELINES = {
  // Identidade
  identityPreservation: true,
  noFaceReinterpretation: true,
  
  // Animação
  fullBodyAnimation: true, // rosto, cabeça, ombros, torso
  naturalBreathing: true,
  microMovements: true,
  irregularBlinking: true,
  
  // Qualidade visual
  realisticSkinTexture: true,
  naturalLighting: true,
  depthOfField: true,
  
  // Proibições
  noAvatarAppearance: true,
  noCGI: true,
  noCartoon: true,
  noAIFilter: true,
  noFrozenParts: true,
  noMechanicalMovements: true,
  
  // Configurações técnicas
  resolution: { width: 1080, height: 1920 },
  aspectRatio: "9:16" as const,
  format: "mp4",
};
