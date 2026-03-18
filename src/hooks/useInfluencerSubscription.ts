import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export interface InfluencerSubscription {
  id: string;
  influencer_id: string;
  brand_client_id: string | null;
  plan_id: string;
  agreed_monthly_price: number | null;
  cycle_start: string;
  cycle_end: string;
  weekly_posts_limit: number;
  weekly_stories_limit: number;
  weekly_videos_limit: number;
  status: 'active' | 'grace' | 'suspended' | 'cancelled';
  is_manual_payment: boolean;
  last_payment_at: string | null;
  created_at: string;
  updated_at: string;
  brand_plans?: {
    id: string;
    code: string;
    name: string;
    monthly_price_brl: number;
    included_static_posts: number;
    included_videos: number;
    monthly_stories: number;
    weekly_posts: number;
    weekly_stories: number;
    weekly_videos: number;
  };
}

export interface InfluencerCreditBalance {
  static_post: number;
  story: number;
  video: number;
}

export interface WeeklySlots {
  posts_used: number;
  posts_limit: number;
  stories_used: number;
  stories_limit: number;
  videos_used: number;
  videos_limit: number;
  week_key: string;
}

export function useInfluencerSubscription(influencerId?: string) {
  return useQuery({
    queryKey: ["influencer-subscription", influencerId],
    queryFn: async () => {
      if (!influencerId) return null;

      const { data, error } = await supabase
        .from("influencer_subscriptions")
        .select(`
          *,
          brand_plans (
            id, code, name, monthly_price_brl,
            included_static_posts, included_videos, monthly_stories,
            weekly_posts, weekly_stories, weekly_videos
          )
        `)
        .eq("influencer_id", influencerId)
        .maybeSingle();

      if (error) throw error;
      return data as InfluencerSubscription | null;
    },
    enabled: !!influencerId,
  });
}

export function useInfluencerCreditBalances(influencerId?: string) {
  return useQuery({
    queryKey: ["influencer-credit-balances", influencerId],
    queryFn: async () => {
      if (!influencerId) return null;

      // Get current cycle key
      const cycleKey = new Date().toISOString().substring(0, 7);

      // Get balances for each credit type
      const creditTypes = ['static_post', 'story', 'video'] as const;
      const balances: InfluencerCreditBalance = {
        static_post: 0,
        story: 0,
        video: 0,
      };

      for (const creditType of creditTypes) {
        const { data } = await supabase
          .rpc('get_influencer_credit_balance', {
            _influencer_id: influencerId,
            _credit_type: creditType,
            _cycle_key: cycleKey,
          });
        balances[creditType] = data || 0;
      }

      return balances;
    },
    enabled: !!influencerId,
  });
}

export function useInfluencerWeeklySlots(influencerId?: string) {
  return useQuery({
    queryKey: ["influencer-weekly-slots", influencerId],
    queryFn: async () => {
      if (!influencerId) return null;

      // Get current ISO week key
      const now = new Date();
      const weekKey = getISOWeekKey(now);

      const { data, error } = await supabase
        .from("influencer_weekly_slots")
        .select("*")
        .eq("influencer_id", influencerId)
        .eq("week_key", weekKey)
        .maybeSingle();

      if (error && error.code !== 'PGRST116') throw error;

      // Return default if no record exists
      if (!data) {
        return {
          posts_used: 0,
          posts_limit: 3,
          stories_used: 0,
          stories_limit: 5,
          videos_used: 0,
          videos_limit: 2,
          week_key: weekKey,
        } as WeeklySlots;
      }

      return data as WeeklySlots;
    },
    enabled: !!influencerId,
  });
}

export function useActivateInfluencerSubscription() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (params: {
      influencer_id: string;
      plan_id: string;
      brand_client_id?: string;
      agreed_monthly_price?: number;
      is_manual_payment?: boolean;
    }) => {
      const { data, error } = await supabase.functions.invoke(
        'activate-influencer-subscription',
        { body: params }
      );

      if (error) throw error;
      if (!data.success) throw new Error(data.message || data.error);
      return data;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["influencer-subscription", variables.influencer_id] });
      queryClient.invalidateQueries({ queryKey: ["influencer-credit-balances", variables.influencer_id] });
      queryClient.invalidateQueries({ queryKey: ["influencers"] });
      toast.success("Plano ativado com sucesso!");
    },
    onError: (error) => {
      toast.error(`Erro ao ativar plano: ${error.message}`);
    },
  });
}

export function useCheckContentEligibility() {
  return useMutation({
    mutationFn: async (params: {
      influencer_id: string;
      content_type: 'FeedPost' | 'Story' | 'VideoShort';
    }) => {
      const { data, error } = await supabase.functions.invoke(
        'check-content-generation-eligibility',
        { body: params }
      );

      if (error) throw error;
      return data;
    },
  });
}

export function useConsumeContentCredit() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (params: {
      influencer_id: string;
      content_type: 'FeedPost' | 'Story' | 'VideoShort';
      content_item_id?: string;
    }) => {
      const { data, error } = await supabase.functions.invoke(
        'consume-content-credit',
        { body: params }
      );

      if (error) throw error;
      if (!data.success) throw new Error(data.message || data.error);
      return data;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["influencer-credit-balances", variables.influencer_id] });
      queryClient.invalidateQueries({ queryKey: ["influencer-weekly-slots", variables.influencer_id] });
    },
  });
}

// Helper function to get ISO week key
function getISOWeekKey(date: Date): string {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((d.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
  return `${d.getUTCFullYear()}-${weekNo.toString().padStart(2, '0')}`;
}
