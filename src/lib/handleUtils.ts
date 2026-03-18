/**
 * Normalize handle by removing leading @ symbols and trimming whitespace
 */
export function normalizeHandle(raw: string | null | undefined): string {
  if (!raw) return "";
  return raw.trim().replace(/^@+/, "");
}

/**
 * Format handle for display with @ prefix
 */
export function displayHandle(handle: string | null | undefined): string {
  const normalized = normalizeHandle(handle);
  return normalized ? `@${normalized}` : "";
}
