import { useState, useMemo } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { CampaignCostSummary } from "./CampaignCostSummary";
import {
  calculateCampaignCost,
  getTierFromFollowers,
  InfluencerCostData,
  CampaignCostEstimate,
} from "@/lib/b2cCredits";
import { useCreditsBalance, useChargeCredits } from "@/hooks/useB2CCredits";
import { useSettings } from "@/hooks/useSettings";
import { toast } from "sonner";

interface Influencer {
  id: string;
  name: string;
  handle: string;
  niche: string;
}

interface SimulatedMetrics {
  influencer_id: string;
  follower_count_simulated: number;
  avg_reach_simulated: number;
  tier: string;
}

interface B2CCostConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  campaignName: string;
  campaignId?: string;
  selectedInfluencers: Influencer[];
  simulatedMetrics: SimulatedMetrics[];
  postsPerInfluencer: number;
  reelsPerInfluencer: number;
  storiesPerInfluencer: number;
  startDate?: string;
  endDate?: string;
  isRegeneration?: boolean;
  onConfirm: () => Promise<void>;
}

export function B2CCostConfirmDialog({
  open,
  onOpenChange,
  campaignName,
  campaignId,
  selectedInfluencers,
  simulatedMetrics,
  postsPerInfluencer,
  reelsPerInfluencer,
  storiesPerInfluencer,
  startDate,
  endDate,
  isRegeneration = false,
  onConfirm,
}: B2CCostConfirmDialogProps) {
  const [isProcessing, setIsProcessing] = useState(false);
  const { data: credits } = useCreditsBalance();
  const { data: settings } = useSettings();
  const chargeCredits = useChargeCredits();

  const isSandboxMode = settings?.b2c_sandbox_mode ?? false;
  const currentBalance = credits?.balance ?? 0;

  // Build influencer cost data from simulated metrics
  const influencerCostData: InfluencerCostData[] = useMemo(() => {
    return selectedInfluencers.map((inf) => {
      const metrics = simulatedMetrics.find((m) => m.influencer_id === inf.id);
      const followerCount = metrics?.follower_count_simulated ?? 5000;
      const estimatedReach = metrics?.avg_reach_simulated ?? Math.round(followerCount * 0.15);
      const tier = (metrics?.tier as any) ?? getTierFromFollowers(followerCount);

      return {
        influencerId: inf.id,
        influencerName: inf.name,
        tier,
        followerCount,
        estimatedReach,
      };
    });
  }, [selectedInfluencers, simulatedMetrics]);

  // Calculate cost estimate
  const costEstimate: CampaignCostEstimate = useMemo(() => {
    return calculateCampaignCost(
      influencerCostData,
      postsPerInfluencer,
      reelsPerInfluencer,
      storiesPerInfluencer,
      isRegeneration
    );
  }, [influencerCostData, postsPerInfluencer, reelsPerInfluencer, storiesPerInfluencer, isRegeneration]);

  const handleConfirm = async () => {
    if (currentBalance < costEstimate.totalCost) {
      toast.error("Créditos insuficientes");
      return;
    }

    setIsProcessing(true);

    try {
      // Charge credits
      await chargeCredits.mutateAsync({
        amount: costEstimate.totalCost,
        campaignId,
        campaignName,
        estimate: costEstimate,
      });

      // Execute the campaign action
      await onConfirm();

      onOpenChange(false);
    } catch (error) {
      console.error("Error processing campaign:", error);
      // Credits hook already shows error toast
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Confirmar Campanha B2C</DialogTitle>
        </DialogHeader>

        <CampaignCostSummary
          estimate={costEstimate}
          currentBalance={currentBalance}
          isSandboxMode={isSandboxMode}
          campaignName={campaignName}
          startDate={startDate}
          endDate={endDate}
          onConfirm={handleConfirm}
          onCancel={() => onOpenChange(false)}
          isLoading={isProcessing}
        />
      </DialogContent>
    </Dialog>
  );
}
