import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface Conversation {
  id: string;
  influencer_id: string;
  platform: string;
  sender_id: string;
  sender_username: string | null;
  message_text: string | null;
  message_type: string;
  direction: "inbound" | "outbound";
  ai_generated_reply: string | null;
  reply_sent: boolean;
  is_read: boolean;
  thread_id: string | null;
  metadata: any;
  created_at: string;
  updated_at: string;
}

export interface ThreadSummary {
  thread_id: string;
  sender_username: string;
  sender_id: string;
  platform: string;
  influencer_id: string;
  last_message: string;
  last_message_at: string;
  unread_count: number;
}

export function useConversations(influencerId?: string) {
  return useQuery({
    queryKey: ["conversations", influencerId],
    queryFn: async () => {
      let query = supabase
        .from("dm_conversations")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(200);

      if (influencerId) {
        query = query.eq("influencer_id", influencerId);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data as Conversation[];
    },
    staleTime: 30 * 1000,
    refetchInterval: 60 * 1000,
  });
}

export function useThreadMessages(threadId: string | null) {
  return useQuery({
    queryKey: ["thread-messages", threadId],
    queryFn: async () => {
      if (!threadId) return [];

      const { data, error } = await supabase
        .from("dm_conversations")
        .select("*")
        .eq("thread_id", threadId)
        .order("created_at", { ascending: true });

      if (error) throw error;
      return data as Conversation[];
    },
    enabled: !!threadId,
    staleTime: 10 * 1000,
    refetchInterval: 30 * 1000,
  });
}

export function useUnreadCount() {
  return useQuery({
    queryKey: ["unread-count"],
    queryFn: async () => {
      const { count, error } = await supabase
        .from("dm_conversations")
        .select("*", { count: "exact", head: true })
        .eq("direction", "inbound")
        .eq("is_read", false);

      if (error) throw error;
      return count || 0;
    },
    staleTime: 30 * 1000,
    refetchInterval: 60 * 1000,
  });
}

export function useSendReply() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      conversationId,
      influencerId,
      replyText,
    }: {
      conversationId: string;
      influencerId: string;
      replyText: string;
    }) => {
      const { data, error } = await supabase.functions.invoke("tiktok-messaging-reply", {
        body: { conversationId, influencerId, replyText },
      });
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["conversations"] });
      queryClient.invalidateQueries({ queryKey: ["thread-messages"] });
      queryClient.invalidateQueries({ queryKey: ["unread-count"] });
    },
  });
}

export function useMarkAsRead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (threadId: string) => {
      const { error } = await supabase
        .from("dm_conversations")
        .update({ is_read: true })
        .eq("thread_id", threadId)
        .eq("is_read", false);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["unread-count"] });
      queryClient.invalidateQueries({ queryKey: ["conversations"] });
    },
  });
}
