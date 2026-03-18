import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { getAdminSessionToken } from "@/lib/adminSession";
import { toast } from "sonner";

export interface AssetInfluencer {
  id: string;
  influencer_id: string;
  action_instruction: string | null;
  expression_instruction: string | null;
  display_order: number;
  influencer?: {
    id: string;
    name: string;
    handle: string;
    profile_photo_url: string | null;
  };
}

export interface CampaignAsset {
  id: string;
  campaign_id: string;
  influencer_id: string;
  brand_client_id: string;
  format: string;
  aspect_ratio: string | null;
  status: string;
  image_url: string | null;
  caption_text: string | null;
  retries_text: number;
  retries_visual: number;
  approved_at: string | null;
  created_at: string | null;
  updated_at: string | null;
  // Joined data
  campaign?: {
    id: string;
    name: string;
  };
  influencer?: {
    id: string;
    name: string;
    handle: string;
    profile_photo_url: string | null;
  };
  brand_client?: {
    id: string;
    name: string;
  };
  // All influencers in this asset (for collabs)
  asset_influencers?: AssetInfluencer[];
}

// Fetch all campaign assets (admin view)
export function useCampaignAssets(brandClientId?: string) {
  return useQuery({
    queryKey: ["campaign-assets", brandClientId],
    queryFn: async () => {
      let query = supabase
        .from("campaign_assets")
        .select(`
          *,
          campaign:campaigns(id, name),
          influencer:influencers(id, name, handle, profile_photo_url),
          brand_client:brand_clients(id, name)
        `)
        .order("created_at", { ascending: false });

      // Filter by brand client if provided
      if (brandClientId) {
        query = query.eq("brand_client_id", brandClientId);
      }

      const { data, error } = await query;

      if (error) {
        console.error("[useCampaignAssets] Error:", error);
        throw error;
      }

      // Fetch all asset influencers for these assets
      const assetIds = (data || []).map(a => a.id);
      let assetInfluencersMap: Record<string, AssetInfluencer[]> = {};
      
      if (assetIds.length > 0) {
        const { data: aiData } = await supabase
          .from("campaign_asset_influencers")
          .select(`
            id,
            campaign_asset_id,
            influencer_id,
            action_instruction,
            expression_instruction,
            display_order,
            influencer:influencers(id, name, handle, profile_photo_url)
          `)
          .in("campaign_asset_id", assetIds)
          .order("display_order", { ascending: true });
        
        // Group by asset
        (aiData || []).forEach((ai: any) => {
          const assetId = ai.campaign_asset_id;
          if (!assetInfluencersMap[assetId]) {
            assetInfluencersMap[assetId] = [];
          }
          assetInfluencersMap[assetId].push({
            id: ai.id,
            influencer_id: ai.influencer_id,
            action_instruction: ai.action_instruction,
            expression_instruction: ai.expression_instruction,
            display_order: ai.display_order,
            influencer: ai.influencer,
          });
        });
      }

      // Merge asset influencers into assets
      return (data || []).map(asset => ({
        ...asset,
        asset_influencers: assetInfluencersMap[asset.id] || [],
      })) as CampaignAsset[];
    },
  });
}

// Fetch assets for a specific campaign
export function useCampaignAssetsByCampaign(campaignId: string | undefined) {
  return useQuery({
    queryKey: ["campaign-assets", "campaign", campaignId],
    queryFn: async () => {
      if (!campaignId) return [];

      const { data, error } = await supabase
        .from("campaign_assets")
        .select(`
          *,
          influencer:influencers(id, name, handle, profile_photo_url)
        `)
        .eq("campaign_id", campaignId)
        .order("created_at", { ascending: false });

      if (error) {
        console.error("[useCampaignAssetsByCampaign] Error:", error);
        throw error;
      }

      return data as CampaignAsset[];
    },
    enabled: !!campaignId,
  });
}

export function useDeleteCampaignAsset() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (assetId: string) => {
      const sessionToken = getAdminSessionToken();
      if (!sessionToken) throw new Error("Sessão admin não encontrada");

      const { data, error } = await supabase.functions.invoke("admin-delete-campaign-asset", {
        body: { sessionToken, assetId },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["campaign-assets"] });
      toast.success("Arte excluída com sucesso!");
    },
    onError: (e: Error) => toast.error(`Erro ao excluir: ${e.message}`),
  });
}
