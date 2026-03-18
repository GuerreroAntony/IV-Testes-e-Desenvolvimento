import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export type CampaignStatus = "Draft" | "Active" | "Completed" | "Paused" | "Generated" | "Running";
export type PublishFrequency = "daily" | "alternate" | "specific_days" | "campaign_period";
export type CampaignType = "internal" | "B2C";

export interface Campaign {
  id: string;
  name: string;
  campaign_type: CampaignType;
  brand_type: "known" | "unknown";
  brand_name: string | null;
  brand_description: string | null;
  brand_segment: string | null;
  target_audience: string | null;
  brand_differentials: string | null;
  brand_tone: string | null;
  brand_keywords: string | null;
  brand_website: string | null;
  brand_logo_url: string | null;
  brand_product_images: string[] | null;
  strategic_notes: string | null;
  campaign_prompt: string | null;
  objective: string | null;
  key_messages: string | null;
  cta: string | null;
  do_not_say: string | null;
  use_influencer_in_art: boolean;
  use_influencer_name_in_text: boolean;
  language: string | null;
  start_date: string | null;
  end_date: string | null;
  status: CampaignStatus;
  generated_at: string | null;
  approved_at: string | null;
  created_at: string;
  // Financial tracking fields
  total_cost_cents: number;
  reserved_cost_cents: number;
  charged_cost_cents: number;
  // Dual approval fields
  advertiser_approval_status: string | null;
  advertiser_approved_at: string | null;
  influencer_approval_status: string | null;
  influencer_approved_at: string | null;
  influencer_rejected_at: string | null;
  influencer_rejection_reason: string | null;
  // Cadence fields
  posts_per_influencer: number;
  reels_per_influencer: number;
  stories_enabled: boolean;
  stories_per_influencer: number;
  publish_frequency: PublishFrequency;
  publish_days: string[] | null;
  // B2C specific fields
  b2c_company_description: string | null;
  b2c_company_images: unknown[] | null;
  b2c_external_links: unknown[] | null;
  b2c_generation_count: number;
  b2c_content_validated: boolean;
  b2c_validation_error: string | null;
  b2c_user_id: string | null;
  b2c_internal_prompt: string | null;
}

export interface CampaignInfluencer {
  id: string;
  campaign_id: string;
  influencer_id: string;
  status: string;
  content_generated_at: string | null;
  approved_at: string | null;
  influencer?: {
    id: string;
    name: string;
    handle: string;
    niche: string;
    language: string | null;
    profile_photo_url: string | null;
  };
}

export function useCampaigns() {
  return useQuery({
    queryKey: ["campaigns"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("campaigns")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data as Campaign[];
    },
  });
}

export function useCampaign(campaignId: string | undefined) {
  return useQuery({
    queryKey: ["campaign", campaignId],
    queryFn: async () => {
      if (!campaignId) return null;
      
      const { data, error } = await supabase
        .from("campaigns")
        .select("*")
        .eq("id", campaignId)
        .single();

      if (error) throw error;
      return data as Campaign;
    },
    enabled: !!campaignId,
  });
}

export function useCampaignInfluencers(campaignId: string | undefined) {
  return useQuery({
    queryKey: ["campaign-influencers", campaignId],
    queryFn: async () => {
      if (!campaignId) return [];
      
      const { data, error } = await supabase
        .from("campaign_influencers")
        .select(`
          *,
          influencer:influencers(id, name, handle, niche, language, profile_photo_url)
        `)
        .eq("campaign_id", campaignId);

      if (error) throw error;
      return data as CampaignInfluencer[];
    },
    enabled: !!campaignId,
  });
}

export function useCampaignContent(campaignId: string | undefined) {
  return useQuery({
    queryKey: ["campaign-content", campaignId],
    queryFn: async () => {
      if (!campaignId) return [];

      const { data, error } = await supabase
        .from("content_items")
        .select(
          `
          *,
          influencer:influencers(id, name, handle, profile_photo_url)
        `
        )
        .eq("campaign_id", campaignId)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data;
    },
    enabled: !!campaignId,
    // Campaign detail needs to reflect backend updates (e.g. regenerated visuals)
    refetchOnMount: "always",
    refetchOnWindowFocus: true,
  });
}

export function useCreateCampaign() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: {
      name: string;
      brand_type: "known" | "unknown";
      brand_name: string;
      brand_description: string;
      brand_segment?: string;
      target_audience?: string;
      brand_differentials?: string;
      brand_tone?: string;
      brand_keywords?: string;
      brand_website?: string;
      brand_logo_url?: string | null;
      brand_product_images?: string[];
      strategic_notes?: string;
      campaign_prompt?: string;
      objective?: string;
      cta?: string;
      do_not_say?: string;
      use_influencer_in_art?: boolean;
      use_influencer_name_in_text?: boolean;
      language?: string;
      start_date?: string;
      end_date?: string;
      influencer_ids?: string[];
      auto_generate?: boolean;
      // Cadence fields
      posts_per_influencer?: number;
      reels_per_influencer?: number;
      stories_enabled?: boolean;
      stories_per_influencer?: number;
      publish_frequency?: PublishFrequency;
      publish_days?: string[];
    }) => {
      const { influencer_ids, auto_generate = true, ...campaignData } = data;
      
      // Create campaign
      const { data: campaign, error } = await supabase
        .from("campaigns")
        .insert([campaignData])
        .select()
        .single();

      if (error) throw error;

      // Add influencers if provided
      if (influencer_ids && influencer_ids.length > 0) {
        const { error: ciError } = await supabase
          .from("campaign_influencers")
          .insert(
            influencer_ids.map(influencer_id => ({
              campaign_id: campaign.id,
              influencer_id,
              status: 'pending'
            }))
          );

        if (ciError) throw ciError;
      }

      // Auto-generate content if influencers were selected
      if (auto_generate && influencer_ids && influencer_ids.length > 0) {
        console.log('[useCreateCampaign] Auto-generating content for campaign:', campaign.id);
        
        const { data: genResult, error: genError } = await supabase.functions.invoke('generate-campaign', {
          body: { campaign_id: campaign.id }
        });

        if (genError) {
          console.error('[useCreateCampaign] Auto-generation failed:', genError);
          // Don't throw - campaign was created, just generation failed
        } else {
          console.log('[useCreateCampaign] Auto-generation result:', genResult);
        }
      }

      return campaign;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["campaigns"] });
      queryClient.invalidateQueries({ queryKey: ["content-items"] });
      toast.success("Campaign created and content generated");
    },
    onError: (error) => {
      toast.error("Failed to create campaign");
      console.error(error);
    },
  });
}

export function useUpdateCampaign() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, ...data }: Partial<Campaign> & { id: string }) => {
      // Cast to any to handle Json type compatibility with Supabase
      const { error } = await supabase
        .from("campaigns")
        .update(data as any)
        .eq("id", id);

      if (error) throw error;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["campaigns"] });
      queryClient.invalidateQueries({ queryKey: ["campaign", variables.id] });
      toast.success("Campaign updated");
    },
    onError: (error) => {
      toast.error("Failed to update campaign");
      console.error(error);
    },
  });
}

export function useDeleteCampaign() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (campaignId: string) => {
      // First delete related campaign_influencers
      await supabase
        .from("campaign_influencers")
        .delete()
        .eq("campaign_id", campaignId);

      // Delete related content_items
      await supabase
        .from("content_items")
        .delete()
        .eq("campaign_id", campaignId);

      // Delete campaign_metrics
      await supabase
        .from("campaign_metrics")
        .delete()
        .eq("campaign_id", campaignId);

      // Finally delete the campaign
      const { error } = await supabase
        .from("campaigns")
        .delete()
        .eq("id", campaignId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["campaigns"] });
      toast.success("Campanha excluída com sucesso");
    },
    onError: (error) => {
      toast.error("Falha ao excluir campanha");
      console.error(error);
    },
  });
}

export function useCampaignFirstImages(campaignIds: string[]) {
  return useQuery({
    queryKey: ["campaign-first-images", campaignIds],
    queryFn: async () => {
      if (!campaignIds || campaignIds.length === 0) return {};

      // Get the first content item with visual_asset_url for each campaign
      const { data, error } = await supabase
        .from("content_items")
        .select("campaign_id, visual_asset_url")
        .in("campaign_id", campaignIds)
        .not("visual_asset_url", "is", null)
        .order("created_at", { ascending: true });

      if (error) throw error;

      // Create a map of campaign_id -> first image URL
      const imageMap: Record<string, string> = {};
      data?.forEach((item) => {
        if (item.campaign_id && item.visual_asset_url && !imageMap[item.campaign_id]) {
          imageMap[item.campaign_id] = item.visual_asset_url;
        }
      });

      return imageMap;
    },
    enabled: campaignIds.length > 0,
  });
}

export function useGenerateCampaign() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (campaignId: string) => {
      const { data, error } = await supabase.functions.invoke('generate-campaign', {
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
      
      if (data.summary) {
        toast.success(`Generated content for ${data.summary.success}/${data.summary.total} influencers`);
      } else {
        toast.success("Campaign content generated");
      }
    },
    onError: (error) => {
      toast.error("Failed to generate campaign");
      console.error(error);
    },
  });
}

export function useApproveCampaign() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ campaignId, influencerId }: { campaignId: string; influencerId?: string }) => {
      const { data, error } = await supabase.functions.invoke('approve-campaign', {
        body: { campaign_id: campaignId, influencer_id: influencerId }
      });

      if (error) throw error;
      return data;
    },
    onSuccess: (data, { campaignId }) => {
      queryClient.invalidateQueries({ queryKey: ["campaigns"] });
      queryClient.invalidateQueries({ queryKey: ["campaign", campaignId] });
      queryClient.invalidateQueries({ queryKey: ["campaign-influencers", campaignId] });
      queryClient.invalidateQueries({ queryKey: ["campaign-content", campaignId] });
      
      toast.success(data.all_approved ? "Campaign approved" : `Approved ${data.approved_count} items`);
    },
    onError: (error) => {
      toast.error("Failed to approve campaign");
      console.error(error);
    },
  });
}

export function useAddCampaignInfluencers() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ campaignId, influencerIds }: { campaignId: string; influencerIds: string[] }) => {
      // Get existing influencers
      const { data: existing } = await supabase
        .from("campaign_influencers")
        .select("influencer_id")
        .eq("campaign_id", campaignId);

      const existingIds = existing?.map(e => e.influencer_id) || [];
      const newIds = influencerIds.filter(id => !existingIds.includes(id));

      if (newIds.length === 0) return;

      const { error } = await supabase
        .from("campaign_influencers")
        .insert(
          newIds.map(influencer_id => ({
            campaign_id: campaignId,
            influencer_id,
            status: 'pending'
          }))
        );

      if (error) throw error;
    },
    onSuccess: (_, { campaignId }) => {
      queryClient.invalidateQueries({ queryKey: ["campaign-influencers", campaignId] });
      toast.success("Influencers added to campaign");
    },
    onError: (error) => {
      toast.error("Failed to add influencers");
      console.error(error);
    },
  });
}

export function useRemoveCampaignInfluencer() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ campaignId, influencerId }: { campaignId: string; influencerId: string }) => {
      const { error } = await supabase
        .from("campaign_influencers")
        .delete()
        .eq("campaign_id", campaignId)
        .eq("influencer_id", influencerId);

      if (error) throw error;
    },
    onSuccess: (_, { campaignId }) => {
      queryClient.invalidateQueries({ queryKey: ["campaign-influencers", campaignId] });
      toast.success("Influencer removed from campaign");
    },
    onError: (error) => {
      toast.error("Failed to remove influencer");
      console.error(error);
    },
  });
}
