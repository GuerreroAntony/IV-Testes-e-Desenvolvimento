import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCreatorAuth } from "@/contexts/CreatorAuthContext";

export interface UserAssetsSummary {
  influencers_count: number;
  campaigns_count: number;
  has_influencers: boolean;
  has_campaigns: boolean;
  last_campaign_created_at: string | null;
  last_influencer_created_at: string | null;
}

export interface UserInfluencer {
  id: string;
  name: string;
  handle: string;
  profile_photo_url: string | null;
  status: string;
  niche: string;
  created_at: string;
}

export interface UserCampaign {
  id: string;
  name: string;
  status: string;
  brand_name: string | null;
  created_at: string;
  start_date: string | null;
  end_date: string | null;
}

/**
 * Hook to fetch user assets summary (influencers and campaigns counts)
 */
export function useUserAssetsSummary() {
  const { user, isAuthenticated } = useCreatorAuth();

  return useQuery({
    queryKey: ["user-assets-summary", user?.id],
    queryFn: async (): Promise<UserAssetsSummary> => {
      if (!user?.id) {
        return {
          influencers_count: 0,
          campaigns_count: 0,
          has_influencers: false,
          has_campaigns: false,
          last_campaign_created_at: null,
          last_influencer_created_at: null,
        };
      }

      // Fetch influencers count
      const { count: influencersCount, error: influencersError } = await supabase
        .from("influencers")
        .select("*", { count: "exact", head: true })
        .eq("created_by", user.id)
        .is("deleted_at", null)
        .eq("owner_type", "user_created");

      if (influencersError) {
        console.error("Error fetching influencers count:", influencersError);
      }

      // Fetch campaigns count
      const { count: campaignsCount, error: campaignsError } = await supabase
        .from("campaigns")
        .select("*", { count: "exact", head: true })
        .eq("b2c_user_id", user.id)
        .eq("campaign_type", "B2C");

      if (campaignsError) {
        console.error("Error fetching campaigns count:", campaignsError);
      }

      // Fetch last influencer created_at
      const { data: lastInfluencer } = await supabase
        .from("influencers")
        .select("created_at")
        .eq("created_by", user.id)
        .is("deleted_at", null)
        .eq("owner_type", "user_created")
        .order("created_at", { ascending: false })
        .limit(1)
        .single();

      // Fetch last campaign created_at
      const { data: lastCampaign } = await supabase
        .from("campaigns")
        .select("created_at")
        .eq("b2c_user_id", user.id)
        .eq("campaign_type", "B2C")
        .order("created_at", { ascending: false })
        .limit(1)
        .single();

      const inflCount = influencersCount ?? 0;
      const campCount = campaignsCount ?? 0;

      return {
        influencers_count: inflCount,
        campaigns_count: campCount,
        has_influencers: inflCount > 0,
        has_campaigns: campCount > 0,
        last_influencer_created_at: lastInfluencer?.created_at ?? null,
        last_campaign_created_at: lastCampaign?.created_at ?? null,
      };
    },
    enabled: isAuthenticated && !!user?.id,
    staleTime: 30000, // 30 seconds
  });
}

/**
 * Hook to fetch user's influencers list
 */
export function useUserInfluencersList() {
  const { user, isAuthenticated } = useCreatorAuth();

  return useQuery({
    queryKey: ["user-influencers-list", user?.id],
    queryFn: async (): Promise<UserInfluencer[]> => {
      if (!user?.id) return [];

      const { data, error } = await supabase
        .from("influencers")
        .select("id, name, handle, profile_photo_url, status, niche, created_at")
        .eq("created_by", user.id)
        .is("deleted_at", null)
        .eq("owner_type", "user_created")
        .order("created_at", { ascending: false });

      if (error) {
        console.error("Error fetching user influencers:", error);
        throw error;
      }

      return data || [];
    },
    enabled: isAuthenticated && !!user?.id,
  });
}

/**
 * Hook to fetch user's campaigns list
 */
export function useUserCampaignsList() {
  const { user, isAuthenticated } = useCreatorAuth();

  return useQuery({
    queryKey: ["user-campaigns-list", user?.id],
    queryFn: async (): Promise<UserCampaign[]> => {
      if (!user?.id) return [];

      const { data, error } = await supabase
        .from("campaigns")
        .select("id, name, status, brand_name, created_at, start_date, end_date")
        .eq("b2c_user_id", user.id)
        .eq("campaign_type", "B2C")
        .order("created_at", { ascending: false });

      if (error) {
        console.error("Error fetching user campaigns:", error);
        throw error;
      }

      return data || [];
    },
    enabled: isAuthenticated && !!user?.id,
  });
}
