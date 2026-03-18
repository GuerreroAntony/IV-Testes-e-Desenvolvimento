import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

// ─── Agent Config ────────────────────────────────────────────────
export interface InfluencerAgent {
  id: string;
  influencer_id: string;
  status: string;
  autonomy_level: number;
  mode: string;
  brand_client_id: string | null;
  active_brand_guide_id: string | null;
  personality_snapshot: any;
  last_active_at: string | null;
  created_at: string;
  updated_at: string;
}

export function useInfluencerAgent(influencerId: string | undefined) {
  return useQuery({
    queryKey: ["influencer-agent", influencerId],
    queryFn: async () => {
      if (!influencerId) return null;
      const { data, error } = await (supabase as any)
        .from("influencer_agents")
        .select("*")
        .eq("influencer_id", influencerId)
        .maybeSingle();
      if (error) throw error;
      return data as InfluencerAgent | null;
    },
    enabled: !!influencerId,
  });
}

export function useUpsertAgent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      influencer_id: string;
      status: string;
      autonomy_level: number;
      mode: string;
      brand_client_id: string | null;
      active_brand_guide_id: string | null;
    }) => {
      const { data: existing } = await (supabase as any)
        .from("influencer_agents")
        .select("id")
        .eq("influencer_id", input.influencer_id)
        .maybeSingle();

      if (existing) {
        const { error } = await (supabase as any)
          .from("influencer_agents")
          .update({
            status: input.status,
            autonomy_level: input.autonomy_level,
            mode: input.mode,
            brand_client_id: input.mode === "assigned" ? input.brand_client_id : null,
            active_brand_guide_id: input.mode === "assigned" ? input.active_brand_guide_id : null,
          })
          .eq("id", existing.id);
        if (error) throw error;
      } else {
        const { error } = await (supabase as any)
          .from("influencer_agents")
          .insert({
            influencer_id: input.influencer_id,
            status: input.status,
            autonomy_level: input.autonomy_level,
            mode: input.mode,
            brand_client_id: input.mode === "assigned" ? input.brand_client_id : null,
            active_brand_guide_id: input.mode === "assigned" ? input.active_brand_guide_id : null,
          });
        if (error) throw error;
      }
    },
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ["influencer-agent", vars.influencer_id] });
      toast.success("Agente salvo!");
    },
    onError: (e: Error) => toast.error(`Erro: ${e.message}`),
  });
}

// ─── Short-term Memory ──────────────────────────────────────────
export interface ShortMemory {
  id: string;
  influencer_id: string;
  memory_type: string;
  content: string;
  source: string | null;
  relevance_score: number;
  expires_at: string;
  created_at: string;
}

export function useShortMemory(influencerId: string | undefined) {
  return useQuery({
    queryKey: ["influencer-memory-short", influencerId],
    queryFn: async () => {
      if (!influencerId) return [];
      const { data, error } = await (supabase as any)
        .from("influencer_memory_short")
        .select("*")
        .eq("influencer_id", influencerId)
        .gte("expires_at", new Date().toISOString())
        .order("created_at", { ascending: false })
        .limit(20);
      if (error) throw error;
      return (data || []) as ShortMemory[];
    },
    enabled: !!influencerId,
  });
}

// ─── Long-term Memory ───────────────────────────────────────────
export interface LongMemory {
  id: string;
  influencer_id: string;
  category: string;
  summary: string;
  evidence_refs: any;
  importance: number;
  created_at: string;
  updated_at: string;
}

export function useLongMemory(influencerId: string | undefined) {
  return useQuery({
    queryKey: ["influencer-memory-long", influencerId],
    queryFn: async () => {
      if (!influencerId) return [];
      const { data, error } = await (supabase as any)
        .from("influencer_memory_long")
        .select("*")
        .eq("influencer_id", influencerId)
        .order("importance", { ascending: false })
        .limit(50);
      if (error) throw error;
      return (data || []) as LongMemory[];
    },
    enabled: !!influencerId,
  });
}

// ─── Decision Logs ──────────────────────────────────────────────
export interface DecisionLog {
  id: string;
  influencer_id: string;
  decision_type: string;
  trigger_source: string | null;
  context_summary: string | null;
  decision: string;
  justification: string | null;
  suggested_action: string | null;
  simulated: boolean;
  executed: boolean;
  metadata_json: any;
  created_at: string;
}

export function useDecisionLogs(influencerId: string | undefined) {
  return useQuery({
    queryKey: ["influencer-decision-logs", influencerId],
    queryFn: async () => {
      if (!influencerId) return [];
      const { data, error } = await (supabase as any)
        .from("influencer_decision_logs")
        .select("*")
        .eq("influencer_id", influencerId)
        .order("created_at", { ascending: false })
        .limit(30);
      if (error) throw error;
      return (data || []) as DecisionLog[];
    },
    enabled: !!influencerId,
  });
}

// ─── Channels ───────────────────────────────────────────────────
export interface ChannelMessage {
  id: string;
  influencer_id: string;
  channel: string;
  direction: string;
  sender_name: string | null;
  message_text: string;
  simulated: boolean;
  response_text: string | null;
  responded_at: string | null;
  decision_log_id: string | null;
  created_at: string;
}

export function useChannelMessages(influencerId: string | undefined, channel?: string) {
  return useQuery({
    queryKey: ["influencer-channels", influencerId, channel],
    queryFn: async () => {
      if (!influencerId) return [];
      let query = (supabase as any)
        .from("influencer_channels")
        .select("*")
        .eq("influencer_id", influencerId)
        .order("created_at", { ascending: false })
        .limit(50);
      if (channel) query = query.eq("channel", channel);
      const { data, error } = await query;
      if (error) throw error;
      return (data || []) as ChannelMessage[];
    },
    enabled: !!influencerId,
  });
}

export function useAddChannelMessage() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      influencer_id: string;
      channel: string;
      sender_name: string;
      message_text: string;
    }) => {
      const { data, error } = await (supabase as any)
        .from("influencer_channels")
        .insert({
          influencer_id: input.influencer_id,
          channel: input.channel,
          direction: "inbound",
          sender_name: input.sender_name,
          message_text: input.message_text,
          simulated: true,
        })
        .select("id")
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ["influencer-channels", vars.influencer_id] });
    },
  });
}

// ─── Simulate Decision ──────────────────────────────────────────
export function useSimulateDecision() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      influencer_id: string;
      decision_type?: string;
      trigger_source?: string;
      channel_message_id?: string;
    }) => {
      const { data, error } = await supabase.functions.invoke("simulate-influencer-decision", {
        body: input,
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      return data;
    },
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ["influencer-decision-logs", vars.influencer_id] });
      qc.invalidateQueries({ queryKey: ["influencer-memory-short", vars.influencer_id] });
      qc.invalidateQueries({ queryKey: ["influencer-channels", vars.influencer_id] });
      toast.success("Decisão simulada!");
    },
    onError: (e: Error) => toast.error(`Erro: ${e.message}`),
  });
}

// ─── Admin Feature Flags ────────────────────────────────────────
export interface AdminFeatureFlag {
  id: string;
  flag_key: string;
  enabled: boolean;
  description: string | null;
}

export function useAdminFeatureFlags() {
  return useQuery({
    queryKey: ["admin-feature-flags"],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("admin_feature_flags")
        .select("*")
        .order("flag_key");
      if (error) throw error;
      return (data || []) as AdminFeatureFlag[];
    },
  });
}

export function useToggleAdminFlag() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, enabled }: { id: string; enabled: boolean }) => {
      const { error } = await (supabase as any)
        .from("admin_feature_flags")
        .update({ enabled })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-feature-flags"] });
      toast.success("Flag atualizada!");
    },
    onError: (e: Error) => toast.error(`Erro: ${e.message}`),
  });
}
