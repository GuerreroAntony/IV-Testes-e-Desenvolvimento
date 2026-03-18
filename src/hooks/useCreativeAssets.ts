import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export interface CreativeAsset {
  id: string;
  brand_client_id: string | null;
  owner_user_id: string | null;
  scope: string;
  influencer_id: string | null;
  asset_type: string;
  channel_format: string;
  source: string;
  title: string | null;
  tags: string[] | null;
  semantic_summary: string | null;
  file_url: string | null;
  thumb_url: string | null;
  metadata_json: any;
  created_at: string;
}

export const useCreativeAssets = (brandClientId: string | undefined, search?: string) => {
  return useQuery({
    queryKey: ["creative-assets", brandClientId, search],
    queryFn: async () => {
      if (!brandClientId) return [];
      let query = supabase
        .from("creative_assets")
        .select("*")
        .eq("brand_client_id", brandClientId)
        .eq("scope", "brand")
        .order("created_at", { ascending: false });

      if (search?.trim()) {
        query = query.or(`title.ilike.%${search}%,semantic_summary.ilike.%${search}%`);
      }

      const { data, error } = await query.limit(200);
      if (error) throw error;
      return (data || []) as CreativeAsset[];
    },
    enabled: !!brandClientId,
  });
};

export const useUploadCreativeAsset = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: {
      brand_client_id: string;
      file: File;
      title: string;
      tags: string[];
      description: string;
      channel_format: string;
    }) => {
      // 1. Upload file to storage
      const ext = input.file.name.split(".").pop()?.toLowerCase() || "bin";
      const path = `${input.brand_client_id}/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from("brand-assets")
        .upload(path, input.file, { contentType: input.file.type });

      if (uploadError) throw uploadError;

      // 2. Get public URL
      const { data: urlData } = supabase.storage
        .from("brand-assets")
        .getPublicUrl(path);

      const fileUrl = urlData.publicUrl;

      // 3. Determine asset type
      const isVideo = input.file.type.startsWith("video/");
      const isAudio = input.file.type.startsWith("audio/");
      const assetType = isVideo ? "video" : isAudio ? "audio" : "image";

      // 4. Insert record
      const { data, error } = await supabase
        .from("creative_assets")
        .insert({
          brand_client_id: input.brand_client_id,
          scope: "brand",
          asset_type: assetType,
          channel_format: input.channel_format,
          source: "upload",
          title: input.title,
          tags: input.tags.length > 0 ? input.tags : null,
          semantic_summary: input.description || null,
          file_url: fileUrl,
        })
        .select()
        .single();

      if (error) throw error;
      return data as CreativeAsset;
    },
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: ["creative-assets", vars.brand_client_id] });
      toast.success("Arquivo enviado com sucesso!");
    },
    onError: (e: Error) => toast.error(`Erro no upload: ${e.message}`),
  });
};

export const useDeleteCreativeAsset = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: { id: string; brand_client_id: string; file_url: string | null }) => {
      // Delete from storage if URL exists
      if (input.file_url) {
        const path = input.file_url.split("/brand-assets/")[1];
        if (path) {
          await supabase.storage.from("brand-assets").remove([path]);
        }
      }

      const { error } = await supabase
        .from("creative_assets")
        .delete()
        .eq("id", input.id);

      if (error) throw error;
    },
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: ["creative-assets", vars.brand_client_id] });
      toast.success("Arquivo removido!");
    },
    onError: (e: Error) => toast.error(`Erro: ${e.message}`),
  });
};
