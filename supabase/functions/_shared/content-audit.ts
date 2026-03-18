/**
 * Content Generation Audit System
 * 
 * This module provides observability into content generation
 * WITHOUT affecting the actual generation logic or outputs.
 * 
 * Purpose: Diagnose why content/images may be repetitive
 */

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

export interface AuditEntry {
  influencer_id: string;
  influencer_handle?: string;
  influencer_name?: string;
  generation_type: 'scheduled' | 'manual' | 'campaign';
  content_id?: string;
  step: 'text_prompt' | 'image_prompt' | 'image_request' | 'image_response' | 'identity_selection' | 'variation_calculation';
  source_images?: {
    profile_image_url?: string;
    anchor_url?: string;
    last_content_image_url?: string;
    identity_images?: string[];
    campaign_assets?: string[];
  };
  selected_base_image?: string;
  prompt_parts?: {
    persona_snippet?: string;
    theme?: string;
    variation_directives?: string;
    negatives?: string;
    format_rules?: string;
    creative_memory?: any;
    blocked_elements?: any;
    angelica_overrides?: string;
    global_rules?: string;
  };
  final_prompt?: string;
  provider?: string;
  model?: string;
  seed?: string;
  params?: {
    width?: number;
    height?: number;
    aspect_ratio?: string;
    style?: string;
    temperature?: number;
    steps?: number;
    max_tokens?: number;
    [key: string]: any;
  };
  output_image_url?: string;
  output_text?: string;
  error?: string;
  meta?: {
    text_similarity_score?: number;
    image_similarity_score?: number;
    phash_distance?: number;
    similarity_alert?: boolean;
    fallback_used?: boolean;
    constraints_applied?: string[];
    identity_pack_status?: string;
    anchor_type_selected?: string;
    attempt_number?: number;
    duration_ms?: number;
    [key: string]: any;
  };
}

/**
 * Check if audit mode is enabled
 */
export async function isAuditModeEnabled(supabase: any): Promise<boolean> {
  try {
    const { data: settings } = await supabase
      .from('settings')
      .select('content_audit_mode')
      .limit(1)
      .maybeSingle();
    
    return settings?.content_audit_mode === true;
  } catch (error) {
    console.error('[ContentAudit] Error checking audit mode:', error);
    return false;
  }
}

/**
 * Record an audit entry - only if audit mode is enabled
 */
export async function recordAuditEntry(
  supabase: any,
  entry: AuditEntry
): Promise<{ success: boolean; id?: string; error?: string }> {
  try {
    // Check if audit mode is enabled
    const enabled = await isAuditModeEnabled(supabase);
    if (!enabled) {
      return { success: true }; // Silently skip if not enabled
    }

    const { data, error } = await supabase
      .from('content_generation_audits')
      .insert({
        influencer_id: entry.influencer_id,
        influencer_handle: entry.influencer_handle,
        influencer_name: entry.influencer_name,
        generation_type: entry.generation_type,
        content_id: entry.content_id,
        step: entry.step,
        source_images: entry.source_images || {},
        selected_base_image: entry.selected_base_image,
        prompt_parts: entry.prompt_parts || {},
        final_prompt: entry.final_prompt,
        provider: entry.provider,
        model: entry.model,
        seed: entry.seed,
        params: entry.params || {},
        output_image_url: entry.output_image_url,
        output_text: entry.output_text,
        error: entry.error,
        meta: entry.meta || {},
      })
      .select('id')
      .single();

    if (error) {
      console.error('[ContentAudit] Failed to record audit entry:', error);
      return { success: false, error: error.message };
    }

    console.log(`[ContentAudit] ✓ Recorded audit entry: ${entry.step} for ${entry.influencer_name || entry.influencer_id}`);
    return { success: true, id: data?.id };
  } catch (error: any) {
    console.error('[ContentAudit] Error recording audit entry:', error);
    return { success: false, error: error.message };
  }
}

/**
 * Calculate text similarity using n-gram heuristic (no external API needed)
 */
export function calculateTextSimilarity(text1: string, text2: string): number {
  if (!text1 || !text2) return 0;
  
  const normalize = (t: string) => t.toLowerCase().replace(/[^\w\s]/g, '').trim();
  const t1 = normalize(text1);
  const t2 = normalize(text2);
  
  if (t1 === t2) return 1.0;
  if (!t1 || !t2) return 0;
  
  // 3-gram comparison
  const getNgrams = (text: string, n: number): Set<string> => {
    const ngrams = new Set<string>();
    for (let i = 0; i <= text.length - n; i++) {
      ngrams.add(text.substring(i, i + n));
    }
    return ngrams;
  };
  
  const ngrams1 = getNgrams(t1, 3);
  const ngrams2 = getNgrams(t2, 3);
  
  if (ngrams1.size === 0 || ngrams2.size === 0) return 0;
  
  let intersection = 0;
  ngrams1.forEach(ng => {
    if (ngrams2.has(ng)) intersection++;
  });
  
  const union = ngrams1.size + ngrams2.size - intersection;
  return union > 0 ? intersection / union : 0;
}

/**
 * Extract a short snippet from persona for audit logging
 */
export function extractPersonaSnippet(persona: any, maxLength: number = 500): string {
  if (!persona) return '';
  
  const parts: string[] = [];
  
  if (persona.bio) {
    parts.push(`Bio: ${persona.bio.substring(0, 200)}`);
  }
  if (persona.voice_style) {
    parts.push(`Voice: ${persona.voice_style.substring(0, 100)}`);
  }
  if (persona.personality) {
    parts.push(`Personality: ${persona.personality.substring(0, 100)}`);
  }
  
  const combined = parts.join(' | ');
  return combined.length > maxLength ? combined.substring(0, maxLength) + '...' : combined;
}

/**
 * Build audit context for image source tracking
 */
export function buildImageSourceContext(
  influencer: any,
  selectedAnchorUrl: string | null,
  anchorType: string | null
): AuditEntry['source_images'] {
  return {
    profile_image_url: influencer?.profile_photo_url || undefined,
    anchor_url: influencer?.identity_reference_url || undefined,
    identity_images: influencer?.identity_images?.map((img: any) => 
      typeof img === 'string' ? img : img?.url
    ).filter(Boolean) || [],
    campaign_assets: [],
  };
}

/**
 * Build variation directives audit string
 */
export function buildVariationDirectivesAudit(constraints: any): string {
  if (!constraints) return 'No constraints applied';
  
  const parts: string[] = [];
  
  if (constraints.blockedFramings?.length > 0) {
    parts.push(`Blocked framings: ${constraints.blockedFramings.join(', ')}`);
  }
  if (constraints.blockedDirections?.length > 0) {
    parts.push(`Blocked directions: ${constraints.blockedDirections.join(', ')}`);
  }
  if (constraints.blockedEmotions?.length > 0) {
    parts.push(`Blocked emotions: ${constraints.blockedEmotions.join(', ')}`);
  }
  if (constraints.blockedStructures?.length > 0) {
    parts.push(`Blocked structures: ${constraints.blockedStructures.join(', ')}`);
  }
  
  return parts.length > 0 ? parts.join('; ') : 'No constraints applied';
}
