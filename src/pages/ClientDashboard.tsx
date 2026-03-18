import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useBrandClientAuth } from "@/contexts/BrandClientAuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { useClientFeatureFlags } from "@/hooks/useClientFeatureFlags";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { ClientPortalHeader } from "@/components/client/ClientPortalHeader";
import { CampaignContentTab } from "@/components/client/CampaignContentTab";
import { ClientOnboardingCard } from "@/components/client/ClientOnboardingCard";
import { useClientOnboardingStatus } from "@/hooks/useClientOnboardingStatus";
import { InfluencerSummaryCard, NoInfluencerCard } from "@/components/client/InfluencerSummaryCard";
import { ClientContentDetailModal } from "@/components/client/ClientContentDetailModal";
import { InfluencerHeroBanner } from "@/components/client/InfluencerHeroBanner";
import { ContentCardGrid, normalizeContentItem, NormalizedContentItem } from "@/components/client/ContentCardGrid";
import { ContentFilters, ContentFormat, DatePreset, getDateRangeFromPreset, matchesFormatFilter, matchesDateFilter } from "@/components/client/ContentFilters";
import { ContentDeliveryCard } from "@/components/client/ContentDeliveryCard";
import { AgencyPromoBanner } from "@/components/client/AgencyPromoBanner";
import { useSubscriptionStatusCheck, isGenerationBlocked } from "@/hooks/useSubscriptionStatus";
import { useInfluencerContentBalances, useInfluencerSubscriptionWithFallback } from "@/hooks/useInfluencerContentBalances";
import { displayHandle } from "@/lib/handleUtils";
import { 
  Image as ImageIcon, 
  Video,
  AlertCircle,
  FileSignature,
  Info,
} from "lucide-react";
import { format } from "date-fns";
import { useContractSignatureGate } from "@/hooks/useContractSignatureGate";

export default function ClientDashboard() {
  const navigate = useNavigate();
  const { 
    brandClient, 
    subscription, 
    daysRemaining, 
    creditBalance, 
    signOut,
    isLoading: authLoading,
    refetch
  } = useBrandClientAuth();

  const [selectedContent, setSelectedContent] = useState<NormalizedContentItem | null>(null);
  const [selectedInfluencerId, setSelectedInfluencerId] = useState<string | null>(null);
  
  // Filter state for editorial content
  const [selectedFormat, setSelectedFormat] = useState<ContentFormat>('all');
  const [datePreset, setDatePreset] = useState<DatePreset>('all');
  const [customDateRange, setCustomDateRange] = useState<{ start: Date | null; end: Date | null }>({ start: null, end: null });

  // Contract signature gate (new modules only)
  const { isGated: contractGated, hasSentContract } = useContractSignatureGate();

  // Onboarding status for the 4-step flow
  const onboardingStatus = useClientOnboardingStatus(brandClient?.id, subscription);

  // Check feature flags for this brand client (canonical with fallback)
  const { data: featureFlags } = useClientFeatureFlags(brandClient?.id);

  const contractsFeatureEnabled = featureFlags?.feature_contracts ?? false;
  const briefsFeatureEnabled = featureFlags?.feature_briefs ?? false;
  const creativeBankEnabled = featureFlags?.feature_creative_bank ?? false;
  const brandGuideEnabled = featureFlags?.feature_brand_guide ?? false;
  const agencyEnabled = true; // Agency module is always ON

  // Check and update subscription status on load
  useSubscriptionStatusCheck(
    subscription?.id,
    subscription?.cycle_end,
    subscription?.status,
    () => refetch()
  );

  // Fetch ALL influencers linked to this brand client via N:N junction table
  const { data: influencers, isLoading: influencersLoading } = useQuery({
    queryKey: ["brand-client-influencers", brandClient?.id],
    queryFn: async () => {
      if (!brandClient?.id) return [];
      // Query via influencer_clients junction table (N:N model)
      const { data: links } = await supabase
        .from("influencer_clients")
        .select("influencer_id")
        .eq("client_id", brandClient.id);
      const ids = (links || []).map((l: any) => l.influencer_id);
      if (ids.length === 0) return [];
      const { data } = await supabase
        .from("influencers")
        .select("id, name, handle, profile_photo_url, niche, language, allow_collabs, is_available_for_campaigns, created_at")
        .in("id", ids)
        .order("created_at", { ascending: true });
      return data || [];
    },
    enabled: !!brandClient?.id,
  });

  // Auto-select first influencer when loaded, or when influencers change
  useEffect(() => {
    if (influencers && influencers.length > 0 && !selectedInfluencerId) {
      setSelectedInfluencerId(influencers[0].id);
    }
  }, [influencers, selectedInfluencerId]);

  // Get selected influencer object
  const selectedInfluencer = influencers?.find(i => i.id === selectedInfluencerId) || null;

  // Fetch persona for the selected influencer
  const { data: persona } = useQuery({
    queryKey: ["brand-client-persona", selectedInfluencerId],
    queryFn: async () => {
      if (!selectedInfluencerId) return null;
      const { data } = await supabase
        .from("personas")
        .select("*")
        .eq("influencer_id", selectedInfluencerId)
        .maybeSingle();
      return data;
    },
    enabled: !!selectedInfluencerId,
  });

  // Get content balances for selected influencer (with fallback to brand credits)
  const { 
    data: influencerBalance, 
    isFallback: isBalanceFallback 
  } = useInfluencerContentBalances(selectedInfluencerId, brandClient?.id);

  // Get subscription for selected influencer (with fallback to brand subscription)
  const { data: influencerSubscription } = useInfluencerSubscriptionWithFallback(
    selectedInfluencerId,
    brandClient?.id
  );

  // Fetch ONLY EDITORIAL content for this influencer (exclude campaign content)
  // REGRA: campaign_id IS NULL = conteúdo editorial da Fábrica de Conteúdo
  const { data: contents, isLoading: contentsLoading } = useQuery({
    queryKey: ["brand-client-contents", selectedInfluencerId],
    queryFn: async () => {
      if (!selectedInfluencerId) return [];
      const { data } = await supabase
        .from("content_items")
        .select("*")
        .eq("influencer_id", selectedInfluencerId)
        .is("campaign_id", null) // CRÍTICO: Apenas conteúdo editorial, sem campanha
        .in("status", ["Draft", "Approved", "Published", "Scheduled"])
        .order("created_at", { ascending: false })
        .limit(100);
      return data || [];
    },
    enabled: !!selectedInfluencerId,
    // Poll every 10s to catch video generation status changes
    refetchInterval: (query) => {
      const items = query.state.data as any[] | undefined;
      const hasGenerating = items?.some(i => i.video_status === 'Generating');
      return hasGenerating ? 10_000 : false;
    },
  });

  // Normalize and filter editorial contents
  const normalizedContents = useMemo(() => {
    if (!contents) return [];
    
    const dateRange = getDateRangeFromPreset(datePreset, customDateRange);
    
    return contents
      .map(normalizeContentItem)
      .filter(item => {
        if (!matchesFormatFilter(item._raw, selectedFormat)) return false;
        if (!matchesDateFilter(item.created_at, dateRange)) return false;
        return true;
      });
  }, [contents, selectedFormat, datePreset, customDateRange]);


  const isLoading = authLoading || influencersLoading;

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background">
        <div className="container max-w-6xl mx-auto py-8 px-4">
          <Skeleton className="h-12 w-48 mb-8" />
          <div className="grid gap-6 md:grid-cols-3">
            <Skeleton className="h-40" />
            <Skeleton className="h-40" />
            <Skeleton className="h-40" />
          </div>
        </div>
      </div>
    );
  }

  const subscriptionStatus = subscription?.status || 'active';
  const isBlocked = isGenerationBlocked(subscriptionStatus, daysRemaining);

  // Get plan frequency from subscription
  const planFrequency = subscription?.plan_code 
    ? subscription.plan_code.includes('_') 
      ? subscription.plan_code.split('_')[1] 
      : subscription.plan_code
    : null;

  // hasMultipleInfluencers no longer needed — banner handles all cases

  return (
    <div className="min-h-screen bg-background">
      {/* Standard Portal Header */}
      <ClientPortalHeader />

      <main className="container max-w-6xl mx-auto py-8 px-4 space-y-8">
        {/* Warning Banner for blocked accounts */}
        {isBlocked && (
          <Card className="border-destructive bg-destructive/5">
            <CardContent className="flex items-center gap-4 py-4">
              <AlertCircle className="h-6 w-6 text-destructive flex-shrink-0" />
              <div>
                <p className="font-medium text-destructive">
                  {subscriptionStatus === 'suspended' 
                    ? "Sua assinatura está suspensa" 
                    : "Sua assinatura está em período de carência"}
                </p>
                <p className="text-sm text-muted-foreground">
                  Entre em contato para regularizar e voltar a gerar conteúdos.
                </p>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Contract Signature Required Banner */}
        {contractGated && hasSentContract && (
          <Card className="border-primary/50 bg-primary/5">
            <CardContent className="flex items-center gap-4 py-4">
              <FileSignature className="h-6 w-6 text-primary flex-shrink-0" />
              <div className="flex-1">
                <p className="font-medium text-primary">Contrato pendente de assinatura</p>
                <p className="text-sm text-muted-foreground">
                  Assine o contrato para liberar todos os módulos contratados.
                </p>
              </div>
              <Button size="sm" onClick={() => navigate("/client/contract")}>
                <FileSignature className="h-4 w-4 mr-1" />
                Assinar
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Disabled Modules Notice — only when ALL new modules are OFF */}
        {featureFlags && !agencyEnabled && !creativeBankEnabled && !brandGuideEnabled && !briefsFeatureEnabled && !contractsFeatureEnabled && (
          <div className="flex items-center gap-3 px-4 py-3 rounded-lg border border-border bg-muted/50 text-sm text-muted-foreground">
            <Info className="h-4 w-4 flex-shrink-0" />
            <span>Alguns módulos estão desativados para sua conta. Fale com o administrador para habilitá-los.</span>
          </div>
        )}

        {/* Agency Promo Banner */}
        {agencyEnabled && <AgencyPromoBanner />}

        {/* Cinematic Influencer Banner (always shown when influencers exist) */}
        {influencers && influencers.length > 0 && (
          <InfluencerHeroBanner
            influencers={influencers}
            selectedInfluencerId={selectedInfluencerId}
            onSelectInfluencer={setSelectedInfluencerId}
          />
        )}

        {/* Plan & Onboarding Row */}
        <div className="grid gap-6 md:grid-cols-2">
          {/* Onboarding / Account Card */}
          <ClientOnboardingCard
            onboarding={onboardingStatus}
            brandClientId={brandClient?.id || ""}
            subscriptionDisplay={(() => {
              const sub = influencerSubscription || subscription;
              if (!sub) return null;
              const plan = (sub as any).brand_plans;
              return {
                id: sub.id,
                plan_name: plan?.name || subscription?.plan_name || "Sem plano",
                plan_code: plan?.code || subscription?.plan_code,
                status: (sub.status as "active" | "grace" | "suspended") || "active",
                cycle_start: sub.cycle_start,
                cycle_end: sub.cycle_end,
                monthly_price: (sub as any).agreed_monthly_price ?? plan?.monthly_price_brl ?? subscription?.monthly_price,
                is_legacy: (sub as any).is_legacy ?? subscription?.is_legacy,
              };
            })()}
            daysRemaining={daysRemaining}
          />

          {/* Conteúdos Deste Ciclo */}
          <ContentDeliveryCard
            balance={{
              static_post: influencerBalance?.static_post ?? creditBalance.static_post,
              story: influencerBalance?.story ?? 0,
              video: influencerBalance?.video ?? creditBalance.video,
              internal_asset: influencerBalance?.internal_asset ?? creditBalance.internal_asset,
            }}
            planLimits={(() => {
              const plan = influencerSubscription?.brand_plans;
              if (plan) {
                return {
                  static_posts: (plan as any).included_static_posts || 0,
                  stories: (plan as any).monthly_stories || 0,
                  videos: (plan as any).included_videos || 0,
                  internal_assets: (plan as any).included_internal_campaign_assets || 0,
                };
              }
              if (subscription?.plan_name) {
                return {
                  static_posts: subscription.included_static_posts || 0,
                  stories: subscription.monthly_stories || 0,
                  videos: subscription.included_videos || 0,
                  internal_assets: subscription.included_internal_assets || 0,
                };
              }
              return null;
            })()}
            planName={influencerSubscription?.brand_plans?.name || subscription?.plan_name}
          />
        </div>

        {/* Influencer Card - Using new component */}
        {selectedInfluencer ? (
          <InfluencerSummaryCard
            influencer={selectedInfluencer}
            persona={persona}
            planFrequency={planFrequency}
            revenueSharePercent={subscription?.revenue_share_percent}
          />
        ) : influencers && influencers.length === 0 ? (
          <NoInfluencerCard />
        ) : null}

        {/* Tabs for Content & Campaigns */}
        {selectedInfluencer && (
          <Tabs defaultValue="contents" className="space-y-6">
            <TabsList>
              <TabsTrigger value="contents">Conteúdos</TabsTrigger>
              <TabsTrigger value="campaigns">Campanhas</TabsTrigger>
            </TabsList>

            {/* Contents Tab - APENAS CONTEÚDO EDITORIAL */}
            <TabsContent value="contents" className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h3 className="text-lg font-medium">Biblioteca de Conteúdos</h3>
                  <p className="text-sm text-muted-foreground">
                    Conteúdos editoriais gerados pela Fábrica de Conteúdo
                  </p>
                </div>
              </div>

              {/* Filters */}
              <ContentFilters
                selectedFormat={selectedFormat}
                onFormatChange={setSelectedFormat}
                datePreset={datePreset}
                onDatePresetChange={setDatePreset}
                customDateRange={customDateRange}
                onCustomDateChange={setCustomDateRange}
              />

              {/* Content Grid */}
              <ContentCardGrid
                items={normalizedContents}
                onCardClick={(item) => setSelectedContent(item)}
                isLoading={contentsLoading}
                emptyIcon={<ImageIcon className="h-12 w-12 text-muted-foreground mb-4" />}
                emptyTitle="Nenhum conteúdo editorial"
                emptyDescription="Os conteúdos gerados pela Fábrica de Conteúdo aparecerão aqui"
              />
            </TabsContent>

            {/* Campaigns Tab - APENAS CAMPANHAS com grid de cards */}
            <TabsContent value="campaigns" className="space-y-4">
              <CampaignContentTab 
                brandClientId={brandClient?.id}
                influencerId={selectedInfluencerId}
                isBlocked={isBlocked}
                creditBalance={{
                  static_post: influencerBalance?.static_post ?? creditBalance.static_post,
                  video: influencerBalance?.video ?? creditBalance.video,
                  internal_asset: influencerBalance?.internal_asset ?? creditBalance.internal_asset,
                }}
                navigate={navigate}
                influencer={selectedInfluencer ? {
                  name: selectedInfluencer.name,
                  handle: selectedInfluencer.handle,
                  profile_photo_url: selectedInfluencer.profile_photo_url,
                } : null}
                brandClient={brandClient ? { name: brandClient.name } : null}
              />
            </TabsContent>
          </Tabs>
        )}
      </main>

      {/* Content Detail Modal */}
      <ClientContentDetailModal
        content={selectedContent?._raw || null}
        onClose={() => setSelectedContent(null)}
        influencer={selectedInfluencer ? {
          name: selectedInfluencer.name,
          handle: selectedInfluencer.handle,
          profile_photo_url: selectedInfluencer.profile_photo_url,
        } : null}
        brandClient={brandClient ? { name: brandClient.name } : null}
      />
    </div>
  );
}
