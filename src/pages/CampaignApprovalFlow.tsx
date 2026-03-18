import { useState, useEffect, useMemo } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { motion } from "framer-motion";
import { 
  ArrowLeft, CheckCircle, Loader2, Wallet, LogOut,
  Megaphone, ArrowRight, AlertTriangle
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useCreatorAuth } from "@/contexts/CreatorAuthContext";
import { useCampaign, useCampaignInfluencers } from "@/hooks/useCampaigns";
import { useSimMetrics } from "@/hooks/useRealtimeSimMetrics";
import { 
  useCampaignContentForApproval, 
  useFinalizeCampaignAdvertiserApproval,
  getCampaignDisplayStatus 
} from "@/hooks/useCampaignApproval";
import { 
  calculateCampaignCost, 
  formatCentsToBRL 
} from "@/hooks/useCampaignWallet";
import { CampaignContentReview } from "@/components/campaign/CampaignContentReview";
import { CampaignFinancialConfirmation } from "@/components/campaign/CampaignFinancialConfirmation";
import { toast } from "sonner";

type ApprovalStep = "review" | "financial" | "sent";

export default function CampaignApprovalFlow() {
  const { campaignId } = useParams<{ campaignId: string }>();
  const navigate = useNavigate();
  const { signOut, user } = useCreatorAuth();

  const { data: campaign, isLoading: campaignLoading } = useCampaign(campaignId);
  const { data: campaignInfluencers } = useCampaignInfluencers(campaignId);
  const { data: content, isLoading: contentLoading } = useCampaignContentForApproval(campaignId || null);
  const { data: simMetrics } = useSimMetrics();
  const finalizeApproval = useFinalizeCampaignAdvertiserApproval();

  const [currentStep, setCurrentStep] = useState<ApprovalStep>("review");

  // Determine initial step based on campaign status
  useEffect(() => {
    if (campaign) {
      const campaignWithStatus = campaign as any; // Type assertion for new fields
      const status = getCampaignDisplayStatus(campaignWithStatus);
      if (status.status === "pending_influencer" || status.status === "active") {
        setCurrentStep("sent");
      } else if (campaignWithStatus.advertiser_approval_status === "approved") {
        setCurrentStep("financial");
      }
    }
  }, [campaign]);

  // Calculate cost based on influencers
  const costSummary = useMemo(() => {
    if (!campaignInfluencers || !simMetrics) {
      return { totalCostCents: 0, reservedCents: 0, chargedCents: 0, estimates: [] };
    }

    const influencersWithMetrics = campaignInfluencers.map(ci => {
      const metrics = simMetrics.find(m => m.influencer_id === ci.influencer_id);
      return {
        id: ci.influencer_id,
        name: ci.influencer?.name || "Influenciador",
        followers: metrics?.followers_count || 10000,
        tier: metrics?.tier || "micro",
      };
    });

    return calculateCampaignCost(
      influencersWithMetrics,
      campaign?.posts_per_influencer || 1,
      campaign?.reels_per_influencer || 0,
      campaign?.stories_per_influencer || 0
    );
  }, [campaignInfluencers, simMetrics, campaign]);

  const handleContentApproved = () => {
    // All content reviewed, move to financial step
    setCurrentStep("financial");
  };

  const handleFinalizeAndSend = async () => {
    if (!campaignId) return;

    try {
      await finalizeApproval.mutateAsync({ campaignId });
      setCurrentStep("sent");
    } catch (error) {
      // Error handled by mutation
    }
  };

  const isLoading = campaignLoading || contentLoading;

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!campaign) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Card className="max-w-md">
          <CardContent className="p-6 text-center">
            <AlertTriangle className="h-12 w-12 text-destructive mx-auto mb-4" />
            <h2 className="text-xl font-semibold mb-2">Campanha não encontrada</h2>
            <p className="text-muted-foreground mb-4">
              Verifique se você tem acesso a esta campanha.
            </p>
            <Button onClick={() => navigate("/account")}>
              Voltar para Minha Conta
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const steps = [
    { id: "review", label: "Revisar Conteúdo", icon: CheckCircle },
    { id: "financial", label: "Confirmação", icon: Wallet },
    { id: "sent", label: "Enviado", icon: Megaphone },
  ];

  const stepIndex = steps.findIndex(s => s.id === currentStep);
  const progressPercent = ((stepIndex + 1) / steps.length) * 100;

  return (
    <>
      <Helmet>
        <title>Aprovar Campanha | {campaign.name}</title>
      </Helmet>

      <div className="min-h-screen bg-background">
        {/* Header */}
        <header className="border-b">
          <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between">
            <Link 
              to="/account" 
              className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors"
            >
              <ArrowLeft className="h-4 w-4" />
              Voltar
            </Link>
            <div className="text-center">
              <h1 className="font-semibold">{campaign.name}</h1>
              <p className="text-xs text-muted-foreground">Aprovação de Campanha</p>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={async () => {
                await signOut();
                navigate("/ads");
              }}
              className="text-muted-foreground hover:text-foreground"
            >
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </header>

        {/* Progress Steps */}
        <div className="max-w-4xl mx-auto px-4 py-6">
          <div className="flex items-center gap-4 mb-2">
            {steps.map((step, i) => {
              const StepIcon = step.icon;
              const isCompleted = i < stepIndex;
              const isCurrent = i === stepIndex;

              return (
                <div key={step.id} className="flex items-center gap-2">
                  <div className={`h-8 w-8 rounded-full flex items-center justify-center text-sm font-medium ${
                    isCompleted ? 'bg-primary text-primary-foreground' :
                    isCurrent ? 'bg-primary text-primary-foreground' :
                    'bg-muted text-muted-foreground'
                  }`}>
                    {isCompleted ? <CheckCircle className="h-4 w-4" /> : <StepIcon className="h-4 w-4" />}
                  </div>
                  <span className={`text-sm hidden sm:block ${isCurrent ? 'font-medium' : 'text-muted-foreground'}`}>
                    {step.label}
                  </span>
                  {i < steps.length - 1 && <div className="w-8 sm:w-12 h-0.5 bg-border" />}
                </div>
              );
            })}
          </div>
          <Progress value={progressPercent} className="h-1" />
        </div>

        {/* Content */}
        <main className="max-w-4xl mx-auto px-4 pb-12">
          {currentStep === "review" && content && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
            >
              <CampaignContentReview
                content={content}
                isLoading={contentLoading}
                onAllApproved={handleContentApproved}
              />

              {/* Show button to proceed if all content is reviewed */}
              {content.length > 0 && content.every(c => 
                c.advertiser_approval_status === "approved" || 
                c.advertiser_approval_status === "discarded"
              ) && content.some(c => c.advertiser_approval_status === "approved") && (
                <div className="mt-6 flex justify-end">
                  <Button onClick={() => setCurrentStep("financial")}>
                    Próximo: Confirmação Financeira
                    <ArrowRight className="h-4 w-4 ml-2" />
                  </Button>
                </div>
              )}
            </motion.div>
          )}

          {currentStep === "financial" && campaignId && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
            >
              <CampaignFinancialConfirmation
                campaignId={campaignId}
                costSummary={costSummary}
                onConfirm={handleFinalizeAndSend}
                onBack={() => setCurrentStep("review")}
                isConfirming={finalizeApproval.isPending}
              />
            </motion.div>
          )}

          {currentStep === "sent" && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
            >
              <Card>
                <CardContent className="py-12 text-center">
                  <div className="w-16 h-16 rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center mx-auto mb-6">
                    <CheckCircle className="h-8 w-8 text-green-600" />
                  </div>
                  <h2 className="text-2xl font-bold mb-2">Campanha Enviada!</h2>
                  <p className="text-muted-foreground mb-6 max-w-md mx-auto">
                    Sua campanha foi enviada para aprovação do influenciador.
                    Você será notificado quando houver uma resposta.
                  </p>

                  <Alert className="max-w-md mx-auto mb-6">
                    <Wallet className="h-4 w-4" />
                    <AlertDescription>
                      O valor de <strong>{formatCentsToBRL(costSummary.totalCostCents)}</strong> foi 
                      reservado da sua carteira. A cobrança final só ocorre após aprovação do influenciador.
                    </AlertDescription>
                  </Alert>

                  <div className="flex flex-col sm:flex-row gap-3 justify-center">
                    <Button variant="outline" onClick={() => navigate("/ads/campanhas")}>
                      Ver Minhas Campanhas
                    </Button>
                    <Button onClick={() => navigate("/ads/campaign")}>
                      Criar Nova Campanha
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          )}
        </main>
      </div>
    </>
  );
}
