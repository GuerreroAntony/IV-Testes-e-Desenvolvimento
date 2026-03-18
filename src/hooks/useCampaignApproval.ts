import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCreatorAuth } from "@/contexts/CreatorAuthContext";
import { toast } from "sonner";

export type CampaignApprovalStatus = 
  | 'draft'           // Em criação
  | 'pending_advertiser' // Aguardando aprovação do dono
  | 'pending_influencer' // Aguardando aprovação do influenciador
  | 'active'          // Ativa (ambos aprovaram)
  | 'rejected'        // Recusada
  | 'completed';      // Concluída

export interface ContentApproval {
  id: string;
  influencer_id: string;
  influencer_name: string;
  topic: string | null;
  caption_v1: string | null;
  visual_asset_url: string | null;
  visual_status: string | null;
  advertiser_approval_status: string;
  text_revision_count: number;
  is_watermarked: boolean;
  type: string;
}

// Hook to get campaign content for approval
export function useCampaignContentForApproval(campaignId: string | null) {
  return useQuery({
    queryKey: ["campaign-content-approval", campaignId],
    queryFn: async () => {
      if (!campaignId) return [];

      const { data, error } = await supabase
        .from("content_items")
        .select(`
          id,
          influencer_id,
          topic,
          caption_v1,
          visual_asset_url,
          visual_status,
          advertiser_approval_status,
          text_revision_count,
          is_watermarked,
          type,
          influencers!inner (name)
        `)
        .eq("campaign_id", campaignId)
        .order("created_at", { ascending: true });

      if (error) throw error;

      return (data || []).map((item: any) => ({
        id: item.id,
        influencer_id: item.influencer_id,
        influencer_name: item.influencers?.name || 'Influenciador',
        topic: item.topic,
        caption_v1: item.caption_v1,
        visual_asset_url: item.visual_asset_url,
        visual_status: item.visual_status,
        advertiser_approval_status: item.advertiser_approval_status || 'pending',
        text_revision_count: item.text_revision_count || 0,
        is_watermarked: item.is_watermarked !== false,
        type: item.type,
      })) as ContentApproval[];
    },
    enabled: !!campaignId,
    refetchInterval: 5000, // Poll for image updates
  });
}

// Hook for advertiser to approve individual content
export function useApproveContent() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ contentId }: { contentId: string }) => {
      const { error } = await supabase
        .from("content_items")
        .update({
          advertiser_approval_status: "approved",
          advertiser_approved_at: new Date().toISOString(),
        })
        .eq("id", contentId);

      if (error) throw error;
      return { approved: true };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["campaign-content-approval"] });
    },
  });
}

// Hook for advertiser to request text revision
export function useRequestTextRevision() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ 
      contentId, 
      revisionNotes 
    }: { 
      contentId: string; 
      revisionNotes: string;
    }) => {
      // Get current revision count
      const { data: content, error: fetchError } = await supabase
        .from("content_items")
        .select("text_revision_count")
        .eq("id", contentId)
        .single();

      if (fetchError) throw fetchError;

      const currentCount = content?.text_revision_count || 0;
      if (currentCount >= 2) {
        throw new Error("Limite de 2 revisões atingido. Aprove ou descarte o conteúdo.");
      }

      // Update content with revision request
      const { error } = await supabase
        .from("content_items")
        .update({
          advertiser_approval_status: "revision_requested",
          text_revision_count: currentCount + 1,
          text_revision_notes: revisionNotes,
        })
        .eq("id", contentId);

      if (error) throw error;

      // Trigger text regeneration (keeping image)
      await supabase.functions.invoke("regenerate-texts-batch", {
        body: { contentIds: [contentId], revisionNotes }
      });

      return { requested: true, newCount: currentCount + 1 };
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["campaign-content-approval"] });
      toast.success(`Revisão solicitada (${data.newCount}/2)`);
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });
}

// Hook for advertiser to discard content
export function useDiscardContent() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ contentId }: { contentId: string }) => {
      const { error } = await supabase
        .from("content_items")
        .update({
          advertiser_approval_status: "discarded",
          status: "Failed",
        })
        .eq("id", contentId);

      if (error) throw error;
      return { discarded: true };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["campaign-content-approval"] });
      toast.info("Conteúdo descartado");
    },
  });
}

// Hook for advertiser to finalize their approval
export function useFinalizeCampaignAdvertiserApproval() {
  const queryClient = useQueryClient();
  const { user } = useCreatorAuth();

  return useMutation({
    mutationFn: async ({ campaignId }: { campaignId: string }) => {
      // Check if all content is approved or discarded
      const { data: content, error: fetchError } = await supabase
        .from("content_items")
        .select("id, advertiser_approval_status")
        .eq("campaign_id", campaignId);

      if (fetchError) throw fetchError;

      const pendingContent = content?.filter(
        c => c.advertiser_approval_status !== "approved" && c.advertiser_approval_status !== "discarded"
      );

      if (pendingContent && pendingContent.length > 0) {
        throw new Error(`${pendingContent.length} conteúdo(s) ainda precisam ser aprovados ou descartados`);
      }

      const approvedContent = content?.filter(c => c.advertiser_approval_status === "approved");
      if (!approvedContent || approvedContent.length === 0) {
        throw new Error("Pelo menos um conteúdo deve ser aprovado");
      }

      // Update campaign status
      const { error } = await supabase
        .from("campaigns")
        .update({
          advertiser_approval_status: "approved",
          advertiser_approved_at: new Date().toISOString(),
          status: "Draft", // Still draft until influencer approves
        })
        .eq("id", campaignId);

      if (error) throw error;

      // Update campaign_influencers
      await supabase
        .from("campaign_influencers")
        .update({
          advertiser_approval_status: "approved",
          advertiser_approved_at: new Date().toISOString(),
          owner_approval_status: "pending", // Now waiting for influencer
        })
        .eq("campaign_id", campaignId);

      return { approvedCount: approvedContent.length };
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["campaign-content-approval"] });
      queryClient.invalidateQueries({ queryKey: ["campaign"] });
      toast.success(`${data.approvedCount} conteúdo(s) aprovado(s). Aguardando aprovação do influenciador.`);
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });
}

// Hook for influencer owner to approve campaign
export function useInfluencerApproveCampaign() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ 
      campaignId, 
      campaignInfluencerId 
    }: { 
      campaignId: string;
      campaignInfluencerId: string;
    }) => {
      // Update campaign_influencers
      const { error: ciError } = await supabase
        .from("campaign_influencers")
        .update({
          owner_approval_status: "approved",
          owner_approved_at: new Date().toISOString(),
          status: "approved",
        })
        .eq("id", campaignInfluencerId);

      if (ciError) throw ciError;

      // Check if all influencers have approved
      const { data: allCIs } = await supabase
        .from("campaign_influencers")
        .select("owner_approval_status")
        .eq("campaign_id", campaignId);

      const allApproved = allCIs?.every(ci => ci.owner_approval_status === "approved");

      if (allApproved) {
        // Update campaign to Active
        await supabase
          .from("campaigns")
          .update({
            influencer_approval_status: "approved",
            influencer_approved_at: new Date().toISOString(),
            status: "Active",
          })
          .eq("id", campaignId);

        // Remove watermarks from approved content
        await supabase
          .from("content_items")
          .update({ is_watermarked: false })
          .eq("campaign_id", campaignId)
          .eq("advertiser_approval_status", "approved");
      }

      return { campaignActive: allApproved };
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["pending-campaigns-for-approval"] });
      queryClient.invalidateQueries({ queryKey: ["campaign"] });
      if (data.campaignActive) {
        toast.success("Campanha ativada! Conteúdo liberado para publicação.");
      } else {
        toast.success("Campanha aprovada para este influenciador.");
      }
    },
    onError: (error: Error) => {
      toast.error(error.message || "Erro ao aprovar campanha");
    },
  });
}

// Hook for influencer owner to reject campaign
export function useInfluencerRejectCampaign() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ 
      campaignId,
      campaignInfluencerId,
      reason 
    }: { 
      campaignId: string;
      campaignInfluencerId: string;
      reason?: string;
    }) => {
      // Update campaign_influencers
      const { error: ciError } = await supabase
        .from("campaign_influencers")
        .update({
          owner_approval_status: "rejected",
          owner_rejected_at: new Date().toISOString(),
          rejection_reason: reason || null,
          status: "rejected",
        })
        .eq("id", campaignInfluencerId);

      if (ciError) throw ciError;

      // Update campaign
      await supabase
        .from("campaigns")
        .update({
          influencer_approval_status: "rejected",
          influencer_rejected_at: new Date().toISOString(),
          influencer_rejection_reason: reason || null,
          status: "Paused",
        })
        .eq("id", campaignId);

      return { rejected: true };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["pending-campaigns-for-approval"] });
      queryClient.invalidateQueries({ queryKey: ["campaign"] });
      toast.info("Campanha rejeitada");
    },
    onError: (error: Error) => {
      toast.error(error.message || "Erro ao aprovar campanha");
    },
  });
}

// Hook to get user's campaigns with status
export function useUserCampaigns() {
  const { user } = useCreatorAuth();

  return useQuery({
    queryKey: ["user-campaigns", user?.id],
    queryFn: async () => {
      if (!user?.id) return [];

      const { data, error } = await supabase
        .from("campaigns")
        .select(`
          id,
          name,
          status,
          advertiser_approval_status,
          influencer_approval_status,
          total_cost_cents,
          reserved_cost_cents,
          charged_cost_cents,
          created_at,
          start_date,
          end_date,
          campaign_influencers (
            id,
            influencer_id,
            status,
            owner_approval_status,
            influencers (
              name,
              handle,
              profile_photo_url
            )
          )
        `)
        .eq("b2c_user_id", user.id)
        .eq("campaign_type", "B2C")
        .order("created_at", { ascending: false });

      if (error) throw error;

      return data || [];
    },
    enabled: !!user?.id,
  });
}

// Helper to get display status
export function getCampaignDisplayStatus(campaign: any): {
  status: CampaignApprovalStatus;
  label: string;
  color: string;
} {
  if (campaign.status === "Active") {
    return { status: "active", label: "Ativa", color: "bg-green-500" };
  }
  if (campaign.status === "Completed") {
    return { status: "completed", label: "Concluída", color: "bg-blue-500" };
  }
  if (campaign.influencer_approval_status === "rejected") {
    return { status: "rejected", label: "Recusada", color: "bg-red-500" };
  }
  if (campaign.advertiser_approval_status === "approved") {
    return { status: "pending_influencer", label: "Aguardando Influenciador", color: "bg-yellow-500" };
  }
  if (campaign.advertiser_approval_status === "pending" && campaign.status === "Draft") {
    return { status: "pending_advertiser", label: "Aguardando sua Aprovação", color: "bg-orange-500" };
  }
  return { status: "draft", label: "Em Criação", color: "bg-gray-500" };
}
