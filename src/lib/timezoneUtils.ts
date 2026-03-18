// Language to Timezone mapping
const LANGUAGE_TIMEZONE_MAP: Record<string, string> = {
  'pt-BR': 'America/Sao_Paulo',
  'en-US': 'America/New_York',
  'en-GB': 'Europe/London',
  'es-ES': 'Europe/Madrid',
  'es-MX': 'America/Mexico_City',
  'fr-FR': 'Europe/Paris',
  'it-IT': 'Europe/Rome',
};

const DEFAULT_TIMEZONE = 'America/Sao_Paulo';

// Posting windows by content type (local time)
export const POSTING_WINDOWS = {
  FeedPost: { start: '08:30', end: '21:30' },
  Story: { start: '07:00', end: '22:30' },
  ReelVideo: { start: '11:00', end: '20:00' },
  ReplySuggestion: { start: '08:00', end: '22:00' },
} as const;

/**
 * Resolve timezone from language code
 */
export function resolveTimezoneFromLanguage(language: string | null | undefined): string {
  if (!language) return DEFAULT_TIMEZONE;
  return LANGUAGE_TIMEZONE_MAP[language] || DEFAULT_TIMEZONE;
}

/**
 * Get posting window based on content type
 */
export function resolvePostingWindow(contentType: string): { start: string; end: string } {
  const type = contentType as keyof typeof POSTING_WINDOWS;
  return POSTING_WINDOWS[type] || POSTING_WINDOWS.FeedPost;
}

/**
 * Get current date in a specific timezone (YYYY-MM-DD format)
 */
export function getTodayKeyForTimezone(timezone: string): string {
  const now = new Date();
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  });
  return formatter.format(now);
}

/**
 * Get current time in a specific timezone (HH:mm format)
 */
export function getCurrentTimeForTimezone(timezone: string): string {
  const now = new Date();
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  });
  return formatter.format(now);
}

/**
 * Generate a random time within a posting window
 */
export function getRandomTimeInWindow(start: string, end: string): string {
  const [startHour, startMin] = start.split(':').map(Number);
  const [endHour, endMin] = end.split(':').map(Number);
  
  const startMinutes = startHour * 60 + startMin;
  const endMinutes = endHour * 60 + endMin;
  
  const randomMinutes = Math.floor(Math.random() * (endMinutes - startMinutes)) + startMinutes;
  
  const hours = Math.floor(randomMinutes / 60);
  const minutes = randomMinutes % 60;
  
  return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
}

/**
 * Check if a time is within posting window
 */
export function isTimeInWindow(time: string, start: string, end: string): boolean {
  const [timeHour, timeMin] = time.split(':').map(Number);
  const [startHour, startMin] = start.split(':').map(Number);
  const [endHour, endMin] = end.split(':').map(Number);
  
  const timeMinutes = timeHour * 60 + timeMin;
  const startMinutes = startHour * 60 + startMin;
  const endMinutes = endHour * 60 + endMin;
  
  return timeMinutes >= startMinutes && timeMinutes <= endMinutes;
}

/**
 * Format timezone for display
 */
export function formatTimezoneDisplay(timezone: string): string {
  const now = new Date();
  try {
    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      timeZoneName: 'short'
    });
    const parts = formatter.formatToParts(now);
    const tzPart = parts.find(p => p.type === 'timeZoneName');
    return tzPart?.value || timezone;
  } catch {
    return timezone;
  }
}

/**
 * Get all supported timezones
 */
export function getSupportedTimezones(): { value: string; label: string }[] {
  return Object.entries(LANGUAGE_TIMEZONE_MAP).map(([lang, tz]) => ({
    value: tz,
    label: `${tz} (${lang})`
  }));
}
