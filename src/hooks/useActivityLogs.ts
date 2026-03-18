import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { ActivityLog, EventType } from "@/types/database";

export function useActivityLogs(influencerId?: string) {
  return useQuery({
    queryKey: ["activity-logs", influencerId],
    queryFn: async () => {
      let query = supabase
        .from("activity_logs")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(50);

      if (influencerId) {
        query = query.eq("influencer_id", influencerId);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data as ActivityLog[];
    },
  });
}

export function useCreateActivityLog() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: { 
      influencer_id?: string; 
      event_type: EventType; 
      message: string;
      payload?: any;
    }) => {
      const { error } = await supabase
        .from("activity_logs")
        .insert(data);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["activity-logs"] });
    },
  });
}
