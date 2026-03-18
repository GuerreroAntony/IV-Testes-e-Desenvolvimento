import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export interface PlatformConnection {
  id: string;
  influencer_id: string;
  platform: "instagram" | "youtube" | "tiktok";
  platform_user_id: string | null;
  platform_username: string | null;
  channel_name: string | null;
  access_token: string | null;
  refresh_token: string | null;
  token_expires_at: string | null;
  is_connected: boolean;
  is_enabled: boolean;
  last_sync_at: string | null;
  last_error: string | null;
  connection_metadata: Record<string, any>;
  created_at: string;
  updated_at: string;
}

export function usePlatformConnections(influencerId: string) {
  return useQuery({
    queryKey: ["platform-connections", influencerId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("platform_connections")
        .select("*")
        .eq("influencer_id", influencerId)
        .order("platform");

      if (error) throw error;
      return data as PlatformConnection[];
    },
    enabled: !!influencerId,
  });
}

export function usePlatformConnection(influencerId: string, platform: string) {
  return useQuery({
    queryKey: ["platform-connection", influencerId, platform],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("platform_connections")
        .select("*")
        .eq("influencer_id", influencerId)
        .eq("platform", platform)
        .maybeSingle();

      if (error) throw error;
      return data as PlatformConnection | null;
    },
    enabled: !!influencerId && !!platform,
  });
}

export function useCreatePlatformConnection() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (connection: Partial<PlatformConnection> & { influencer_id: string; platform: string }) => {
      const { data, error } = await supabase
        .from("platform_connections")
        .upsert({
          ...connection,
          updated_at: new Date().toISOString(),
        }, {
          onConflict: "influencer_id,platform",
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["platform-connections", variables.influencer_id] });
      queryClient.invalidateQueries({ queryKey: ["platform-connection", variables.influencer_id, variables.platform] });
    },
  });
}

export function useTogglePlatformEnabled() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, isEnabled }: { id: string; isEnabled: boolean }) => {
      const { error } = await supabase
        .from("platform_connections")
        .update({ is_enabled: isEnabled, updated_at: new Date().toISOString() })
        .eq("id", id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["platform-connections"] });
      queryClient.invalidateQueries({ queryKey: ["platform-connection"] });
      toast.success("Platform status updated");
    },
    onError: (error) => {
      toast.error("Failed to update platform status");
      console.error(error);
    },
  });
}

export function useDisconnectPlatform() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (connectionId: string) => {
      const { error } = await supabase
        .from("platform_connections")
        .update({
          is_connected: false,
          is_enabled: false,
          access_token: null,
          refresh_token: null,
          last_error: "Disconnected by user",
          updated_at: new Date().toISOString(),
        })
        .eq("id", connectionId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["platform-connections"] });
      queryClient.invalidateQueries({ queryKey: ["platform-connection"] });
      toast.success("Platform disconnected");
    },
    onError: (error) => {
      toast.error("Failed to disconnect platform");
      console.error(error);
    },
  });
}
