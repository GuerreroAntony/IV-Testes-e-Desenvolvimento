import { supabase } from "@/integrations/supabase/client";
import { getTodayKey } from "@/lib/dateUtils";

const JIMMY_PEIXOTO_ID = "bc46dbc2-6db3-43f4-a223-2ed36f34ebb7";

interface DailyLimitResult {
  allowed: boolean;
  reason?: string;
}

/**
 * Check if a B2B client can generate a talking head video today.
 * Rules:
 * - Max 1 video per day per influencer (content_source = 'talking_head')
 * - Must have video credits available
 * - Exception: Jimmy Peixoto has unlimited credits and no daily cap
 */
export async function checkB2BVideoDailyLimit(
  influencerId: string
): Promise<DailyLimitResult> {
  // Exception: Jimmy Peixoto — unlimited
  if (influencerId === JIMMY_PEIXOTO_ID) {
    return { allowed: true };
  }

  // 1. Check video credit balance
  const cycleKey = new Date().toISOString().substring(0, 7);
  const { data: credits } = await supabase
    .from("influencer_credits_ledger")
    .select("delta")
    .eq("influencer_id", influencerId)
    .eq("credit_type", "video")
    .eq("cycle_key", cycleKey);

  const videoBalance = credits?.reduce((sum: number, c: any) => sum + c.delta, 0) || 0;
  if (videoBalance <= 0) {
    return {
      allowed: false,
      reason: "Sem créditos de vídeo disponíveis para este influenciador.",
    };
  }

  // 2. Check daily limit (max 1 talking head video per day)
  const todayKey = getTodayKey();
  const { count, error } = await supabase
    .from("content_items")
    .select("id", { count: "exact", head: true })
    .eq("influencer_id", influencerId)
    .eq("content_source", "talking_head")
    .gte("created_at", `${todayKey}T00:00:00`)
    .lt("created_at", `${todayKey}T23:59:59.999`);

  if (!error && (count ?? 0) >= 1) {
    return {
      allowed: false,
      reason: "Limite diário de 1 vídeo atingido. Tente novamente amanhã.",
    };
  }

  return { allowed: true };
}
