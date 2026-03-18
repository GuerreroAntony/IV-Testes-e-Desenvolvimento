/**
 * Utility functions for timezone-aware date handling
 * All dates use America/Sao_Paulo timezone for consistency
 */

const SAO_PAULO_TZ = 'America/Sao_Paulo';

/**
 * Get today's date key in YYYY-MM-DD format for the America/Sao_Paulo timezone
 */
export function getTodayKey(): string {
  const now = new Date();
  
  // Format the date in Sao Paulo timezone
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: SAO_PAULO_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  
  return formatter.format(now);
}

/**
 * Get the current date/time in Sao Paulo timezone as ISO string
 */
export function getSaoPauloNow(): string {
  const now = new Date();
  
  // Get the offset for Sao Paulo
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: SAO_PAULO_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
  
  const parts = formatter.formatToParts(now);
  const get = (type: string) => parts.find(p => p.type === type)?.value || '00';
  
  return `${get('year')}-${get('month')}-${get('day')}T${get('hour')}:${get('minute')}:${get('second')}`;
}

/**
 * Resolve the language for an influencer
 * Priority: influencer.language > settings.default_influencer_language > "pt-BR"
 */
export function resolveInfluencerLanguage(
  influencerLanguage: string | null | undefined,
  defaultLanguage: string | null | undefined
): string {
  if (influencerLanguage && influencerLanguage.trim()) {
    return influencerLanguage;
  }
  if (defaultLanguage && defaultLanguage.trim()) {
    return defaultLanguage;
  }
  return 'pt-BR';
}

export const SUPPORTED_LANGUAGES = [
  { value: 'pt-BR', label: 'Português (BR)' },
  { value: 'en-US', label: 'English (US)' },
] as const;

export const DEFAULT_TIMEZONE = SAO_PAULO_TZ;
