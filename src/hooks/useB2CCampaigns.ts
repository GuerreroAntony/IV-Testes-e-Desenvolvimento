import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { validateB2CContent, buildInternalPrompt, hasExceededFreeGenerations } from "@/lib/contentValidation";

export interface CreateB2CCampaignData {
  name: string;
  companyDescription: string;
  companyImages: string[];
  externalLinks: { type: string; url: string; label?: string }[];
  campaignPrompt: string;
  influencerIds: string[];
  language?: string;
}

export function useCreateB2CCampaign() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: CreateB2CCampaignData) => {
      // Step 1: Validate content
      const validation = validateB2CContent(data.companyDescription, data.campaignPrompt);
      
      if (!validation.isValid) {
        throw new Error(`Conteúdo bloqueado: ${validation.errors.join(', ')}`);
      }

      // Step 2: Build internal prompt (hidden from user)
      const internalPrompt = buildInternalPrompt(
        data.companyDescription,
        data.campaignPrompt,
        data.companyImages,
        data.externalLinks
      );

      // Step 3: Create campaign with B2C type
      const { data: campaign, error } = await supabase
        .from("campaigns")
        .insert([{
          name: data.name,
          campaign_type: 'B2C',
          brand_type: 'unknown', // B2C campaigns are always "unknown" brands
          brand_description: data.companyDescription,
          campaign_prompt: data.campaignPrompt, // User-visible prompt
          b2c_company_description: data.companyDescription,
          b2c_company_images: data.companyImages,
          b2c_external_links: data.externalLinks,
          b2c_internal_prompt: internalPrompt, // Hidden internal prompt
          b2c_content_validated: true,
          b2c_generation_count: 0,
          language: data.language || 'pt-BR',
          status: 'Draft',
          use_influencer_in_art: true,
          use_influencer_name_in_text: false, // B2C typically doesn't use influencer name
        }])
        .select()
        .single();

      if (error) throw error;

      // Step 4: Add influencers
      if (data.influencerIds.length > 0) {
        const { error: ciError } = await supabase
          .from("campaign_influencers")
          .insert(
            data.influencerIds.map(influencer_id => ({
              campaign_id: campaign.id,
              influencer_id,
              status: 'pending'
            }))
          );

        if (ciError) throw ciError;
      }

      return campaign;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["campaigns"] });
      toast.success("Campanha B2C criada com sucesso!");
    },
    onError: (error: Error) => {
      toast.error(error.message || "Erro ao criar campanha");
    },
  });
}

export function useGenerateB2CCampaign() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (campaignId: string) => {
      // Check current generation count
      const { data: campaign, error: fetchError } = await supabase
        .from("campaigns")
        .select("b2c_generation_count, b2c_internal_prompt, campaign_type")
        .eq("id", campaignId)
        .single();

      if (fetchError) throw fetchError;

      if (campaign.campaign_type !== 'B2C') {
        throw new Error("Esta não é uma campanha B2C");
      }

      // Check free generation limit
      if (hasExceededFreeGenerations(campaign.b2c_generation_count)) {
        throw new Error("Limite de gerações gratuitas atingido. Adquira créditos para continuar.");
      }

      // Increment generation count
      const { error: updateError } = await supabase
        .from("campaigns")
        .update({ b2c_generation_count: campaign.b2c_generation_count + 1 })
        .eq("id", campaignId);

      if (updateError) throw updateError;

      // Call the same generate-campaign function (reusing existing logic)
      const { data, error } = await supabase.functions.invoke('generate-campaign', {
        body: { 
          campaign_id: campaignId,
          use_internal_prompt: true // Signal to use b2c_internal_prompt
        }
      });

      if (error) throw error;
      return data;
    },
    onSuccess: (data, campaignId) => {
      queryClient.invalidateQueries({ queryKey: ["campaigns"] });
      queryClient.invalidateQueries({ queryKey: ["campaign", campaignId] });
      queryClient.invalidateQueries({ queryKey: ["campaign-influencers", campaignId] });
      queryClient.invalidateQueries({ queryKey: ["campaign-content", campaignId] });
      queryClient.invalidateQueries({ queryKey: ["content-items"] });
      
      if (data?.summary) {
        toast.success(`Conteúdo gerado para ${data.summary.success}/${data.summary.total} influenciadores`);
      } else {
        toast.success("Conteúdo da campanha gerado!");
      }
    },
    onError: (error: Error) => {
      toast.error(error.message || "Erro ao gerar conteúdo");
    },
  });
}

export function useApproveB2CCampaign() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (campaignId: string) => {
      // This will trigger the B2C rollout automatically via approve-campaign
      const { data, error } = await supabase.functions.invoke('approve-campaign', {
        body: { campaign_id: campaignId }
      });

      if (error) throw error;
      return data;
    },
    onSuccess: (data, campaignId) => {
      queryClient.invalidateQueries({ queryKey: ["campaigns"] });
      queryClient.invalidateQueries({ queryKey: ["campaign", campaignId] });
      queryClient.invalidateQueries({ queryKey: ["campaign-influencers", campaignId] });
      queryClient.invalidateQueries({ queryKey: ["campaign-content", campaignId] });
      queryClient.invalidateQueries({ queryKey: ["content-items"] });
      
      if (data?.rollout?.summary) {
        const summary = data.rollout.summary;
        toast.success(
          `Campanha aprovada! ${summary.scheduled} conteúdos agendados, ${summary.generated} gerados`,
          { duration: 5000 }
        );
      } else {
        toast.success("Campanha B2C aprovada e conteúdos desdobrados!");
      }
    },
    onError: (error: Error) => {
      toast.error(error.message || "Erro ao aprovar campanha");
    },
  });
}

export function useB2CRolloutCampaign() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (campaignId: string) => {
      // Direct rollout call
      const { data, error } = await supabase.functions.invoke('b2c-campaign-rollout', {
        body: { campaign_id: campaignId, trigger_type: 'manual' }
      });

      if (error) throw error;
      return data;
    },
    onSuccess: (data, campaignId) => {
      queryClient.invalidateQueries({ queryKey: ["campaigns"] });
      queryClient.invalidateQueries({ queryKey: ["campaign", campaignId] });
      queryClient.invalidateQueries({ queryKey: ["content-items"] });
      
      if (data?.summary) {
        toast.success(
          `Rollout completo! ${data.summary.scheduled} agendados, ${data.summary.generated} gerados`
        );
      } else {
        toast.success("Rollout da campanha B2C executado!");
      }
    },
    onError: (error: Error) => {
      toast.error(error.message || "Erro no rollout da campanha");
    },
  });
}
