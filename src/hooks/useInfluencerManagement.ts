import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export function useArchiveInfluencer() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ influencerId, restore = false }: { influencerId: string; restore?: boolean }) => {
      console.log(`[useArchiveInfluencer] ${restore ? 'Restoring' : 'Archiving'} influencer: ${influencerId}`);
      
      const { data, error } = await supabase.functions.invoke("archive-influencer", {
        body: { influencerId, restore },
      });

      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["influencers"] });
      queryClient.invalidateQueries({ queryKey: ["influencer"] });
      
      if (data.action === "restored") {
        toast.success(`Influencer "${data.influencer}" restored successfully`);
      } else {
        toast.success(`Influencer "${data.influencer}" archived. ${data.cancelledJobs || 0} jobs cancelled.`);
      }
    },
    onError: (error: Error) => {
      console.error("[useArchiveInfluencer] Error:", error);
      toast.error(error.message || "Failed to archive influencer");
    },
  });
}

export function useDeleteInfluencer() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ 
      influencerId, 
      confirmationHandle, 
      reason 
    }: { 
      influencerId: string; 
      confirmationHandle: string;
      reason?: string;
    }) => {
      console.log(`[useDeleteInfluencer] Permanently deleting influencer: ${influencerId}`);
      
      const { data, error } = await supabase.functions.invoke("delete-influencer", {
        body: { influencerId, confirmationHandle, reason },
      });

      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["influencers"] });
      queryClient.invalidateQueries({ queryKey: ["influencer"] });
      toast.success(`Influencer "${data.influencer}" permanently deleted`);
    },
    onError: (error: Error) => {
      console.error("[useDeleteInfluencer] Error:", error);
      toast.error(error.message || "Failed to delete influencer");
    },
  });
}
