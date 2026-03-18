import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export interface InfluencerLifeMode {
  id: string;
  influencer_id: string;
  mode: string;
  brand_client_id: string | null;
  active_brand_guide_id: string | null;
  autonomy_level: number;
  allowed_channels: string[] | null;
  quiet_hours_json: any;
  created_at: string;
  updated_at: string;
}

export interface DailyTask {
  id: string;
  influencer_id: string;
  task_date: string;
  task_type: string;
  title: string;
  description: string | null;
  channel: string | null;
  status: string;
  mode: string;
  brand_client_id: string | null;
  metadata_json: any;
  created_at: string;
}

export const useInfluencerLifeMode = (influencerId: string | undefined) => {
  return useQuery({
    queryKey: ["influencer-life-mode", influencerId],
    queryFn: async () => {
      if (!influencerId) return null;
      const { data, error } = await supabase
        .from("influencer_life_modes")
        .select("*")
        .eq("influencer_id", influencerId)
        .maybeSingle();
      if (error) throw error;
      return data as InfluencerLifeMode | null;
    },
    enabled: !!influencerId,
  });
};

/**
 * Maps UI autonomy (0-100) to DB scale (0-3).
 * 0-25 → 0, 26-50 → 1, 51-75 → 2, 76-100 → 3
 */
function autonomyToDb(uiValue: number): number {
  if (uiValue <= 25) return 0;
  if (uiValue <= 50) return 1;
  if (uiValue <= 75) return 2;
  return 3;
}

/**
 * Maps DB autonomy (0-3) to UI scale (0-100).
 * 0 → 10, 1 → 35, 2 → 65, 3 → 90
 */
export function autonomyFromDb(dbValue: number): number {
  const map: Record<number, number> = { 0: 10, 1: 35, 2: 65, 3: 90 };
  return map[dbValue] ?? 50;
}

export const useUpsertLifeMode = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: {
      influencer_id: string;
      mode: "free" | "assigned";
      brand_client_id: string | null;
      active_brand_guide_id: string | null;
      autonomy_level: number; // UI scale 0-100
    }) => {
      const dbAutonomy = autonomyToDb(input.autonomy_level);

      // Check if record exists
      const { data: existing } = await supabase
        .from("influencer_life_modes")
        .select("id")
        .eq("influencer_id", input.influencer_id)
        .maybeSingle();

      if (existing) {
        const { error } = await supabase
          .from("influencer_life_modes")
          .update({
            mode: input.mode,
            brand_client_id: input.mode === "assigned" ? input.brand_client_id : null,
            active_brand_guide_id: input.mode === "assigned" ? input.active_brand_guide_id : null,
            autonomy_level: dbAutonomy,
          })
          .eq("id", existing.id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("influencer_life_modes")
          .insert({
            influencer_id: input.influencer_id,
            mode: input.mode,
            brand_client_id: input.mode === "assigned" ? input.brand_client_id : null,
            active_brand_guide_id: input.mode === "assigned" ? input.active_brand_guide_id : null,
            autonomy_level: dbAutonomy,
          });
        if (error) throw error;
      }
    },
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: ["influencer-life-mode", vars.influencer_id] });
      toast.success("Configuração salva!");
    },
    onError: (e: Error) => toast.error(`Erro: ${e.message}`),
  });
};

export const useDailyTasks = (influencerId: string | undefined, date?: string) => {
  const taskDate = date || new Date().toISOString().split("T")[0];
  return useQuery({
    queryKey: ["daily-tasks", influencerId, taskDate],
    queryFn: async () => {
      if (!influencerId) return [];
      const { data, error } = await supabase
        .from("influencer_daily_tasks")
        .select("*")
        .eq("influencer_id", influencerId)
        .eq("task_date", taskDate)
        .order("created_at", { ascending: true });
      if (error) throw error;
      return (data || []) as DailyTask[];
    },
    enabled: !!influencerId,
  });
};
