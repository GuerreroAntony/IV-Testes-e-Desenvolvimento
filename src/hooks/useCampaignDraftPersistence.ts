import { useEffect, useRef, useCallback, useState } from "react";

const STORAGE_PREFIX = "campaign-draft";
const DEBOUNCE_MS = 800;

export interface InternalCampaignDraft {
  step: number;
  campaignName: string;
  campaignPrompt: string;
  callToAction: string;
  forbiddenWords: string;
  avoidCompetitors: boolean;
  format: string;
  quantity: number;
  selectedInfluencerIds: string[];
  influencerCommands: Array<{
    influencer_id: string;
    action?: string;
    expression?: string;
  }>;
  brandAssets: string[];
  savedAt: number;
}

function buildStorageKey(brandClientId: string): string {
  return `${STORAGE_PREFIX}:internal:${brandClientId}`;
}

export function useCampaignDraftPersistence(brandClientId: string | undefined) {
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [lastSavedAt, setLastSavedAt] = useState<number | null>(null);

  const storageKey = brandClientId ? buildStorageKey(brandClientId) : null;

  /** Read existing draft from localStorage (returns null if none). */
  const loadDraft = useCallback((): InternalCampaignDraft | null => {
    if (!storageKey) return null;
    try {
      const raw = localStorage.getItem(storageKey);
      if (!raw) return null;
      const draft: InternalCampaignDraft = JSON.parse(raw);
      // Discard drafts older than 7 days
      if (Date.now() - draft.savedAt > 7 * 24 * 60 * 60 * 1000) {
        localStorage.removeItem(storageKey);
        return null;
      }
      return draft;
    } catch {
      return null;
    }
  }, [storageKey]);

  /** Save draft (debounced). */
  const saveDraft = useCallback(
    (draft: Omit<InternalCampaignDraft, "savedAt">) => {
      if (!storageKey) return;
      if (timerRef.current) clearTimeout(timerRef.current);

      timerRef.current = setTimeout(() => {
        try {
          const payload: InternalCampaignDraft = { ...draft, savedAt: Date.now() };
          localStorage.setItem(storageKey, JSON.stringify(payload));
          setLastSavedAt(payload.savedAt);
        } catch {
          // storage full – silently ignore
        }
      }, DEBOUNCE_MS);
    },
    [storageKey],
  );

  /** Clear the draft (e.g. after campaign is submitted). */
  const clearDraft = useCallback(() => {
    if (!storageKey) return;
    localStorage.removeItem(storageKey);
    setLastSavedAt(null);
    if (timerRef.current) clearTimeout(timerRef.current);
  }, [storageKey]);

  // Cleanup timer on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  return { loadDraft, saveDraft, clearDraft, lastSavedAt };
}
