import { useState, useRef, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import {
   Copy, 
   Check, 
   Download, 
   Image as ImageIcon, 
   Film, 
   Volume2,
   VolumeX,
   Building2,
   Palette,
   CheckCircle,
   Clock,
   AlertCircle,
   Loader2,
   Users,
} from "lucide-react";
import { InfluencerAvatar } from "@/components/ui/InfluencerAvatar";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { GenerateVideoModal } from "@/components/video/GenerateVideoModal";
import { usePersonCountCheck } from "@/hooks/usePersonCountCheck";
import { supabase } from "@/integrations/supabase/client";
import { checkB2BVideoDailyLimit } from "@/hooks/useB2BVideoDailyLimit";

interface ClientContentDetailModalProps {
  content: any | null;
  onClose: () => void;
  influencer?: {
    name: string;
    handle: string;
    profile_photo_url?: string;
  } | null;
  brandClient?: {
    name: string;
  } | null;
}

const ELIGIBLE_CONTENT_FORMATS = ['ReelVideo', 'Story', 'StoryVideo'];
const ELIGIBLE_ASSET_FORMATS = ['story', 'reels'];

function isContentEligibleForVideo(content: any): boolean {
  const format = content?.format || '';
  const type = content?.type || '';
  // Editorial content
  if (ELIGIBLE_CONTENT_FORMATS.includes(format) || ELIGIBLE_CONTENT_FORMATS.includes(type)) return true;
  // Campaign assets
  if (ELIGIBLE_ASSET_FORMATS.includes(format?.toLowerCase())) return true;
  return false;
}

export function ClientContentDetailModal({
  content,
  onClose,
  influencer,
  brandClient,
}: ClientContentDetailModalProps) {
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isMuted, setIsMuted] = useState(true);
  
  // Video generation state
  const [videoModalOpen, setVideoModalOpen] = useState(false);
  const [isCheckingVideo, setIsCheckingVideo] = useState(false);
  const personCheck = usePersonCountCheck();

  // Reset video when content changes
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.currentTime = 0;
    video.muted = true;
    setIsMuted(true);
    video.play().catch(() => {
      video.muted = true;
      setIsMuted(true);
      video.play().catch(() => {});
    });
  }, [content?.id]);

  // Reset person check on content change
  useEffect(() => {
    personCheck.reset();
  }, [content?.id]);

  if (!content) return null;

  const handleCopy = (text: string, field: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(field);
    toast.success("Copiado!");
    setTimeout(() => setCopiedField(null), 2000);
  };

  const handleDownload = async (url: string, filename?: string) => {
    toast.info("Preparando download...");
    const { downloadFile } = await import("@/lib/downloadUtils");
    await downloadFile(url, filename || 'download');
    toast.success("Download iniciado!");
  };

  // Content type detection
  const isCampaignAsset = !!content.image_url && !content.visual_asset_url;
  const hasVideo = !!content.video_asset_url && (content.video_status === 'Ready' || !content.video_status);
  const imageUrl = content.visual_asset_url || content.image_url;
  const hasImage = imageUrl && (content.visual_status === 'VisualGenerated' || isCampaignAsset || !content.visual_status);
  const isCampaignContent = content.campaign_id || content.content_source === 'internal_campaign' || isCampaignAsset;
  const eligible = isContentEligibleForVideo(content) && hasImage && !hasVideo;

  const toggleMute = () => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = !video.muted;
    setIsMuted(video.muted);
    if (!video.muted && video.paused) {
      video.play().catch(() => {
        video.muted = true;
        setIsMuted(true);
      });
    }
  };

  const handleGenerateVideo = async () => {
    if (!imageUrl || !content.influencer_id) return;

    setIsCheckingVideo(true);
    try {
      // 1. Person count check
      const result = await personCheck.analyze(imageUrl);
      if (result.person_count === null) {
        toast.error("Não foi possível analisar a imagem. Tente novamente.");
        return;
      }
      if (!result.suitable_for_talking_head) {
        toast.error(`Imagem com ${result.person_count} pessoa(s) detectada(s). Talking Head funciona melhor com apenas 1 pessoa.`);
        return;
      }

      // 2. Check B2B daily video limit + credits
      const limitCheck = await checkB2BVideoDailyLimit(content.influencer_id);
      if (!limitCheck.allowed) {
        toast.error(limitCheck.reason || "Geração de vídeo bloqueada.");
        return;
      }

      // 3. Open modal
      setVideoModalOpen(true);
    } finally {
      setIsCheckingVideo(false);
    }
  };

  // Format label
  let formatLabel = "Arte";
  if (content.type) {
    formatLabel = {
      FeedPost: 'Post',
      Story: 'Story',
      VideoShort: 'Reel',
    }[content.type] || content.type;
  } else if (content.format) {
    if (content.format.includes('9:16') || content.format.includes('9_16') || content.format === 'story') {
      formatLabel = 'Story 9:16';
    } else if (content.format.includes('4:5') || content.format.includes('4_5') || content.format === 'feed_4_5') {
      formatLabel = 'Feed 4:5';
    } else if (content.format.includes('1:1') || content.format.includes('1_1') || content.format === 'feed_1_1') {
      formatLabel = 'Post 1:1';
    }
  }

  // Caption (merge caption + hashtags)
  const captionText = (content.caption_v1 || content.caption_text || "").trim();
  const hashtagsText = (content.hashtags || "").trim();
  const fullCaption = [captionText, hashtagsText].filter(Boolean).join("\n\n");

  // Campaign name
  const campaignName = content.campaign?.name || content.campaignName || null;

  // Status
  const statusConfig: Record<string, { label: string; color: string; Icon: any }> = {
    Published: { label: "Publicado", color: "bg-green-500/10 text-green-600", Icon: CheckCircle },
    Approved: { label: "Aprovado", color: "bg-blue-500/10 text-blue-600", Icon: CheckCircle },
    Draft: { label: "Rascunho", color: "bg-muted text-muted-foreground", Icon: Clock },
    Pending: { label: "Pendente", color: "bg-yellow-500/10 text-yellow-600", Icon: Clock },
    generated: { label: "Gerado", color: "bg-green-500/10 text-green-600", Icon: CheckCircle },
    preview: { label: "Preview", color: "bg-purple-500/10 text-purple-600", Icon: Clock },
    generating: { label: "Gerando", color: "bg-yellow-500/10 text-yellow-600", Icon: Clock },
    failed: { label: "Falhou", color: "bg-red-500/10 text-red-600", Icon: AlertCircle },
  };
  const statusKey = (content.status || "Draft").toLowerCase();
  const statusData = statusConfig[content.status] || statusConfig[statusKey] || statusConfig.Draft;
  const StatusIcon = statusData.Icon;

  return (
    <>
      <Dialog open={!!content} onOpenChange={(open) => !open && onClose()}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {isCampaignContent ? "Arte de Campanha" : "Conteúdo"}
              <Badge className={statusData.color}>
                <StatusIcon className="h-3 w-3 mr-1" />
                {statusData.label}
              </Badge>
              {/* Video eligibility badge */}
              {hasImage && !hasVideo && (
                <div className={`h-6 w-6 rounded-full flex items-center justify-center ${
                  eligible ? 'bg-green-500/20 text-green-600' : 'bg-red-500/20 text-red-600'
                }`}>
                  <Film className="h-3 w-3" />
                </div>
              )}
            </DialogTitle>
          </DialogHeader>

          <div className="grid gap-6 md:grid-cols-2">
            {/* Left Column: Media + Download */}
            <div className="space-y-4">
              <div className="relative bg-black rounded-lg overflow-hidden">
                {hasVideo ? (
                  <div className="relative aspect-[9/16]">
                    <video
                      ref={videoRef}
                      src={content.video_asset_url}
                      autoPlay
                      loop
                      playsInline
                      controls
                      className="absolute inset-0 w-full h-full object-cover"
                      style={{ objectFit: 'cover', objectPosition: 'center' }}
                      poster={imageUrl}
                    />
                    <div className="absolute bottom-14 right-2 z-10">
                      <Button
                        type="button"
                        variant="secondary"
                        size="icon"
                        className="h-8 w-8 bg-black/60 hover:bg-black/80 backdrop-blur-sm border-0"
                        onClick={(e) => {
                          e.stopPropagation();
                          e.preventDefault();
                          toggleMute();
                        }}
                      >
                        {isMuted ? (
                          <VolumeX className="h-4 w-4 text-white" />
                        ) : (
                          <Volume2 className="h-4 w-4 text-white" />
                        )}
                      </Button>
                    </div>
                  </div>
                ) : hasImage ? (
                  <img
                    src={imageUrl}
                    alt={content.topic || "Conteúdo"}
                    className="w-full rounded-lg"
                  />
                ) : (
                  <div className="aspect-square bg-muted flex items-center justify-center rounded-lg">
                    <ImageIcon className="h-12 w-12 text-muted-foreground" />
                  </div>
                )}
              </div>

              {/* Person count warning */}
              {personCheck.result && !personCheck.result.suitable_for_talking_head && (
                <div className="flex items-center gap-2 p-2 bg-destructive/10 rounded-lg">
                  <Users className="h-4 w-4 text-destructive" />
                  <span className="text-sm text-destructive">
                    {personCheck.result.person_count} pessoa(s) detectada(s) — Talking Head não recomendado
                  </span>
                </div>
              )}

              {/* Action Buttons */}
              <div className="space-y-2">
                {hasVideo && (
                  <Button onClick={() => handleDownload(content.video_asset_url, `${content.topic || 'video'}.mp4`)} className="w-full">
                    <Download className="h-4 w-4 mr-2" />
                    Baixar Vídeo
                  </Button>
                )}
                {hasImage && !hasVideo && (
                  <Button onClick={() => handleDownload(imageUrl, `${content.topic || 'imagem'}.jpg`)} className="w-full">
                    <Download className="h-4 w-4 mr-2" />
                    Baixar Imagem
                  </Button>
                )}
                {/* Generate Video Button */}
                {eligible && (
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button
                          variant="outline"
                          className="w-full gap-2"
                          onClick={handleGenerateVideo}
                          disabled={isCheckingVideo || personCheck.isAnalyzing}
                        >
                          {isCheckingVideo || personCheck.isAnalyzing ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Film className="h-4 w-4" />
                          )}
                          {isCheckingVideo || personCheck.isAnalyzing ? 'Analisando imagem...' : 'Gerar Vídeo (Talking Head)'}
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent>
                        <p className="text-xs">Analisa a imagem e gera um vídeo Talking Head usando Avatar IV</p>
                      </TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                )}
              </div>
            </div>

            {/* Right Column: Details */}
            <div className="space-y-4">
              {/* Influencer */}
              {influencer && (
                <div className="flex items-center gap-3 p-3 bg-muted rounded-lg">
                  <InfluencerAvatar
                    photoUrl={influencer.profile_photo_url}
                    name={influencer.name}
                    size="md"
                  />
                  <div>
                    <p className="text-sm text-muted-foreground">Influenciador</p>
                    <p className="font-medium">{influencer.name}</p>
                    <p className="text-sm text-muted-foreground">@{influencer.handle}</p>
                  </div>
                </div>
              )}

              {/* Client block removed per UX requirements */}

              {/* Campaign */}
              {campaignName && (
                <div className="flex items-center gap-3 p-3 bg-muted rounded-lg">
                  <Palette className="h-5 w-5 text-muted-foreground" />
                  <div>
                    <p className="text-sm text-muted-foreground">Campanha</p>
                    <p className="font-medium">{campaignName}</p>
                  </div>
                </div>
              )}

              {/* Format */}
              <div className="p-3 bg-muted rounded-lg">
                <p className="text-sm text-muted-foreground">Formato</p>
                <p className="font-medium">{formatLabel}</p>
              </div>

              {/* Caption */}
              {fullCaption && (
                <div className="p-3 bg-muted rounded-lg">
                  <div className="flex items-center justify-between mb-1">
                    <p className="text-sm text-muted-foreground">Legenda</p>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 px-2"
                      onClick={() => handleCopy(fullCaption, "caption")}
                    >
                      {copiedField === "caption" ? (
                        <Check className="h-4 w-4 text-green-500" />
                      ) : (
                        <Copy className="h-4 w-4" />
                      )}
                    </Button>
                  </div>
                  <p className="text-sm whitespace-pre-wrap">{fullCaption}</p>
                </div>
              )}

              {/* CTA */}
              {content.cta && (
                <div className="p-3 bg-muted rounded-lg">
                  <p className="text-sm text-muted-foreground">CTA</p>
                  <p className="text-sm">{content.cta}</p>
                </div>
              )}

              {/* Dates */}
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 bg-muted rounded-lg">
                  <p className="text-xs text-muted-foreground">Criado em</p>
                  <p className="text-sm font-medium">
                    {content.created_at && new Date(content.created_at).toLocaleString("pt-BR")}
                  </p>
                </div>
                {(content.approved_at || content.published_at) && (
                  <div className="p-3 bg-muted rounded-lg">
                    <p className="text-xs text-muted-foreground">
                      {content.published_at ? "Publicado em" : "Aprovado em"}
                    </p>
                    <p className="text-sm font-medium">
                      {new Date(content.published_at || content.approved_at).toLocaleString("pt-BR")}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Video Generation Modal */}
      {videoModalOpen && content && (
        <GenerateVideoModal
          open={videoModalOpen}
          onOpenChange={(open) => {
            setVideoModalOpen(open);
            if (!open) personCheck.reset();
          }}
          contentItem={{
            id: content.id,
            influencer_id: content.influencer_id,
            visual_asset_url: imageUrl,
            caption_v1: content.caption_v1 || content.caption_text,
            caption_v2: content.caption_v2,
            topic: content.topic || campaignName,
            hook_a: content.hook_a,
            type: content.type || 'FeedPost',
          }}
          influencer={influencer}
        />
      )}
    </>
  );
}