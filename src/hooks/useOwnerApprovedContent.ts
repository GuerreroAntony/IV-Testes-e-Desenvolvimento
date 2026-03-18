import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { differenceInDays } from "date-fns";
import { useCreatorAuth } from "@/contexts/CreatorAuthContext";

export interface OwnerContentItem {
  id: string;
  type: string;
  topic: string | null;
  caption_v1: string | null;
  visual_asset_url: string | null;
  video_asset_url: string | null;
  status: string;
  format: string | null;
  created_at: string;
  campaign_id: string;
  influencer_id: string;
  daysRemaining: number;
  campaign: {
    id: string;
    name: string;
    brand_name: string | null;
  };
  influencer: {
    id: string;
    name: string;
    handle: string;
    profile_photo_url: string | null;
  };
}

// Hook to fetch approved content for user-created influencers
export function useOwnerApprovedContent() {
  const { user } = useCreatorAuth();
  
  return useQuery({
    queryKey: ["owner-approved-content", user?.id],
    queryFn: async () => {
      if (!user) return [];
      
      // Get influencers created by the current user
      const { data: userInfluencers, error: infError } = await supabase
        .from("influencers")
        .select("id, name, handle, profile_photo_url")
        .eq("created_by", user.id)
        .is("deleted_at", null);

      if (infError) throw infError;
      if (!userInfluencers || userInfluencers.length === 0) return [];

      const influencerIds = userInfluencers.map((i) => i.id);

      // Get approved campaign_influencers for these influencers
      const { data: approvedCampaignInfluencers, error: ciError } = await supabase
        .from("campaign_influencers")
        .select("campaign_id, influencer_id")
        .in("influencer_id", influencerIds)
        .in("owner_approval_status", ["approved", "not_required"]);

      if (ciError) throw ciError;
      if (!approvedCampaignInfluencers || approvedCampaignInfluencers.length === 0) return [];

      const campaignIds = [...new Set(approvedCampaignInfluencers.map((ci) => ci.campaign_id))];

      // Get content items for approved campaigns (created in last 7 days)
      const sevenDaysAgo = new Date();
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

      const { data: contentItems, error: contentError } = await supabase
        .from("content_items")
        .select("id, type, topic, caption_v1, visual_asset_url, video_asset_url, status, format, created_at, campaign_id, influencer_id")
        .in("campaign_id", campaignIds)
        .in("influencer_id", influencerIds)
        .gte("created_at", sevenDaysAgo.toISOString())
        .order("created_at", { ascending: false });

      if (contentError) throw contentError;
      if (!contentItems || contentItems.length === 0) return [];

      // Get campaigns for these content items
      const { data: campaigns, error: campError } = await supabase
        .from("campaigns")
        .select("id, name, brand_name")
        .in("id", campaignIds);

      if (campError) throw campError;

      // Combine data
      const result: OwnerContentItem[] = contentItems.map((item) => {
        const campaign = campaigns?.find((c) => c.id === item.campaign_id);
        const influencer = userInfluencers.find((i) => i.id === item.influencer_id);
        
        // Calculate days remaining before deletion
        const createdAt = new Date(item.created_at);
        const daysElapsed = differenceInDays(new Date(), createdAt);
        const daysRemaining = Math.max(0, 7 - daysElapsed);

        return {
          ...item,
          daysRemaining,
          campaign: campaign || { id: item.campaign_id, name: "Unknown", brand_name: null },
          influencer: influencer || { id: item.influencer_id, name: "Unknown", handle: "unknown", profile_photo_url: null },
        };
      });

      return result;
    },
    enabled: !!user,
    refetchInterval: 60000, // Refresh every minute to update countdown
  });
}
