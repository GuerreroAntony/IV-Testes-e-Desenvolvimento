import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useCreatorAuth } from "@/contexts/CreatorAuthContext";

export interface PendingCampaignInfluencer {
  id: string;
  campaign_id: string;
  influencer_id: string;
  status: string;
  owner_approval_status: string;
  token_cost: number;
  owner_revenue: number;
  campaign: {
    id: string;
    name: string;
    objective: string | null;
    brand_name: string | null;
    brand_description: string | null;
    start_date: string | null;
    end_date: string | null;
    posts_per_influencer: number;
    reels_per_influencer: number;
    stories_per_influencer: number;
    status: string;
  };
  influencer: {
    id: string;
    name: string;
    handle: string;
    profile_photo_url: string | null;
    niche: string;
  };
  content_items: Array<{
    id: string;
    type: string;
    topic: string | null;
    caption_v1: string | null;
    visual_asset_url: string | null;
    status: string;
  }>;
}

export interface OwnerEarning {
  id: string;
  influencer_id: string;
  campaign_id: string;
  amount: number;
  status: string;
  credited_at: string | null;
  paid_at: string | null;
  created_at: string;
  campaign: {
    id: string;
    name: string;
    brand_name: string | null;
  };
  influencer: {
    id: string;
    name: string;
    handle: string;
  };
}

// Hook to fetch pending campaigns for user-created influencers
export function usePendingCampaigns() {
  const { user } = useCreatorAuth();
  
  return useQuery({
    queryKey: ["pending-campaigns-for-approval", user?.id],
    queryFn: async () => {
      if (!user) return [];
      
      // Get influencers created by the current user
      const { data: userInfluencers, error: infError } = await supabase
        .from("influencers")
        .select("id")
        .eq("created_by", user.id)
        .is("deleted_at", null);

      if (infError) throw infError;
      if (!userInfluencers || userInfluencers.length === 0) return [];

      const influencerIds = userInfluencers.map((i) => i.id);

      // Get campaign_influencers with pending approval for these influencers
      const { data: campaignInfluencers, error: ciError } = await supabase
        .from("campaign_influencers")
        .select(`
          id,
          campaign_id,
          influencer_id,
          status,
          owner_approval_status,
          token_cost,
          owner_revenue
        `)
        .in("influencer_id", influencerIds)
        .eq("owner_approval_status", "pending");

      if (ciError) throw ciError;
      if (!campaignInfluencers || campaignInfluencers.length === 0) return [];

      // Fetch campaigns for these campaign_influencers
      const campaignIds = [...new Set(campaignInfluencers.map((ci) => ci.campaign_id))];
      const { data: campaigns, error: campError } = await supabase
        .from("campaigns")
        .select("id, name, objective, brand_name, brand_description, start_date, end_date, posts_per_influencer, reels_per_influencer, stories_per_influencer, status")
        .in("id", campaignIds);

      if (campError) throw campError;

      // Fetch influencers
      const { data: influencers, error: infDetailError } = await supabase
        .from("influencers")
        .select("id, name, handle, profile_photo_url, niche")
        .in("id", influencerIds);

      if (infDetailError) throw infDetailError;

      // Fetch content items for these campaigns and influencers
      const { data: contentItems, error: contentError } = await supabase
        .from("content_items")
        .select("id, type, topic, caption_v1, visual_asset_url, status, campaign_id, influencer_id")
        .in("campaign_id", campaignIds)
        .in("influencer_id", influencerIds);

      if (contentError) throw contentError;

      // Combine data
      const result: PendingCampaignInfluencer[] = campaignInfluencers.map((ci) => {
        const campaign = campaigns?.find((c) => c.id === ci.campaign_id);
        const influencer = influencers?.find((i) => i.id === ci.influencer_id);
        const ciContentItems = contentItems?.filter(
          (c) => c.campaign_id === ci.campaign_id && c.influencer_id === ci.influencer_id
        ) || [];

        return {
          ...ci,
          campaign: campaign || {
            id: ci.campaign_id,
            name: "Unknown Campaign",
            objective: null,
            brand_name: null,
            brand_description: null,
            start_date: null,
            end_date: null,
            posts_per_influencer: 0,
            reels_per_influencer: 0,
            stories_per_influencer: 0,
            status: "Draft",
          },
          influencer: influencer || {
            id: ci.influencer_id,
            name: "Unknown",
            handle: "unknown",
            profile_photo_url: null,
            niche: "Lifestyle",
          },
          content_items: ciContentItems,
        };
      });

      return result;
    },
  });
}

// Hook to approve a campaign for an influencer
export function useApproveCampaign() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ campaignInfluencerId }: { campaignInfluencerId: string }) => {
      // Update the approval status
      const { error: updateError } = await supabase
        .from("campaign_influencers")
        .update({
          owner_approval_status: "approved",
          owner_approved_at: new Date().toISOString(),
          status: "approved",
        })
        .eq("id", campaignInfluencerId);

      if (updateError) throw updateError;

      // Get the campaign_influencer to create earnings record
      const { data: ci, error: ciError } = await supabase
        .from("campaign_influencers")
        .select("id, campaign_id, influencer_id, owner_revenue")
        .eq("id", campaignInfluencerId)
        .single();

      if (ciError) throw ciError;

      // Create earnings record
      if (ci.owner_revenue > 0) {
        const { error: earningsError } = await supabase
          .from("owner_earnings")
          .insert({
            influencer_id: ci.influencer_id,
            campaign_id: ci.campaign_id,
            campaign_influencer_id: ci.id,
            amount: ci.owner_revenue,
            status: "pending",
          });

        if (earningsError) throw earningsError;
      }

      // Log activity
      await supabase.from("activity_logs").insert({
        influencer_id: ci.influencer_id,
        event_type: "Published",
        message: `Campaign approved by influencer owner`,
        payload: { campaign_id: ci.campaign_id, action: "owner_approved" },
      });

      return ci;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["pending-campaigns-for-approval"] });
      queryClient.invalidateQueries({ queryKey: ["owner-earnings"] });
      toast.success("Campanha aprovada com sucesso!");
    },
    onError: (error) => {
      console.error("Error approving campaign:", error);
      toast.error("Erro ao aprovar campanha");
    },
  });
}

// Hook to reject a campaign for an influencer
export function useRejectCampaign() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      campaignInfluencerId,
      reason,
    }: {
      campaignInfluencerId: string;
      reason?: string;
    }) => {
      // Update the approval status
      const { error: updateError } = await supabase
        .from("campaign_influencers")
        .update({
          owner_approval_status: "rejected",
          owner_rejected_at: new Date().toISOString(),
          rejection_reason: reason || null,
          status: "rejected",
        })
        .eq("id", campaignInfluencerId);

      if (updateError) throw updateError;

      // Get the campaign_influencer for logging
      const { data: ci, error: ciError } = await supabase
        .from("campaign_influencers")
        .select("id, campaign_id, influencer_id")
        .eq("id", campaignInfluencerId)
        .single();

      if (ciError) throw ciError;

      // Log activity
      await supabase.from("activity_logs").insert({
        influencer_id: ci.influencer_id,
        event_type: "Error",
        message: `Campaign rejected by influencer owner`,
        payload: { campaign_id: ci.campaign_id, action: "owner_rejected", reason },
      });

      return ci;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["pending-campaigns-for-approval"] });
      toast.success("Campanha rejeitada");
    },
    onError: (error) => {
      console.error("Error rejecting campaign:", error);
      toast.error("Erro ao rejeitar campanha");
    },
  });
}

// Hook to fetch owner earnings
export function useOwnerEarnings() {
  const { user } = useCreatorAuth();
  
  return useQuery({
    queryKey: ["owner-earnings", user?.id],
    queryFn: async () => {
      if (!user) return { earnings: [], summary: { total: 0, pending: 0, credited: 0, paid: 0 } };
      
      // Get influencers created by the current user
      const { data: userInfluencers, error: infError } = await supabase
        .from("influencers")
        .select("id, name, handle")
        .eq("created_by", user.id)
        .is("deleted_at", null);

      if (infError) throw infError;
      if (!userInfluencers || userInfluencers.length === 0) return { earnings: [], summary: { total: 0, pending: 0, credited: 0, paid: 0 } };

      const influencerIds = userInfluencers.map((i) => i.id);

      // Get earnings for these influencers
      const { data: earnings, error: earningsError } = await supabase
        .from("owner_earnings")
        .select("id, influencer_id, campaign_id, amount, status, credited_at, paid_at, created_at")
        .in("influencer_id", influencerIds)
        .order("created_at", { ascending: false });

      if (earningsError) throw earningsError;

      // Get campaigns for earnings
      const campaignIds = [...new Set(earnings?.map((e) => e.campaign_id) || [])];
      const { data: campaigns, error: campError } = await supabase
        .from("campaigns")
        .select("id, name, brand_name")
        .in("id", campaignIds);

      if (campError) throw campError;

      // Combine data
      const result: OwnerEarning[] = (earnings || []).map((e) => {
        const campaign = campaigns?.find((c) => c.id === e.campaign_id);
        const influencer = userInfluencers.find((i) => i.id === e.influencer_id);

        return {
          ...e,
          campaign: campaign || { id: e.campaign_id, name: "Unknown", brand_name: null },
          influencer: influencer || { id: e.influencer_id, name: "Unknown", handle: "unknown" },
        };
      });

      // Calculate summary
      const summary = {
        total: result.reduce((sum, e) => sum + e.amount, 0),
        pending: result.filter((e) => e.status === "pending").reduce((sum, e) => sum + e.amount, 0),
        credited: result.filter((e) => e.status === "credited").reduce((sum, e) => sum + e.amount, 0),
        paid: result.filter((e) => e.status === "paid").reduce((sum, e) => sum + e.amount, 0),
      };

      return { earnings: result, summary };
    },
  });
}

// Hook to get campaigns statistics for owner
export function useOwnerCampaignStats() {
  const { user } = useCreatorAuth();
  
  return useQuery({
    queryKey: ["owner-campaign-stats", user?.id],
    queryFn: async () => {
      if (!user) return { pending: 0, approved: 0, rejected: 0, inProgress: 0, completed: 0 };
      
      // Get influencers created by the current user
      const { data: userInfluencers, error: infError } = await supabase
        .from("influencers")
        .select("id")
        .eq("created_by", user.id)
        .is("deleted_at", null);

      if (infError) throw infError;
      if (!userInfluencers || userInfluencers.length === 0) {
        return { pending: 0, approved: 0, rejected: 0, inProgress: 0, completed: 0 };
      }

      const influencerIds = userInfluencers.map((i) => i.id);

      // Get all campaign_influencers for these influencers
      const { data: campaignInfluencers, error: ciError } = await supabase
        .from("campaign_influencers")
        .select("id, owner_approval_status, status")
        .in("influencer_id", influencerIds);

      if (ciError) throw ciError;

      const stats = {
        pending: campaignInfluencers?.filter((ci) => ci.owner_approval_status === "pending").length || 0,
        approved: campaignInfluencers?.filter((ci) => ci.owner_approval_status === "approved").length || 0,
        rejected: campaignInfluencers?.filter((ci) => ci.owner_approval_status === "rejected").length || 0,
        inProgress: campaignInfluencers?.filter((ci) => ci.owner_approval_status === "approved" && ci.status === "approved").length || 0,
        completed: campaignInfluencers?.filter((ci) => ci.status === "completed").length || 0,
      };

      return stats;
    },
  });
}
