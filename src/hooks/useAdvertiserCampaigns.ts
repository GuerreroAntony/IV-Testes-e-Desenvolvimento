import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCreatorAuth } from "@/contexts/CreatorAuthContext";

export interface AdvertiserCampaign {
  id: string;
  name: string;
  brand_name: string | null;
  objective: string | null;
  start_date: string | null;
  end_date: string | null;
  status: string;
  posts_per_influencer: number;
  stories_per_influencer: number;
  reels_per_influencer: number;
  influencers: {
    id: string;
    name: string;
    handle: string;
    profile_photo_url: string | null;
  }[];
  metrics: {
    reach: number;
    impressions: number;
    engagement_rate: number;
    likes: number;
    comments: number;
    content_generated: number;
    content_published: number;
  } | null;
  content_items: {
    id: string;
    type: string;
    topic: string | null;
    status: string;
    scheduled_at: string | null;
    visual_asset_url: string | null;
  }[];
  total_cost: number;
}

export function useAdvertiserCampaigns() {
  const { user } = useCreatorAuth();

  return useQuery({
    queryKey: ["advertiser-campaigns", user?.id],
    queryFn: async () => {
      if (!user?.id) return [];

      // Get campaigns where user is the advertiser (b2c_user_id)
      const { data: campaigns, error: campaignsError } = await supabase
        .from("campaigns")
        .select(`
          id,
          name,
          brand_name,
          objective,
          start_date,
          end_date,
          status,
          posts_per_influencer,
          stories_per_influencer,
          reels_per_influencer
        `)
        .eq("b2c_user_id", user.id)
        .order("created_at", { ascending: false });

      if (campaignsError) {
        console.error("Error fetching advertiser campaigns:", campaignsError);
        throw campaignsError;
      }

      if (!campaigns || campaigns.length === 0) return [];

      // Enrich each campaign with related data
      const enrichedCampaigns: AdvertiserCampaign[] = await Promise.all(
        campaigns.map(async (campaign) => {
          // Get campaign influencers
          const { data: ciData } = await supabase
            .from("campaign_influencers")
            .select(`
              influencer_id,
              token_cost,
              influencers (
                id,
                name,
                handle,
                profile_photo_url
              )
            `)
            .eq("campaign_id", campaign.id);

          const influencers = (ciData || []).map((ci: any) => ci.influencers).filter(Boolean);
          const totalCost = (ciData || []).reduce((sum: number, ci: any) => sum + (ci.token_cost || 0), 0);

          // Get campaign metrics
          const { data: metricsData } = await supabase
            .from("campaign_metrics")
            .select("reach, impressions, engagement_rate, likes, comments, content_generated, content_published")
            .eq("campaign_id", campaign.id)
            .maybeSingle();

          // Get content items
          const { data: contentData } = await supabase
            .from("content_items")
            .select("id, type, topic, status, scheduled_at, visual_asset_url")
            .eq("campaign_id", campaign.id)
            .order("scheduled_at", { ascending: true });

          return {
            ...campaign,
            influencers,
            metrics: metricsData,
            content_items: contentData || [],
            total_cost: totalCost,
          };
        })
      );

      return enrichedCampaigns;
    },
    enabled: !!user?.id,
    staleTime: 0,
    refetchOnMount: "always",
    refetchOnWindowFocus: true,
    retry: 1,
  });
}

export function useAdvertiserStats() {
  const { data: campaigns, isLoading } = useAdvertiserCampaigns();

  const stats = {
    totalSpend: 0,
    totalReach: 0,
    totalImpressions: 0,
    avgEngagement: 0,
    totalCampaigns: 0,
    activeCampaigns: 0,
    totalContent: 0,
    publishedContent: 0,
  };

  if (campaigns && campaigns.length > 0) {
    stats.totalCampaigns = campaigns.length;
    stats.activeCampaigns = campaigns.filter(c => c.status === "Active").length;

    let engagementSum = 0;
    let engagementCount = 0;

    campaigns.forEach(campaign => {
      stats.totalSpend += campaign.total_cost;
      
      if (campaign.metrics) {
        stats.totalReach += campaign.metrics.reach || 0;
        stats.totalImpressions += campaign.metrics.impressions || 0;
        stats.totalContent += campaign.metrics.content_generated || 0;
        stats.publishedContent += campaign.metrics.content_published || 0;
        
        if (campaign.metrics.engagement_rate) {
          engagementSum += campaign.metrics.engagement_rate;
          engagementCount++;
        }
      }
    });

    stats.avgEngagement = engagementCount > 0 ? engagementSum / engagementCount : 0;
  }

  return { stats, isLoading };
}