// Admin Gate session helper (password-gated admin, not user auth)

const SESSION_KEY = "ai-influencer-os-session";

export function getAdminSessionToken(): string | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return typeof parsed?.sessionToken === "string" ? parsed.sessionToken : null;
  } catch {
    return null;
  }
}
