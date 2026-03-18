import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { SafetyRules } from "@/types/database";
import { toast } from "sonner";

export function useSafetyRules(influencerId: string) {
  return useQuery({
    queryKey: ["safety-rules", influencerId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("safety_rules")
        .select("*")
        .eq("influencer_id", influencerId)
        .maybeSingle();

      if (error) throw error;
      return data as SafetyRules | null;
    },
    enabled: !!influencerId,
  });
}

export function useUpdateSafetyRules() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ influencerId, data }: { influencerId: string; data: Partial<SafetyRules> }) => {
      const { error } = await supabase
        .from("safety_rules")
        .update(data)
        .eq("influencer_id", influencerId);

      if (error) throw error;
    },
    onSuccess: (_, { influencerId }) => {
      queryClient.invalidateQueries({ queryKey: ["safety-rules", influencerId] });
      toast.success("Safety rules updated");
    },
    onError: (error) => {
      toast.error("Failed to update safety rules");
      console.error(error);
    },
  });
}
