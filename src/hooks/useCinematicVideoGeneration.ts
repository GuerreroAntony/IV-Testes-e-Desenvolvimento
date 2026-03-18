import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface GenerateCinematicParams {
  campaign_id: string;
  prompt: string;
  reference_image_url?: string;
  duration_seconds_target?: 4 | 6 | 8;
  aspect_ratio?: "9:16" | "16:9" | "1:1";
  n_variations?: 1 | 2 | 3;
  influencer_id?: string;
  source_asset_id?: string;
}

interface GenerateCinematicResult {
  success: boolean;
  job_ids?: string[];
  message?: string;
  error?: string;
}

export function useGenerateCinematicVideo() {
  const queryClient = useQueryClient();

  return useMutation<GenerateCinematicResult, Error, GenerateCinematicParams>({
    mutationFn: async (params) => {
      const { data, error } = await supabase.functions.invoke("veo-generate-cinematic-video", {
        body: params,
      });
      if (error) throw new Error(error.message);
      if (!data?.success) throw new Error(data?.error || "Falha na geração");
      return data;
    },
    onSuccess: (data) => {
      if (data.success) {
        toast.success(data.message || "Vídeo cinematográfico em geração!");
      }
      queryClient.invalidateQueries({ queryKey: ["cinematic-jobs"] });
    },
    onError: (error) => {
      toast.error(`Erro ao gerar vídeo: ${error.message}`);
    },
  });
}

export function useCinematicJobs(campaignId: string | undefined) {
  return useQuery({
    queryKey: ["cinematic-jobs", campaignId],
    queryFn: async () => {
      if (!campaignId) return [];
      const { data, error } = await supabase
        .from("heygen_jobs")
        .select("*")
        .eq("video_engine", "veo3")
        .eq("campaign_id", campaignId)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data || [];
    },
    enabled: !!campaignId,
    refetchInterval: (query) => {
      const jobs = query.state.data as any[];
      const hasActive = jobs?.some(j => j.status === 'queued' || j.status === 'processing');
      return hasActive ? 10_000 : false;
    },
  });
}
