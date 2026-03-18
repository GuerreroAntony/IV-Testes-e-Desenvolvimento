import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export interface ContractTemplate {
  id: string;
  code: string;
  title: string;
  body_template_markdown: string;
  is_active: boolean;
  created_at: string;
}

export interface ClientContract {
  id: string;
  brand_client_id: string;
  template_id: string | null;
  status: "draft" | "sent" | "signed" | "declined";
  contract_payload_json: Record<string, any> | null;
  rendered_body_markdown: string | null;
  signed_at: string | null;
  signed_by_name: string | null;
  signed_by_email: string | null;
  signature_type: string | null;
  signature_hash: string | null;
  created_by_admin_user_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface ContractPayload {
  plan_id?: string;
  plan_name?: string;
  influencers_qty: number;
  has_digital_twin: boolean;
  posts_qty: number;
  stories_qty: number;
  videos_qty: number;
  extra_internal_campaigns: number;
  agency_module: boolean;
  image_bank: boolean;
  storage_limit_mb: number;
  extras: string;
}

// Fetch active contract templates
export const useContractTemplates = () => {
  return useQuery({
    queryKey: ["contract-templates"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("client_contract_templates")
        .select("*")
        .eq("is_active", true)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return (data || []) as ContractTemplate[];
    },
  });
};

// Fetch contracts for a specific brand client
export const useClientContracts = (brandClientId: string | undefined) => {
  return useQuery({
    queryKey: ["client-contracts", brandClientId],
    queryFn: async () => {
      if (!brandClientId) return [];

      const { data, error } = await supabase
        .from("client_contracts")
        .select("*")
        .eq("brand_client_id", brandClientId)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return (data || []) as ClientContract[];
    },
    enabled: !!brandClientId,
  });
};

// Render template with placeholders
export const renderContractTemplate = (
  template: string,
  payload: ContractPayload,
  clientName: string,
  planName: string,
  monthlyPrice: string,
  startDate: string,
): string => {
  const extrasText = [
    payload.agency_module ? "✅ Módulo Agência" : null,
    payload.image_bank ? "✅ Banco de Imagens" : null,
    payload.has_digital_twin ? "✅ Gêmeo Digital (futuro)" : null,
    payload.storage_limit_mb > 0 ? `✅ Armazenamento: ${payload.storage_limit_mb} MB` : null,
    payload.extra_internal_campaigns > 0 ? `✅ Campanhas Internas extras: +${payload.extra_internal_campaigns}` : null,
    payload.extras ? payload.extras : null,
  ]
    .filter(Boolean)
    .join("\n\n");

  return template
    .replace(/\{\{CLIENT_NAME\}\}/g, clientName)
    .replace(/\{\{CLIENT_CNPJ\}\}/g, "—")
    .replace(/\{\{PLAN_NAME\}\}/g, planName)
    .replace(/\{\{MONTHLY_PRICE\}\}/g, monthlyPrice)
    .replace(/\{\{INFLUENCERS_QTY\}\}/g, String(payload.influencers_qty))
    .replace(/\{\{POSTS_QTY\}\}/g, String(payload.posts_qty))
    .replace(/\{\{STORIES_QTY\}\}/g, String(payload.stories_qty))
    .replace(/\{\{VIDEOS_QTY\}\}/g, String(payload.videos_qty))
    .replace(/\{\{EXTRAS\}\}/g, extrasText || "Nenhum serviço adicional contratado.")
    .replace(/\{\{START_DATE\}\}/g, startDate)
    .replace(
      /\{\{SIGNATURE_INSTRUCTIONS\}\}/g,
      "Clique em **Assinar Contrato** no Portal do Cliente para confirmar sua concordância com os termos acima."
    );
};

// Create a new contract (draft)
export const useCreateContract = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: {
      brand_client_id: string;
      template_id: string;
      contract_payload_json: ContractPayload;
      rendered_body_markdown: string;
    }) => {
      const { data, error } = await supabase
        .from("client_contracts")
        .insert({
          brand_client_id: input.brand_client_id,
          template_id: input.template_id,
          status: "draft",
          contract_payload_json: input.contract_payload_json as any,
          rendered_body_markdown: input.rendered_body_markdown,
        })
        .select()
        .single();

      if (error) throw error;
      return data as ClientContract;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["client-contracts", variables.brand_client_id] });
      toast.success("Contrato gerado como rascunho!");
    },
    onError: (error: Error) => {
      toast.error(`Erro ao gerar contrato: ${error.message}`);
    },
  });
};

// Update contract status (e.g. draft → sent)
export const useUpdateContractStatus = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: { id: string; brand_client_id: string; status: string }) => {
      const { error } = await supabase
        .from("client_contracts")
        .update({ status: input.status })
        .eq("id", input.id);

      if (error) throw error;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["client-contracts", variables.brand_client_id] });
      const statusLabels: Record<string, string> = {
        sent: "Contrato enviado para assinatura!",
        draft: "Contrato revertido para rascunho.",
        declined: "Contrato marcado como recusado.",
      };
      toast.success(statusLabels[variables.status] || "Status atualizado!");
    },
    onError: (error: Error) => {
      toast.error(`Erro ao atualizar status: ${error.message}`);
    },
  });
};

// Toggle signature-required feature flag for a brand client
export const useToggleSignatureRequired = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: { brand_client_id: string; enabled: boolean }) => {
      // Upsert the feature flag
      const { error } = await supabase
        .from("brand_feature_flags")
        .upsert(
          {
            brand_client_id: input.brand_client_id,
            flag_key: "require_contract_signature",
            enabled: input.enabled,
          },
          { onConflict: "brand_client_id,flag_key" }
        );

      if (error) throw error;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["signature-required", variables.brand_client_id] });
      toast.success(variables.enabled ? "Assinatura obrigatória ativada!" : "Assinatura obrigatória desativada.");
    },
    onError: (error: Error) => {
      toast.error(`Erro: ${error.message}`);
    },
  });
};

// Check if signature is required for a brand client
export const useSignatureRequired = (brandClientId: string | undefined) => {
  return useQuery({
    queryKey: ["signature-required", brandClientId],
    queryFn: async () => {
      if (!brandClientId) return false;

      const { data, error } = await supabase
        .from("brand_feature_flags")
        .select("enabled")
        .eq("brand_client_id", brandClientId)
        .eq("flag_key", "require_contract_signature")
        .maybeSingle();

      if (error) throw error;
      return data?.enabled ?? false;
    },
    enabled: !!brandClientId,
  });
};
