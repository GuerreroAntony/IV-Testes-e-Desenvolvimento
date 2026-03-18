import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export interface BrandGuide {
  id: string;
  brand_client_id: string;
  version: number;
  status: string;
  source_type: string;
  raw_text: string | null;
  extracted_rules_json: any;
  tone_profile_json: any;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export const useBrandGuides = (brandClientId: string | undefined) => {
  return useQuery({
    queryKey: ["brand-guides", brandClientId],
    queryFn: async () => {
      if (!brandClientId) return [];
      const { data, error } = await supabase
        .from("brand_guides")
        .select("*")
        .eq("brand_client_id", brandClientId)
        .order("version", { ascending: false });

      if (error) throw error;
      return (data || []) as BrandGuide[];
    },
    enabled: !!brandClientId,
  });
};

export const useCreateBrandGuide = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: {
      brand_client_id: string;
      source_type: "text" | "pdf" | "url" | "mixed";
      raw_text: string;
      file?: File;
    }) => {
      let finalText = input.raw_text;

      // If PDF, upload to storage and prepend the URL reference
      if (input.file) {
        const ext = input.file.name.split(".").pop()?.toLowerCase() || "pdf";
        const path = `${input.brand_client_id}/${Date.now()}.${ext}`;

        const { error: uploadError } = await supabase.storage
          .from("brand-guides")
          .upload(path, input.file, { contentType: input.file.type });

        if (uploadError) throw uploadError;

        const { data: urlData } = supabase.storage
          .from("brand-guides")
          .getPublicUrl(path);

        finalText = `[PDF: ${urlData.publicUrl}]\n\n${input.raw_text}`;
      }

      // Get next version number
      const { data: existing } = await supabase
        .from("brand_guides")
        .select("version")
        .eq("brand_client_id", input.brand_client_id)
        .order("version", { ascending: false })
        .limit(1);

      const nextVersion = (existing?.[0]?.version || 0) + 1;

      const { data, error } = await supabase
        .from("brand_guides")
        .insert({
          brand_client_id: input.brand_client_id,
          version: nextVersion,
          status: "draft",
          source_type: input.source_type,
          raw_text: finalText,
        })
        .select()
        .single();

      if (error) throw error;
      return data as BrandGuide;
    },
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: ["brand-guides", vars.brand_client_id] });
      toast.success("Brand Guide salvo como rascunho!");
    },
    onError: (e: Error) => toast.error(`Erro: ${e.message}`),
  });
};

export const useActivateBrandGuide = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: { id: string; brand_client_id: string }) => {
      // Archive all current active guides for this client
      await supabase
        .from("brand_guides")
        .update({ status: "archived" })
        .eq("brand_client_id", input.brand_client_id)
        .eq("status", "active");

      // Activate this one
      const { error } = await supabase
        .from("brand_guides")
        .update({ status: "active" })
        .eq("id", input.id);

      if (error) throw error;
    },
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: ["brand-guides", vars.brand_client_id] });
      toast.success("Brand Guide ativado!");
    },
    onError: (e: Error) => toast.error(`Erro: ${e.message}`),
  });
};

export const useArchiveBrandGuide = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: { id: string; brand_client_id: string }) => {
      const { error } = await supabase
        .from("brand_guides")
        .update({ status: "archived" })
        .eq("id", input.id);

      if (error) throw error;
    },
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: ["brand-guides", vars.brand_client_id] });
      toast.success("Brand Guide arquivado.");
    },
    onError: (e: Error) => toast.error(`Erro: ${e.message}`),
  });
};
