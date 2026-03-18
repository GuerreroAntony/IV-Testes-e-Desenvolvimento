import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { 
  Palette, 
  AlertCircle, 
  Download, 
  Copy, 
  Check,
  Image as ImageIcon,
  Calendar,
  ChevronRight,
  FileCheck,
  Sparkles,
  X,
  ZoomIn,
  Film,
  Loader2,
  Users
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { NavigateFunction } from "react-router-dom";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { GenerateVideoModal } from "@/components/video/GenerateVideoModal";
import { usePersonCountCheck } from "@/hooks/usePersonCountCheck";
import { checkB2BVideoDailyLimit } from "@/hooks/useB2BVideoDailyLimit";

interface InternalCampaignsTabProps {
  brandClientId: string | undefined;
  influencerId?: string | null;
  isBlocked: boolean;
  creditBalance: {
    static_post: number;
    video: number;
    internal_asset: number;
  };
  navigate: NavigateFunction;
}

const campaignStatusLabels: Record<string, string> = {
  'Draft': 'Rascunho',
  'preview_generated': 'Prévia Gerada',
  'client_approved': 'Aprovado',
  'active_cycle': 'Ativo',
  'archived': 'Arquivado',
};

const campaignStatusColors: Record<string, string> = {
  'Draft': 'bg-muted text-muted-foreground',
  'preview_generated': 'bg-yellow-100 text-yellow-800',
  'client_approved': 'bg-primary/10 text-primary',
  'active_cycle': 'bg-primary/10 text-primary',
  'archived': 'bg-muted text-muted-foreground',
};

const ELIGIBLE_VIDEO_FORMATS = ['story', 'reels'];

function isAssetEligibleForVideo(format: string | null | undefined): boolean {
  if (!format) return false;
  return ELIGIBLE_VIDEO_FORMATS.includes(format.toLowerCase());
}

export function InternalCampaignsTab({ 
  brandClientId, 
  influencerId,
  isBlocked, 
  creditBalance,
  navigate 
}: InternalCampaignsTabProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [selectedCampaign, setSelectedCampaign] = useState<any>(null);
  const [lightboxAsset, setLightboxAsset] = useState<any>(null);
  const [lightboxCampaign, setLightboxCampaign] = useState<any>(null);
  
  // Video generation state
  const [videoModalOpen, setVideoModalOpen] = useState(false);
  const [videoAssetData, setVideoAssetData] = useState<{ asset: any; campaign: any } | null>(null);
  const [videoInfluencer, setVideoInfluencer] = useState<any>(null);
  const [isCheckingVideo, setIsCheckingVideo] = useState(false);
  const personCheck = usePersonCountCheck();

  // Fetch campaigns - filter assets by influencer when influencerId is provided
  const { data: campaigns, isLoading: campaignsLoading } = useQuery({
    queryKey: ["brand-client-campaigns", brandClientId, influencerId],
    queryFn: async () => {
      if (!brandClientId) return [];
      
      // Get all internal B2B campaigns owned by this brand client
      const { data: internalCampaigns } = await supabase
        .from("campaigns")
        .select(`
          id, 
          name, 
          status, 
          campaign_type,
          created_at,
          campaign_assets (
            id,
            format,
            status,
            image_url,
            caption_text,
            retries_text,
            retries_visual,
            created_at,
            approved_at,
            influencer_id,
            content_item_id,
            campaign_asset_influencers (
              influencer_id,
              display_order
            )
          )
        `)
        .eq("campaign_type", "internal")
        .eq("owner_brand_client_id", brandClientId)
        .order("created_at", { ascending: false })
        .limit(50);
      
      if (!internalCampaigns) return [];
      
      // If influencerId is provided, filter assets to only show those where this influencer participated
      if (influencerId) {
        const filteredCampaigns = internalCampaigns.map((campaign: any) => {
          const filteredAssets = (campaign.campaign_assets || []).filter((asset: any) => {
            const participatingInfluencers = asset.campaign_asset_influencers || [];
            const isParticipant = participatingInfluencers.some(
              (ai: any) => ai.influencer_id === influencerId
            );
            const isPrimary = asset.influencer_id === influencerId;
            return isParticipant || isPrimary;
          });
          
          return { ...campaign, campaign_assets: filteredAssets };
        });
        
        return filteredCampaigns.filter((c: any) => c.campaign_assets && c.campaign_assets.length > 0);
      }
      
      return internalCampaigns;
    },
    enabled: !!brandClientId,
  });

  const handleCopyText = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    toast.success("Texto copiado!");
    setTimeout(() => setCopiedId(null), 2000);
  };

  const getApprovedCount = (campaign: any) => {
    return campaign.campaign_assets?.filter((a: any) => a.status === 'approved').length || 0;
  };

  const getTotalCount = (campaign: any) => {
    return campaign.campaign_assets?.length || 0;
  };

  const handleGenerateVideo = async (asset: any, campaign: any) => {
    console.log("[TalkingHead] handleGenerateVideo called", { assetId: asset?.id, format: asset?.format });
    if (!asset.image_url) {
      toast.error("Imagem não disponível");
      return;
    }

    setIsCheckingVideo(true);
    try {
      // 1. Check person count
      console.log("[TalkingHead] Checking person count for:", asset.image_url);
      const result = await personCheck.analyze(asset.image_url);
      console.log("[TalkingHead] Person count result:", result);
      if (result.person_count === null) {
        toast.error("Não foi possível analisar a imagem. Tente novamente.");
        return;
      }
      if (!result.suitable_for_talking_head) {
        toast.error(`Imagem com ${result.person_count} pessoa(s) detectada(s). Talking Head funciona melhor com apenas 1 pessoa.`);
        return;
      }

      // 2. Check B2B daily video limit + credits
      console.log("[TalkingHead] Checking daily limit for:", asset.influencer_id);
      const limitCheck = await checkB2BVideoDailyLimit(asset.influencer_id);
      console.log("[TalkingHead] Daily limit result:", limitCheck);
      if (!limitCheck.allowed) {
        toast.error(limitCheck.reason || "Geração de vídeo bloqueada.");
        return;
      }

      // 3. Fetch influencer data
      const { data: inf } = await supabase
        .from("influencers")
        .select("name, handle, profile_photo_url")
        .eq("id", asset.influencer_id)
        .single();

      setVideoInfluencer(inf);
      setVideoAssetData({ asset, campaign });
      setVideoModalOpen(true);
    } finally {
      setIsCheckingVideo(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-medium">Campanhas Internas</h3>
          <p className="text-sm text-muted-foreground">
            Crie campanhas usando os créditos do seu plano
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 px-3 py-1.5 bg-muted rounded-full text-sm">
            <Sparkles className="h-4 w-4 text-primary" />
            <span className="font-medium">{creditBalance.internal_asset}</span>
            <span className="text-muted-foreground">créditos</span>
          </div>
          <Button 
            onClick={() => navigate("/client/campaign/new")}
            disabled={isBlocked || creditBalance.internal_asset <= 0}
          >
            <Palette className="h-4 w-4 mr-2" />
            Nova Campanha
          </Button>
        </div>
      </div>

      {creditBalance.internal_asset <= 0 && (
        <Card className="border-muted bg-muted/30">
          <CardContent className="flex items-center gap-4 py-4">
            <AlertCircle className="h-5 w-5 text-muted-foreground" />
            <p className="text-sm">
              Você não tem créditos de artes internas disponíveis. 
              Entre em contato para adquirir mais.
            </p>
          </CardContent>
        </Card>
      )}

      {campaignsLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
        </div>
      ) : campaigns && campaigns.length > 0 ? (
        <div className="space-y-3">
          {campaigns.map((campaign: any) => {
            const approvedCount = getApprovedCount(campaign);
            const totalCount = getTotalCount(campaign);
            
            return (
              <Card 
                key={campaign.id} 
                className="hover:shadow-md transition-shadow cursor-pointer"
                onClick={() => setSelectedCampaign(campaign)}
              >
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <div className="p-2 bg-primary/10 rounded-lg">
                        <Palette className="h-5 w-5 text-primary" />
                      </div>
                      <div>
                        <h4 className="font-medium">{campaign.name}</h4>
                        <div className="flex items-center gap-3 text-sm text-muted-foreground">
                          <span className="flex items-center gap-1">
                            <Calendar className="h-3 w-3" />
                            {new Date(campaign.created_at).toLocaleDateString('pt-BR')}
                          </span>
                          <span className="flex items-center gap-1">
                            <FileCheck className="h-3 w-3" />
                            {approvedCount}/{totalCount} peças
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <Badge className={campaignStatusColors[campaign.status] || 'bg-muted'}>
                        {campaignStatusLabels[campaign.status] || campaign.status}
                      </Badge>
                      <ChevronRight className="h-5 w-5 text-muted-foreground" />
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <Palette className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-medium mb-2">Nenhuma campanha ainda</h3>
            <p className="text-muted-foreground text-center mb-4">
              Crie sua primeira campanha interna para gerar artes personalizadas
            </p>
            <Button 
              onClick={() => navigate("/client/campaign/new")}
              disabled={isBlocked || creditBalance.internal_asset <= 0}
            >
              <Palette className="h-4 w-4 mr-2" />
              Criar Campanha
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Campaign Detail Modal */}
      <Dialog open={!!selectedCampaign} onOpenChange={() => setSelectedCampaign(null)}>
        <DialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Palette className="h-5 w-5" />
              {selectedCampaign?.name}
            </DialogTitle>
          </DialogHeader>
          
          {selectedCampaign && (
            <div className="space-y-4">
              <div className="flex items-center gap-4 text-sm text-muted-foreground">
                <span className="flex items-center gap-1">
                  <Calendar className="h-4 w-4" />
                  Criada em {new Date(selectedCampaign.created_at).toLocaleDateString('pt-BR')}
                </span>
                <Badge className={campaignStatusColors[selectedCampaign.status] || 'bg-muted'}>
                  {campaignStatusLabels[selectedCampaign.status] || selectedCampaign.status}
                </Badge>
              </div>

              {/* Assets Grid */}
              {selectedCampaign.campaign_assets && selectedCampaign.campaign_assets.length > 0 ? (
                <div className="grid gap-4 sm:grid-cols-2">
                  {selectedCampaign.campaign_assets.map((asset: any, index: number) => {
                    const eligible = isAssetEligibleForVideo(asset.format);
                    return (
                      <div key={asset.id} className="border rounded-lg overflow-hidden">
                        <div 
                          className={`${
                            asset.format?.includes('story') || asset.format === '9:16' 
                              ? 'aspect-[9/16]' 
                              : asset.format?.includes('1_1') || asset.format === '1:1'
                              ? 'aspect-square'
                              : 'aspect-[4/5]'
                          } bg-muted relative group cursor-pointer`}
                          onClick={() => {
                            if (asset.image_url) {
                              setLightboxAsset(asset);
                              setLightboxCampaign(selectedCampaign);
                              setSelectedCampaign(null); // Close campaign dialog to avoid nested dialog focus trap
                            }
                          }}
                        >
                          {asset.image_url ? (
                            <>
                              <img 
                                src={asset.image_url} 
                                alt={`Peça ${index + 1}`}
                                className="w-full h-full object-cover"
                              />
                              <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                                 <Button size="sm" variant="secondary" onClick={(e) => {
                                  e.stopPropagation();
                                  setLightboxAsset(asset);
                                  setLightboxCampaign(selectedCampaign);
                                  setSelectedCampaign(null);
                                }}>
                                  <ZoomIn className="h-4 w-4 mr-1" />
                                  Ampliar
                                </Button>
                              </div>
                              {/* Status Badge */}
                              <div className="absolute top-2 right-2">
                                <Badge variant={asset.status === 'approved' ? 'default' : 'secondary'}>
                                  {asset.status === 'approved' ? 'Aprovado' : 'Prévia'}
                                </Badge>
                              </div>
                              {/* Camera icon - video eligibility */}
                              <div className="absolute top-2 left-2 z-10">
                                <TooltipProvider>
                                  <Tooltip>
                                    <TooltipTrigger asChild>
                                      <div className={`h-6 w-6 rounded-full flex items-center justify-center backdrop-blur-sm ${
                                        eligible
                                          ? 'bg-green-500/80 text-white'
                                          : 'bg-red-500/80 text-white'
                                      }`}>
                                        <Film className="h-3 w-3" />
                                      </div>
                                    </TooltipTrigger>
                                    <TooltipContent side="right">
                                      <p className="text-xs">
                                        {eligible
                                          ? 'Talking Head disponível'
                                          : 'Talking Head não disponível neste formato'}
                                      </p>
                                    </TooltipContent>
                                  </Tooltip>
                                </TooltipProvider>
                              </div>
                            </>
                          ) : (
                            <div className="w-full h-full flex items-center justify-center">
                              <ImageIcon className="h-8 w-8 text-muted-foreground" />
                            </div>
                          )}
                        </div>
                        
                        {/* Caption */}
                        <div className="p-3 space-y-2">
                          {asset.caption_text && (
                            <div className="relative">
                              <p className="text-sm pr-8 line-clamp-3">{asset.caption_text}</p>
                              <Button
                                size="icon"
                                variant="ghost"
                                className="absolute top-0 right-0 h-6 w-6"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleCopyText(asset.caption_text, asset.id);
                                }}
                              >
                                {copiedId === asset.id ? (
                                  <Check className="h-3 w-3 text-primary" />
                                ) : (
                                  <Copy className="h-3 w-3" />
                                )}
                              </Button>
                            </div>
                          )}
                          
                          {/* Retry info */}
                          <div className="flex gap-3 text-xs text-muted-foreground">
                            <span>Arte: {asset.retries_visual || 0}/2 usados</span>
                            <span>Texto: {asset.retries_text || 0}/2 usados</span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-muted-foreground text-center py-8">
                  Nenhuma peça gerada ainda
                </p>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Asset Lightbox - Full view with download + video generation */}
      <Dialog open={!!lightboxAsset} onOpenChange={(open) => { 
        if (!open) {
          // Re-open campaign dialog when closing lightbox
          if (lightboxCampaign) setSelectedCampaign(lightboxCampaign);
          setLightboxAsset(null); 
          setLightboxCampaign(null);
          personCheck.reset(); 
        }
      }}>
        <DialogContent className="max-w-4xl p-0 overflow-hidden bg-black/95">
          <div className="relative">
            {/* Close button */}
            <Button
              size="icon"
              variant="ghost"
              className="absolute top-4 right-4 z-10 text-white hover:bg-white/20"
              onClick={() => { 
                if (lightboxCampaign) setSelectedCampaign(lightboxCampaign);
                setLightboxAsset(null); 
                setLightboxCampaign(null);
                personCheck.reset(); 
              }}
            >
              <X className="h-5 w-5" />
            </Button>

            {/* Image */}
            {lightboxAsset?.image_url && (
              <div className="flex flex-col">
                <div className="max-h-[70vh] overflow-auto flex items-center justify-center p-4">
                  <img 
                    src={lightboxAsset.image_url} 
                    alt="Peça da campanha"
                    className="max-w-full max-h-full object-contain"
                  />
                </div>

                {/* Caption and actions */}
                <div className="bg-background p-4 space-y-4">
                  {lightboxAsset.caption_text && (
                    <div className="relative">
                      <p className="text-sm pr-10 whitespace-pre-wrap">{lightboxAsset.caption_text}</p>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="absolute top-0 right-0 h-8 w-8"
                        onClick={() => handleCopyText(lightboxAsset.caption_text, lightboxAsset.id)}
                      >
                        {copiedId === lightboxAsset.id ? (
                          <Check className="h-4 w-4 text-primary" />
                        ) : (
                          <Copy className="h-4 w-4" />
                        )}
                      </Button>
                    </div>
                  )}

                  {/* Person count warning */}
                  {personCheck.result && !personCheck.result.suitable_for_talking_head && (
                    <div className="flex items-center gap-2 p-2 bg-destructive/10 rounded-lg">
                      <Users className="h-4 w-4 text-destructive" />
                      <span className="text-sm text-destructive">
                        {personCheck.result.person_count} pessoa(s) detectada(s) — Talking Head não recomendado
                      </span>
                    </div>
                  )}

                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Badge variant={lightboxAsset.status === 'approved' ? 'default' : 'secondary'}>
                        {lightboxAsset.status === 'approved' ? 'Aprovado' : 'Prévia'}
                      </Badge>
                      {lightboxAsset.approved_at && (
                        <span className="text-xs text-muted-foreground">
                          Aprovado em {new Date(lightboxAsset.approved_at).toLocaleDateString('pt-BR')}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      {/* Generate Video button */}
                      {isAssetEligibleForVideo(lightboxAsset.format) && lightboxAsset.image_url && (
                        <Button
                          variant="outline"
                          title="Gerar vídeo Talking Head a partir desta imagem"
                          onClick={(e) => {
                            e.stopPropagation();
                            e.preventDefault();
                            console.log("[TalkingHead] Button clicked directly");
                            handleGenerateVideo(lightboxAsset, lightboxCampaign);
                          }}
                          disabled={isCheckingVideo || personCheck.isAnalyzing}
                        >
                          {isCheckingVideo || personCheck.isAnalyzing ? (
                            <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                          ) : (
                            <Film className="h-4 w-4 mr-2" />
                          )}
                          {isCheckingVideo || personCheck.isAnalyzing ? 'Analisando...' : 'Gerar Vídeo'}
                        </Button>
                      )}
                      <Button onClick={async () => {
                        const { downloadFile } = await import("@/lib/downloadUtils");
                        await downloadFile(lightboxAsset.image_url, `asset-${lightboxAsset.id}.png`);
                      }}>
                        <Download className="h-4 w-4 mr-2" />
                        Download
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Video Generation Modal */}
      {videoModalOpen && videoAssetData && (
        <GenerateVideoModal
          open={videoModalOpen}
          onOpenChange={(open) => {
            setVideoModalOpen(open);
            if (!open) {
              setVideoAssetData(null);
              setVideoInfluencer(null);
              personCheck.reset();
            }
          }}
          contentItem={{
            id: videoAssetData.asset.content_item_id || videoAssetData.asset.id,
            influencer_id: videoAssetData.asset.influencer_id,
            visual_asset_url: videoAssetData.asset.image_url,
            caption_v1: videoAssetData.asset.caption_text,
            topic: videoAssetData.campaign?.name,
            type: 'FeedPost',
          }}
          influencer={videoInfluencer}
        />
      )}
    </div>
  );
}
