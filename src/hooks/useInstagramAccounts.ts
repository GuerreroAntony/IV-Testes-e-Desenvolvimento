import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export interface InstagramAccount {
  id: string;
  influencer_id: string;
  ig_user_id: string;
  ig_username: string | null;
  access_token: string;
  token_expires_at: string | null;
  is_connected: boolean;
  created_at: string;
  updated_at: string;
}

export const useInstagramAccount = (influencerId: string) => {
  return useQuery({
    queryKey: ["instagram-account", influencerId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("instagram_accounts")
        .select("*")
        .eq("influencer_id", influencerId)
        .maybeSingle();

      if (error) throw error;
      return data as InstagramAccount | null;
    },
    enabled: !!influencerId,
  });
};

export const useDisconnectInstagram = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (influencerId: string) => {
      const { error } = await supabase
        .from("instagram_accounts")
        .delete()
        .eq("influencer_id", influencerId);

      if (error) throw error;
    },
    onSuccess: (_, influencerId) => {
      queryClient.invalidateQueries({ queryKey: ["instagram-account", influencerId] });
      toast.success("Instagram disconnected");
    },
    onError: (error) => {
      toast.error(`Failed to disconnect: ${error.message}`);
    },
  });
};
