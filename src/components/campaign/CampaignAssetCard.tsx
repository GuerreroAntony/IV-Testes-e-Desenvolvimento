import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { InfluencerAvatar } from "@/components/ui/InfluencerAvatar";
import { 
  Image, 
  CheckCircle, 
  Clock, 
  Eye,
  Download,
  Building2,
  Trash2,
  Sparkles,
  Loader2,
  Film,
  Users
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import type { CampaignAsset } from "@/hooks/useCampaignAssets";
import { useDeleteCampaignAsset } from "@/hooks/useCampaignAssets";
import { GenerateCinematicVideoModal } from "@/components/video/GenerateCinematicVideoModal";
import { GenerateVideoModal } from "@/components/video/GenerateVideoModal";
import { useCinematicJobs } from "@/hooks/useCinematicVideoGeneration";
import { usePersonCountCheck } from "@/hooks/usePersonCountCheck";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface CampaignAssetCardProps {
  asset: CampaignAsset;
  showClient?: boolean;
}

const statusConfig = {
  preview: { label: "Prévia", color: "bg-yellow-500/20 text-yellow-400", icon: Clock },
  approved: { label: "Aprovado", color: "bg-green-500/20 text-green-400", icon: CheckCircle },
  rejected: { label: "Rejeitado", color: "bg-red-500/20 text-red-400", icon: Clock },
};

const formatLabels: Record<string, string> = {
  feed_1_1: "Feed 1:1",
  feed_4_5: "Feed 4:5",
  story: "Story 9:16",
  reels: "Reels",
};

export function CampaignAssetCard({ asset, showClient = true }: CampaignAssetCardProps) {
  const [detailOpen, setDetailOpen] = useState(false);
  const [cinematicModalOpen, setCinematicModalOpen] = useState(false);
  const [talkingHeadModalOpen, setTalkingHeadModalOpen] = useState(false);
  const [isCheckingTH, setIsCheckingTH] = useState(false);
  const [thInfluencer, setThInfluencer] = useState<any>(null);
  
  const status = statusConfig[asset.status as keyof typeof statusConfig] || statusConfig.preview;
  const StatusIcon = status.icon;
  const deleteAsset = useDeleteCampaignAsset();
  const personCheck = usePersonCountCheck();

  // Check for cinematic jobs linked to this asset's campaign
  const { data: cinematicJobs } = useCinematicJobs(asset.campaign_id);
  const assetCinematicJobs = cinematicJobs?.filter(
    (j: any) => j.request_payload?.source_asset_id === asset.id
  ) || [];
  const hasActiveJob = assetCinematicJobs.some(
    (j: any) => j.status === "queued" || j.status === "processing"
  );

  const isVideoAsset = asset.format === "reels";
  const isTalkingHeadEligible = (asset.format === "story" || asset.format === "reels") && !isVideoAsset && !!asset.image_url;

  const handleTalkingHead = async () => {
    if (!asset.image_url) return;
    setIsCheckingTH(true);
    try {
      const result = await personCheck.analyze(asset.image_url);
      if (result.person_count === null) {
        toast.error("Não foi possível analisar a imagem. Tente novamente.");
        return;
      }
      if (!result.suitable_for_talking_head) {
        toast.error(`Imagem com ${result.person_count} pessoa(s). Talking Head funciona melhor com 1 pessoa.`);
        return;
      }
      const { data: inf } = await supabase
        .from("influencers")
        .select("name, handle, profile_photo_url")
        .eq("id", asset.influencer_id)
        .single();
      setThInfluencer(inf);
      setTalkingHeadModalOpen(true);
    } finally {
      setIsCheckingTH(false);
    }
  };

  const handleDownload = async () => {
    if (!asset.image_url) return;
    const { downloadFile } = await import("@/lib/downloadUtils");
    const ext = isVideoAsset ? 'mp4' : 'png';
    await downloadFile(asset.image_url, `campaign-asset-${asset.id}.${ext}`);
  };

  // isVideoAsset already declared above

  return (
    <>
      <Card className="group overflow-hidden hover:ring-2 hover:ring-primary/50 transition-all cursor-pointer">
        <div 
          className="relative aspect-square bg-neutral-900"
          onClick={() => setDetailOpen(true)}
        >
          {isVideoAsset && asset.image_url ? (
            <video 
              src={asset.image_url} 
              className="w-full h-full object-cover"
              muted
              playsInline
              loop
              onMouseEnter={(e) => (e.target as HTMLVideoElement).play()}
              onMouseLeave={(e) => { const v = e.target as HTMLVideoElement; v.pause(); v.currentTime = 0; }}
            />
          ) : asset.image_url && !asset.image_url.startsWith('data:') ? (
            <img 
              src={asset.image_url} 
              alt="Campaign asset"
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center">
              <Image className="h-12 w-12 text-muted-foreground" />
            </div>
          )}
          
          {/* Status badge */}
          <div className="absolute top-2 left-2">
            <Badge className={status.color}>
              <StatusIcon className="h-3 w-3 mr-1" />
              {status.label}
            </Badge>
          </div>

          {/* Format badge */}
          <div className="absolute top-2 right-2">
            <Badge variant="secondary" className="bg-black/60 text-white">
              {isVideoAsset && <Film className="h-3 w-3 mr-1" />}
              {formatLabels[asset.format] || asset.format}
            </Badge>
          </div>

          {/* Active cinematic job indicator */}
          {hasActiveJob && (
            <div className="absolute bottom-2 left-2">
              <Badge className="bg-blue-500/20 text-blue-400">
                <Loader2 className="h-3 w-3 mr-1 animate-spin" />
                Gerando vídeo...
              </Badge>
            </div>
          )}

          {/* Hover overlay */}
          <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
            <Button size="sm" variant="secondary" onClick={(e) => { e.stopPropagation(); setDetailOpen(true); }}>
              <Eye className="h-4 w-4 mr-1" />
              Ver
            </Button>
            {asset.image_url && (
              <Button size="sm" variant="secondary" onClick={(e) => { e.stopPropagation(); handleDownload(); }}>
                <Download className="h-4 w-4" />
              </Button>
            )}
            {/* Cinematic video button - only for image assets with image_url */}
            {!isVideoAsset && asset.image_url && !hasActiveJob && (
              <Button 
                size="sm" 
                variant="secondary" 
                onClick={(e) => { e.stopPropagation(); setCinematicModalOpen(true); }}
                title="Gerar Vídeo Cinematográfico"
              >
                <Sparkles className="h-4 w-4" />
              </Button>
            )}
            {/* Talking Head button - for story format */}
            {isTalkingHeadEligible && !hasActiveJob && (
              <Button 
                size="sm" 
                variant="secondary" 
                onClick={(e) => { e.stopPropagation(); handleTalkingHead(); }}
                title="Gerar Vídeo Talking Head"
                disabled={isCheckingTH}
              >
                {isCheckingTH ? <Loader2 className="h-4 w-4 animate-spin" /> : <Film className="h-4 w-4" />}
              </Button>
            )}
          </div>
        </div>

        <CardContent className="p-3 space-y-2">
          {/* Influencer info - show all for collabs */}
          {asset.asset_influencers && asset.asset_influencers.length > 0 ? (
            <div className="flex items-center gap-2">
              <div className="flex -space-x-2">
                {asset.asset_influencers.slice(0, 3).map((ai) => (
                  <InfluencerAvatar 
                    key={ai.id}
                    photoUrl={ai.influencer?.profile_photo_url} 
                    name={ai.influencer?.name || ""}
                    size="sm"
                    className="ring-2 ring-background"
                  />
                ))}
                {asset.asset_influencers.length > 3 && (
                  <div className="w-7 h-7 rounded-full bg-muted flex items-center justify-center text-xs font-medium ring-2 ring-background">
                    +{asset.asset_influencers.length - 3}
                  </div>
                )}
              </div>
              <div className="min-w-0 flex-1">
                {asset.asset_influencers.length === 1 ? (
                  <>
                    <p className="text-sm font-medium truncate">{asset.asset_influencers[0].influencer?.name}</p>
                    <p className="text-xs text-muted-foreground truncate">@{asset.asset_influencers[0].influencer?.handle}</p>
                  </>
                ) : (
                  <>
                    <p className="text-sm font-medium">Collab</p>
                    <p className="text-xs text-muted-foreground">
                      {asset.asset_influencers.map(ai => ai.influencer?.name).join(' & ')}
                    </p>
                  </>
                )}
              </div>
            </div>
          ) : asset.influencer ? (
            <div className="flex items-center gap-2">
              <InfluencerAvatar 
                photoUrl={asset.influencer?.profile_photo_url} 
                name={asset.influencer?.name || ""}
                size="sm"
              />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium truncate">{asset.influencer?.name}</p>
                <p className="text-xs text-muted-foreground truncate">@{asset.influencer?.handle}</p>
              </div>
            </div>
          ) : null}

          {showClient && asset.brand_client && (
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Building2 className="h-3 w-3" />
              <span className="truncate">{asset.brand_client.name}</span>
            </div>
          )}

          {asset.campaign && (
            <p className="text-xs text-muted-foreground truncate">
              {asset.campaign.name}
            </p>
          )}

          <p className="text-xs text-muted-foreground">
            {asset.created_at && new Date(asset.created_at).toLocaleDateString('pt-BR')}
          </p>
        </CardContent>
      </Card>

      {/* Detail Dialog */}
      <Dialog open={detailOpen} onOpenChange={setDetailOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              Arte de Campanha
              <Badge className={status.color}>
                <StatusIcon className="h-3 w-3 mr-1" />
                {status.label}
              </Badge>
            </DialogTitle>
          </DialogHeader>

          <div className="grid gap-6 md:grid-cols-2">
            {/* Image/Video */}
            <div className="space-y-4">
              {isVideoAsset && asset.image_url ? (
                <video 
                  src={asset.image_url} 
                  controls
                  playsInline
                  className="w-full rounded-lg"
                />
              ) : asset.image_url && !asset.image_url.startsWith('data:') ? (
                <img 
                  src={asset.image_url} 
                  alt="Campaign asset"
                  className="w-full rounded-lg"
                />
              ) : (
                <div className="aspect-square bg-neutral-900 rounded-lg flex items-center justify-center">
                  <Image className="h-16 w-16 text-muted-foreground" />
                </div>
              )}

              <div className="flex gap-2">
                {asset.image_url && (
                  <Button onClick={handleDownload} className="flex-1">
                    <Download className="h-4 w-4 mr-2" />
                    Baixar {isVideoAsset ? "Vídeo" : "Imagem"}
                  </Button>
                )}
                {!isVideoAsset && asset.image_url && !hasActiveJob && (
                  <Button 
                    variant="outline" 
                    className="gap-2"
                    onClick={() => setCinematicModalOpen(true)}
                  >
                    <Sparkles className="h-4 w-4" />
                    Vídeo Cinematográfico
                  </Button>
                )}
                {isTalkingHeadEligible && !hasActiveJob && (
                  <Button 
                    variant="outline" 
                    className="gap-2"
                    onClick={() => handleTalkingHead()}
                    disabled={isCheckingTH}
                  >
                    {isCheckingTH ? <Loader2 className="h-4 w-4 animate-spin" /> : <Film className="h-4 w-4" />}
                    {isCheckingTH ? 'Analisando...' : 'Talking Head'}
                  </Button>
                )}
                {hasActiveJob && (
                  <Button variant="outline" disabled className="gap-2">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Gerando vídeo...
                  </Button>
                )}
              </div>
            </div>

            {/* Details */}
            <div className="space-y-4">
              {asset.asset_influencers && asset.asset_influencers.length > 0 ? (
                <div className="space-y-2">
                  <p className="text-sm text-muted-foreground">
                    {asset.asset_influencers.length > 1 ? 'Influenciadores (Collab)' : 'Influenciador'}
                  </p>
                  {asset.asset_influencers.map((ai) => (
                    <div key={ai.id} className="flex items-center gap-3 p-3 bg-muted rounded-lg">
                      <InfluencerAvatar 
                        photoUrl={ai.influencer?.profile_photo_url} 
                        name={ai.influencer?.name || ""}
                        size="md"
                      />
                      <div>
                        <p className="font-medium">{ai.influencer?.name}</p>
                        <p className="text-sm text-muted-foreground">@{ai.influencer?.handle}</p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : asset.influencer ? (
                <div className="flex items-center gap-3 p-3 bg-muted rounded-lg">
                  <InfluencerAvatar 
                    photoUrl={asset.influencer?.profile_photo_url} 
                    name={asset.influencer?.name || ""}
                    size="md"
                  />
                  <div>
                    <p className="font-medium">{asset.influencer?.name}</p>
                    <p className="text-sm text-muted-foreground">@{asset.influencer?.handle}</p>
                  </div>
                </div>
              ) : null}

              {showClient && asset.brand_client && (
                <div className="flex items-center gap-2 p-3 bg-muted rounded-lg">
                  <Building2 className="h-5 w-5 text-muted-foreground" />
                  <div>
                    <p className="text-sm text-muted-foreground">Cliente</p>
                    <p className="font-medium">{asset.brand_client.name}</p>
                  </div>
                </div>
              )}

              {asset.campaign && (
                <div className="p-3 bg-muted rounded-lg">
                  <p className="text-sm text-muted-foreground">Campanha</p>
                  <p className="font-medium">{asset.campaign.name}</p>
                </div>
              )}

              <div className="p-3 bg-muted rounded-lg">
                <p className="text-sm text-muted-foreground">Formato</p>
                <p className="font-medium">{formatLabels[asset.format] || asset.format}</p>
              </div>

              {asset.caption_text && (
                <div className="p-3 bg-muted rounded-lg">
                  <p className="text-sm text-muted-foreground mb-1">Legenda</p>
                  <p className="text-sm whitespace-pre-wrap">{asset.caption_text}</p>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 bg-muted rounded-lg">
                  <p className="text-xs text-muted-foreground">Criado em</p>
                  <p className="text-sm font-medium">
                    {asset.created_at && new Date(asset.created_at).toLocaleString('pt-BR')}
                  </p>
                </div>
                {asset.approved_at && (
                  <div className="p-3 bg-muted rounded-lg">
                    <p className="text-xs text-muted-foreground">Aprovado em</p>
                    <p className="text-sm font-medium">
                      {new Date(asset.approved_at).toLocaleString('pt-BR')}
                    </p>
                  </div>
                )}
              </div>

              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="destructive" className="w-full" disabled={deleteAsset.isPending}>
                    <Trash2 className="h-4 w-4 mr-2" />
                    Excluir Arte
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Excluir arte?</AlertDialogTitle>
                    <AlertDialogDescription>
                      Esta ação é irreversível. A arte será permanentemente removida.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancelar</AlertDialogCancel>
                    <AlertDialogAction
                      onClick={() => {
                        deleteAsset.mutate(asset.id, {
                          onSuccess: () => setDetailOpen(false),
                        });
                      }}
                    >
                      Excluir
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Cinematic Video Modal - pre-filled with asset data */}
      <GenerateCinematicVideoModal
        open={cinematicModalOpen}
        onOpenChange={setCinematicModalOpen}
        campaignId={asset.campaign_id}
        campaignName={asset.campaign?.name}
        influencerId={asset.influencer_id}
        referenceImageUrl={asset.image_url || undefined}
        sourceAssetId={asset.id}
      />

      {/* Talking Head Video Modal */}
      {talkingHeadModalOpen && (
        <GenerateVideoModal
          open={talkingHeadModalOpen}
          onOpenChange={(open) => {
            setTalkingHeadModalOpen(open);
            if (!open) { setThInfluencer(null); personCheck.reset(); }
          }}
          contentItem={{
            id: (asset as any).content_item_id || asset.id,
            influencer_id: asset.influencer_id,
            visual_asset_url: asset.image_url,
            caption_v1: asset.caption_text,
            topic: asset.campaign?.name,
            type: 'FeedPost',
          }}
          influencer={thInfluencer}
        />
      )}
    </>
  );
}
