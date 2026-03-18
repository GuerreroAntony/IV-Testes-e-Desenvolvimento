import { useMemo, useState, useRef, useEffect } from "react";
import { FileText, Camera, Film, Image, Clock, AlertCircle, Check, RefreshCw, Trash2, X, Maximize2, Loader2, Upload, Download, Volume2, VolumeX, Play, Pause, Send, History, Users } from "lucide-react";
import { usePersonCountCheck } from "@/hooks/usePersonCountCheck";
import { SendShareboostButton } from "./SendShareboostButton";
import { PublishHistorySection } from "./PublishHistorySection";
import { PostMetricsMini } from "@/components/metrics/PostMetricsMini";
import { GenerateVideoModal } from "@/components/video/GenerateVideoModal";
import { useShareboostConnectionStatus } from "@/hooks/useContentItemMetrics";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { LanguageBadge } from "@/components/ui/LanguageBadge";
import { Separator } from "@/components/ui/separator";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { VideoDownloadModal } from "./VideoDownloadModal";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import {
  Dialog,
  DialogContent,
} from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { displayHandle } from "@/lib/handleUtils";

interface ContentDetailDrawerProps {
  item: any | null;
  influencer?: any;
  onClose: () => void;
  onApprove?: (id: string) => void;
  onRegenerate?: (item: any) => void;
  onDelete?: (id: string, influencerId: string) => void;
  onGenerateVideo?: (contentItemId: string, influencerName: string) => void;
  /** When true, hides all admin controls (regenerate buttons, similarity score, logs) */
  readOnly?: boolean;
}

const formatLabels: Record<string, string> = {
  StaticPhoto: "Feed 1:1",
  SelfiePhoto: "Feed 4:5",
  ReelVideo: "Reel 9:16",
  Carousel: "Carousel",
  Story: "Story 9:16",
  StoryVideo: "Story 9:16",
  TikTokVideo: "TikTok",
  YouTubeShort: "YT Short",
  YouTubeLong: "YT Video",
  VideoShort: "Video Short",
};

// Aspect ratio classes per format - matches server-side generation
const formatAspectClasses: Record<string, string> = {
  StaticPhoto: "aspect-square",          // 1:1
  SelfiePhoto: "aspect-[4/5]",           // 4:5
  Carousel: "aspect-square",              // 1:1
  Story: "aspect-[9/16]",                 // 9:16
  StoryVideo: "aspect-[9/16]",            // 9:16
  ReelVideo: "aspect-[9/16]",            // 9:16
  TikTokVideo: "aspect-[9/16]",          // 9:16
  YouTubeShort: "aspect-[9/16]",         // 9:16
  YouTubeLong: "aspect-video",           // 16:9
  VideoShort: "aspect-[9/16]",           // 9:16
};

const formatDimensions: Record<string, string> = {
  StaticPhoto: "1080 × 1080",
  SelfiePhoto: "1080 × 1350",
  Carousel: "1080 × 1080",
  Story: "1080 × 1920",
  StoryVideo: "1080 × 1920",
  ReelVideo: "1080 × 1920",
  TikTokVideo: "1080 × 1920",
  YouTubeShort: "1080 × 1920",
  YouTubeLong: "1920 × 1080",
  VideoShort: "1080 × 1920",
};

export function ContentDetailDrawer({
  item,
  influencer,
  onClose,
  onApprove,
  onRegenerate,
  onDelete,
  onGenerateVideo,
  readOnly = false,
}: ContentDetailDrawerProps) {
  const queryClient = useQueryClient();
  const { data: isShareboostConnected } = useShareboostConnectionStatus(item?.influencer_id);
  const [regeneratingImage, setRegeneratingImage] = useState(false);
  const [regeneratingVideo, setRegeneratingVideo] = useState(false);
  const [generatingReelVideo, setGeneratingReelVideo] = useState(false);
  const [videoModalOpen, setVideoModalOpen] = useState(false);
  const [imageLightboxOpen, setImageLightboxOpen] = useState(false);
  const [lightboxEnabled, setLightboxEnabled] = useState(false);
  const [replacingVideo, setReplacingVideo] = useState(false);
  const [downloadModalOpen, setDownloadModalOpen] = useState(false);
  const [isMuted, setIsMuted] = useState(true);
  const [isPlaying, setIsPlaying] = useState(true);
  const [previewMode, setPreviewMode] = useState<'image' | 'video'>('image');
  const videoInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const personCheck = usePersonCountCheck();

  const toggleMute = () => {
    if (videoRef.current) {
      videoRef.current.muted = !videoRef.current.muted;
      setIsMuted(videoRef.current.muted);
    }
  };

  const togglePlay = () => {
    if (videoRef.current) {
      if (videoRef.current.paused) {
        videoRef.current.play();
        setIsPlaying(true);
      } else {
        videoRef.current.pause();
        setIsPlaying(false);
      }
    }
  };

  // VideoShort uses different fields
  const isVideoShort = item?.type === 'VideoShort' || item?.format === 'VideoShort';
  // ReelVideo with a ready video (e.g. Talking Head child card)
  const isReelWithVideo = (item?.type === 'ReelVideo' || item?.format === 'ReelVideo') && item?.video_status === 'Ready' && !!item?.video_asset_url;
  const isVideoContent = isVideoShort || isReelWithVideo;
  const videoUrl = isVideoContent ? item?.video_asset_url : null;
  const isMp4 = isVideoContent && typeof videoUrl === 'string' && videoUrl.toLowerCase().includes('.mp4');

  // Talking head videos are now separate cards - no longer inline on the original
  const hasTalkingHeadVideo = false;
  const talkingHeadUrl = null;
  const talkingHeadIsMp4 = false;

  const hasVisual = isVideoContent
    ? (item?.video_status === "Ready" && !!videoUrl)
    : (item?.visual_status === "VisualGenerated" && item?.visual_asset_url);
  const isLocked = item?.visual_locked === true;
  const formatKey = item?.format || item?.type || "StaticPhoto";
  const aspectClass = formatAspectClasses[formatKey] || "aspect-square";
  const dimensions = formatDimensions[formatKey] || "1080 × 1080";
  
  // Similarity score (stored in visual_seed when <= 100)
  const similarityScore = item?.visual_seed && item.visual_seed <= 100 ? Math.round(item.visual_seed) : null;

  const handleRegenerateImage = async () => {
    if (!item?.id) return;
    try {
      setRegeneratingImage(true);
      const { error } = await supabase.functions.invoke("process-visual-queue", {
        body: { action: "retry-single", content_item_id: item.id },
      });
      if (error) throw error;
      toast.success("Imagem reprocessada (novo visual em geração)");
    } catch (e) {
      console.error(e);
      toast.error("Falha ao regenerar a imagem");
    } finally {
      setRegeneratingImage(false);
    }
  };

  const handleRegenerateVideo = async () => {
    if (!item?.influencer_id) return;
    try {
      setRegeneratingVideo(true);
      
      // Delete current content item and regenerate
      await supabase.from("content_items").delete().eq("id", item.id);
      
      const { error } = await supabase.functions.invoke("generate-video-short", {
        body: { 
          influencerId: item.influencer_id,
          objective: item.topic || "inspirar e engajar",
          skipAutomationCheck: true
        },
      });
      if (error) throw error;
      toast.success("Novo vídeo em geração!");
      onClose();
    } catch (e) {
      console.error(e);
      toast.error("Falha ao regenerar o vídeo");
    } finally {
      setRegeneratingVideo(false);
    }
  };

  const handleReplaceVideo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !item?.id || !item?.influencer_id) return;

    // Validate file
    if (!file.type.startsWith("video/")) {
      toast.error("Por favor, selecione um arquivo de vídeo válido");
      return;
    }
    if (file.size > 100 * 1024 * 1024) {
      toast.error("Arquivo muito grande. Máximo 100MB");
      return;
    }

    setReplacingVideo(true);
    try {
      // Upload new video
      const fileExt = file.name.split(".").pop()?.toLowerCase() || "mp4";
      const fileName = `${item.influencer_id}/${Date.now()}-replaced.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from("video-shorts")
        .upload(fileName, file, { cacheControl: "3600", upsert: false });

      if (uploadError) throw uploadError;

      const { data: urlData } = supabase.storage
        .from("video-shorts")
        .getPublicUrl(fileName);

      const newVideoUrl = urlData.publicUrl;

      // Update content item
      const { error: updateError } = await supabase
        .from("content_items")
        .update({
          video_asset_url: newVideoUrl,
          visual_asset_url: newVideoUrl,
          video_status: "Ready",
          visual_status: "VisualGenerated",
          source_type: "imported",
        })
        .eq("id", item.id);

      if (updateError) throw updateError;

      // Log activity
      await supabase.from("activity_logs").insert({
        influencer_id: item.influencer_id,
        event_type: "ContentGenerated",
        message: "Video replaced in Content Factory",
        payload: { content_id: item.id, new_video_url: newVideoUrl },
      });

      toast.success("Vídeo substituído com sucesso!");
      queryClient.invalidateQueries({ queryKey: ["content-items"] });
      onClose();
    } catch (error) {
      console.error("Video replacement failed:", error);
      toast.error("Falha ao substituir vídeo");
    } finally {
      setReplacingVideo(false);
      if (videoInputRef.current) videoInputRef.current.value = "";
    }
  };

  // Fetch related activity logs
  const { data: relatedLogs } = useQuery({
    queryKey: ["content-logs", item?.id],
    queryFn: async () => {
      if (!item?.id) return [];
      const { data, error } = await supabase
        .from("activity_logs")
        .select("*")
        .contains("payload", { content_id: item.id })
        .order("created_at", { ascending: false })
        .limit(10);
      if (error) throw error;
      return data || [];
    },
    enabled: !!item?.id,
  });

  // Avoid a common UX bug: if the user previously opened the lightbox,
  // the state may persist while switching between items, making it look like
  // "any click only opens the photo".
  // Also on mobile, the initial tap that opens the drawer can "land" on the
  // preview area after the drawer renders; we gate the lightbox for a moment.
  useEffect(() => {
    setImageLightboxOpen(false);
    setLightboxEnabled(false);
    setPreviewMode('image');
    setIsMuted(true);
    setIsPlaying(true);
    personCheck.reset();
    const t = window.setTimeout(() => setLightboxEnabled(true), 350);
    return () => window.clearTimeout(t);
  }, [item?.id]);

  if (!item) return null;

  return (
    <Drawer
      open={!!item}
      onOpenChange={(open) => {
        if (!open) {
          setImageLightboxOpen(false);
          onClose();
        }
      }}
    >
      <DrawerContent className="max-h-[90vh]">
        <DrawerHeader className="border-b border-border/50 pb-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              {item.format === "ReelVideo" || isVideoShort ? (
                <Film className="h-5 w-5 text-primary" />
              ) : item.type === "Story" ? (
                <Camera className="h-5 w-5 text-info" />
              ) : (
                <Image className="h-5 w-5 text-primary" />
              )}
              <div>
                <DrawerTitle className="text-lg">
                  {formatLabels[item.format] || item.type} Preview
                </DrawerTitle>
                <DrawerDescription className="flex flex-wrap items-center gap-2">
                  {displayHandle(influencer?.handle)} · {item.day_key}
                  <LanguageBadge language={item.language} />
                  <span className="text-xs text-muted-foreground sm:hidden">Role para ver o texto abaixo</span>
                </DrawerDescription>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <StatusBadge status={item.status.toLowerCase() as any} />
              <DrawerClose asChild>
                <Button variant="ghost" size="icon">
                  <X className="h-4 w-4" />
                </Button>
              </DrawerClose>
            </div>
          </div>
        </DrawerHeader>

        <div className="flex-1 p-4 max-h-[60vh] overflow-y-auto overscroll-contain [-webkit-overflow-scrolling:touch]">
          <div className="grid md:grid-cols-2 gap-6">
            {/* Visual Column - Full content preview (no crop) */}
            <div className="space-y-4">
              {/* Universal Preview Container */}
              <div className="flex flex-col items-center">
                {/* Image/Video toggle when talking head video is available */}
                {hasTalkingHeadVideo && hasVisual && (
                  <div className="flex items-center gap-1 mb-3 bg-muted/80 rounded-lg p-1">
                    <Button
                      variant={previewMode === 'image' ? 'default' : 'ghost'}
                      size="sm"
                      className="h-7 text-xs gap-1.5"
                      onClick={() => setPreviewMode('image')}
                    >
                      <Image className="h-3 w-3" />
                      Imagem
                    </Button>
                    <Button
                      variant={previewMode === 'video' ? 'default' : 'ghost'}
                      size="sm"
                      className="h-7 text-xs gap-1.5"
                      onClick={() => setPreviewMode('video')}
                    >
                      <Film className="h-3 w-3" />
                      Vídeo
                    </Button>
                  </div>
                )}

                {!hasTalkingHeadVideo && (
                  <div className="flex items-center gap-2 mb-2">
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Badge variant="outline" className="text-xs border-muted-foreground/30 cursor-help">
                            <Maximize2 className="h-3 w-3 mr-1" />
                            Full content preview
                          </Badge>
                        </TooltipTrigger>
                        <TooltipContent side="bottom" className="max-w-[250px]">
                          <p className="text-xs">This preview shows the entire generated asset. Final platform rendering may vary.</p>
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                  </div>
                )}
                
                <div className={`relative w-full ${formatKey === 'Story' || formatKey === 'ReelVideo' || formatKey === 'TikTokVideo' || formatKey === 'YouTubeShort' || formatKey === 'VideoShort' ? 'max-w-[270px]' : 'max-w-[400px]'} mx-auto`}>
                  {/* Preview container */}
                  <div 
                    className={`rounded-xl overflow-hidden bg-muted/50 border-2 ${isLocked ? 'border-green-500/30' : 'border-border/50'} shadow-lg flex items-center justify-center ${hasVisual ? '' : aspectClass} ${hasVisual && previewMode === 'image' ? 'cursor-pointer hover:border-primary/50 transition-colors group' : ''}`}
                    onClick={
                      hasVisual && previewMode === 'image'
                        ? () => {
                            if (!lightboxEnabled) return;
                            setImageLightboxOpen(true);
                          }
                        : undefined
                    }
                  >
                    {hasVisual ? (
                      <>
                        {isVideoContent ? (
                          isMp4 ? (
                            <div className="relative w-full h-full flex items-center justify-center">
                              <video
                                ref={videoRef}
                                src={videoUrl}
                                autoPlay
                                muted={isMuted}
                                loop
                                playsInline
                                className="max-w-full max-h-full object-contain"
                                poster={item.visual_asset_url}
                              />
                              <div className="absolute bottom-2 right-2 flex gap-2">
                                <Button variant="secondary" size="icon" className="h-10 w-10 bg-black/60 hover:bg-black/80 backdrop-blur-sm border-0" onClick={(e) => { e.stopPropagation(); togglePlay(); }}>
                                  {isPlaying ? <Pause className="h-5 w-5 text-white" /> : <Play className="h-5 w-5 text-white" />}
                                </Button>
                                <Button variant="secondary" size="icon" className="h-10 w-10 bg-black/60 hover:bg-black/80 backdrop-blur-sm border-0" onClick={(e) => { e.stopPropagation(); toggleMute(); }}>
                                  {isMuted ? <VolumeX className="h-5 w-5 text-white" /> : <Volume2 className="h-5 w-5 text-white" />}
                                </Button>
                              </div>
                            </div>
                          ) : (
                            <img src={typeof videoUrl === 'string' ? videoUrl : item.visual_asset_url} alt={item.topic || "Preview do VideoShort"} className="max-w-full max-h-full object-contain" />
                          )
                        ) : previewMode === 'video' && hasTalkingHeadVideo ? (
                          <div className="relative w-full h-full flex items-center justify-center">
                            <video
                              ref={videoRef}
                              src={talkingHeadUrl!}
                              autoPlay
                              muted={isMuted}
                              loop
                              playsInline
                              className="max-w-full max-h-full object-contain"
                              poster={item.visual_asset_url}
                            />
                            <div className="absolute bottom-2 right-2 flex gap-2">
                              <Button variant="secondary" size="icon" className="h-10 w-10 bg-black/60 hover:bg-black/80 backdrop-blur-sm border-0" onClick={(e) => { e.stopPropagation(); togglePlay(); }}>
                                {isPlaying ? <Pause className="h-5 w-5 text-white" /> : <Play className="h-5 w-5 text-white" />}
                              </Button>
                              <Button variant="secondary" size="icon" className="h-10 w-10 bg-black/60 hover:bg-black/80 backdrop-blur-sm border-0" onClick={(e) => { e.stopPropagation(); toggleMute(); }}>
                                {isMuted ? <VolumeX className="h-5 w-5 text-white" /> : <Volume2 className="h-5 w-5 text-white" />}
                              </Button>
                            </div>
                          </div>
                        ) : (
                          <img
                            src={item.visual_asset_url}
                            alt={item.topic || "Content visual"}
                            className="max-w-full max-h-full object-contain"
                          />
                        )}
                        {/* Hover overlay - only for image mode (non-video) */}
                        {!isVideoContent && previewMode === 'image' && (
                          <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                            <Maximize2 className="h-8 w-8 text-white" />
                          </div>
                        )}
                      </>
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center gap-3 text-muted-foreground">
                        {item.visual_status === "VisualFailed" ? (
                          <>
                            <AlertCircle className="h-10 w-10 text-destructive/70" />
                            <span className="text-xs text-center px-4">Visual generation failed</span>
                            {item.visual_error && (
                              <span className="text-xs text-destructive/70 max-w-[200px] text-center">
                                {item.visual_error}
                              </span>
                            )}
                          </>
                        ) : item.visual_status === "VisualQueued" || item.visual_status === "VisualGenerating" ? (
                          <>
                            <Clock className="h-10 w-10 animate-pulse" />
                            <span className="text-xs">
                              {item.visual_status === "VisualGenerating" ? "Generating..." : "Queued"}
                            </span>
                          </>
                        ) : (
                          <>
                            <Clock className="h-10 w-10 opacity-50" />
                            <span className="text-xs">Visual pending</span>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                  
                  {/* Download buttons */}
                  {hasVisual && (
                    <div className="flex justify-center gap-2 mt-3">
                      {item.visual_asset_url && (
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-7 text-xs gap-1.5"
                          onClick={async () => {
                            const { downloadFile } = await import("@/lib/downloadUtils");
                            await downloadFile(
                              item.visual_asset_url,
                              `${displayHandle(influencer?.handle)}-${item.day_key || 'content'}-image.png`
                            );
                          }}
                        >
                          <Download className="h-3 w-3" />
                          Imagem
                        </Button>
                      )}
                      {/* Talking head videos are now separate cards - no download/delete here */}
                      {isVideoContent && videoUrl && (
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-7 text-xs gap-1.5"
                          onClick={async () => {
                            toast.info('Baixando vídeo...');
                            const { downloadFile } = await import("@/lib/downloadUtils");
                            await downloadFile(
                              videoUrl,
                              `${displayHandle(influencer?.handle)}-${item.day_key || 'content'}-video.mp4`
                            );
                          }}
                        >
                          <Download className="h-3 w-3" />
                          Vídeo
                        </Button>
                      )}
                    </div>
                  )}

                  {/* Format, lock, and similarity indicators */}
                  <div className="flex justify-center gap-2 mt-2 flex-wrap">
                    <Badge variant="outline" className="text-[10px] border-primary/30 text-primary">
                      {dimensions}
                    </Badge>
                    <Badge variant="outline" className="text-[10px] border-primary/30 text-primary">
                      {formatLabels[formatKey]}
                    </Badge>
                    {!readOnly && similarityScore && (
                      <Badge 
                        variant="outline" 
                        className={`text-[10px] ${
                          similarityScore >= 85 
                            ? 'bg-green-500/10 text-green-600 border-green-500/30' 
                            : similarityScore >= 75 
                              ? 'bg-yellow-500/10 text-yellow-600 border-yellow-500/30'
                              : 'bg-red-500/10 text-red-600 border-red-500/30'
                        }`}
                      >
                        Face: {similarityScore}%
                      </Badge>
                    )}
                    {isLocked && (
                      <Badge variant="outline" className="text-[10px] border-green-500/30 text-green-600 bg-green-500/10">
                        🔒 Locked
                      </Badge>
                    )}
                  </div>
                </div>
              </div>
              {/* Visual Metadata */}
              <div className="flex flex-wrap gap-2">
                {item.visual_provider && item.visual_provider !== "None" && (
                  <Badge variant="outline" className="border-primary/30">
                    Provider: {item.visual_provider === "LovableAI" ? "InfluencerAI" : item.visual_provider}
                  </Badge>
                )}
                {item.visual_asset_type && (
                  <Badge variant="secondary">
                    {item.visual_asset_type}
                  </Badge>
                )}
                {item.approval_status && (
                  <Badge variant={item.approval_status === "AutoApproved" ? "default" : "secondary"}>
                    {item.approval_status}
                  </Badge>
                )}
              </div>

              {/* Media Prompt */}
              {item.media_prompt && (
                <div>
                  <p className="text-xs text-muted-foreground mb-1.5 font-medium">Media Prompt</p>
                  <p className="text-sm bg-primary/5 border border-primary/20 p-3 rounded-lg whitespace-pre-wrap">
                    {item.media_prompt}
                  </p>
                </div>
              )}
            </div>

            {/* Text Column */}
            <div className="space-y-4">
              {/* Topic */}
              {item.topic && (
                <div>
                  <p className="text-xs text-muted-foreground mb-1">Topic</p>
                  <p className="font-medium">{item.topic}</p>
                </div>
              )}

              {/* Hooks */}
              {item.hook_a && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <p className="text-xs text-muted-foreground mb-1">Hook A</p>
                    <p className="text-sm">{item.hook_a}</p>
                  </div>
                  {item.hook_b && (
                    <div>
                      <p className="text-xs text-muted-foreground mb-1">Hook B</p>
                      <p className="text-sm">{item.hook_b}</p>
                    </div>
                  )}
                </div>
              )}

              {/* Captions */}
              {(item.caption_v1 || item.caption_v2 || item.caption_v3) && (
                <div>
                  <p className="text-xs text-muted-foreground mb-2">Legendas</p>
                  <div className="space-y-3">
                    {item.caption_v1 && (
                      <div className="bg-muted/20 p-3 rounded-lg">
                        <p className="text-xs text-muted-foreground mb-1">V1</p>
                        <p className="text-sm whitespace-pre-wrap">{item.caption_v1}</p>
                      </div>
                    )}
                    {item.caption_v2 && (
                      <div className="bg-muted/20 p-3 rounded-lg">
                        <p className="text-xs text-muted-foreground mb-1">V2</p>
                        <p className="text-sm whitespace-pre-wrap">{item.caption_v2}</p>
                      </div>
                    )}
                    {item.caption_v3 && (
                      <div className="bg-muted/20 p-3 rounded-lg">
                        <p className="text-xs text-muted-foreground mb-1">V3</p>
                        <p className="text-sm whitespace-pre-wrap">{item.caption_v3}</p>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {item.cta && (
                <div>
                  <p className="text-xs text-muted-foreground mb-1">CTA</p>
                  <p className="text-sm">{item.cta}</p>
                </div>
              )}

              {item.hashtags && (
                <div>
                  <p className="text-xs text-muted-foreground mb-1">Hashtags</p>
                  <p className="text-sm text-primary/80">{item.hashtags}</p>
                </div>
              )}

              <Separator />

              {/* Related Logs - hide in readOnly mode */}
              {!readOnly && relatedLogs && relatedLogs.length > 0 && (
                <div>
                  <p className="text-xs text-muted-foreground mb-2">Related Logs</p>
                  <div className="space-y-1.5 max-h-32 overflow-y-auto">
                    {relatedLogs.map((log: any) => (
                      <div key={log.id} className="text-xs bg-muted/20 p-2 rounded flex items-center justify-between">
                        <span className="text-muted-foreground">{log.event_type}</span>
                        <span className="text-muted-foreground/70">
                          {new Date(log.created_at).toLocaleTimeString()}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Post-level metrics (only for Published items connected to Shareboost) */}
            {item?.status === "Published" && isShareboostConnected && item && (
              <div className="space-y-1">
                <p className="text-xs text-muted-foreground font-medium">Desempenho do Post</p>
                <PostMetricsMini
                  contentItemId={item.id}
                  isConnected={isShareboostConnected}
                />
              </div>
            )}

            {/* Publish History */}
            {!readOnly && item && (
              <PublishHistorySection contentItemId={item.id} />
            )}
          </div>
        </div>

        {/* Footer with action buttons - hidden in readOnly mode */}
        {!readOnly && (
          <DrawerFooter className="border-t border-border/50 pt-4">
            <div className="flex justify-between items-center">
              {isLocked && (
                <span className="text-xs text-muted-foreground">
                  🔒 Visual locked at {item.visual_locked_at ? new Date(item.visual_locked_at).toLocaleDateString() : "generation"}
                </span>
              )}
              <div className="flex gap-2 ml-auto">
                {onDelete && (
                  <Button
                    variant="outline"
                    onClick={() => onDelete(item.id, item.influencer_id)}
                    className="gap-1 text-destructive hover:bg-destructive/10"
                  >
                    <Trash2 className="h-4 w-4" /> Delete
                  </Button>
                )}
                {onRegenerate && (
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button
                          variant="outline"
                          onClick={() => onRegenerate(item)}
                          className="gap-1"
                        >
                          <RefreshCw className="h-4 w-4" />
                          Regenerar Texto
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent>
                        <p className="text-xs">
                          Refaz apenas o texto (legenda/CTA/hashtags). A imagem atual é mantida.
                        </p>
                      </TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                )}

                {isVideoShort && (
                  <>
                    {/* Hidden file input for video replacement */}
                    <input
                      type="file"
                      ref={videoInputRef}
                      accept="video/*"
                      className="hidden"
                      onChange={handleReplaceVideo}
                    />
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button
                            variant="outline"
                            onClick={() => videoInputRef.current?.click()}
                            disabled={replacingVideo}
                            className="gap-1"
                          >
                            {replacingVideo ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Upload className="h-4 w-4" />
                            )}
                            Substituir Vídeo
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>
                          <p className="text-xs">
                            Faz upload de um novo vídeo mantendo a legenda e metadados.
                          </p>
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button
                            variant="outline"
                            onClick={handleRegenerateVideo}
                            disabled={regeneratingVideo}
                            className="gap-1"
                          >
                            {regeneratingVideo ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Film className="h-4 w-4" />
                            )}
                            Regenerar Vídeo
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>
                          <p className="text-xs">
                            Gera um novo vídeo com o Identity Pack atual.
                          </p>
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                    {videoUrl && (
                      <TooltipProvider>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Button
                              variant="outline"
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                setDownloadModalOpen(true);
                              }}
                              className="gap-1"
                            >
                              <Download className="h-4 w-4" />
                              Download
                            </Button>
                          </TooltipTrigger>
                          <TooltipContent>
                            <p className="text-xs">
                              Baixar o vídeo para seu dispositivo.
                            </p>
                          </TooltipContent>
                        </Tooltip>
                      </TooltipProvider>
                    )}
                  </>
                )}
                {!isVideoShort && (
                  <>
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button
                            variant="outline"
                            onClick={handleRegenerateImage}
                            disabled={regeneratingImage}
                            className="gap-1"
                          >
                            {regeneratingImage ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Image className="h-4 w-4" />
                            )}
                            Regenerar Imagem
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>
                          <p className="text-xs">
                            Gera uma nova imagem e aplica as proporções corretas do formato (ex.: Story 9:16).
                          </p>
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                    {item && item.visual_asset_url && (formatKey === 'ReelVideo' || formatKey === 'Story' || formatKey === 'StoryVideo') && (
                      <div className="flex items-center gap-2">
                        {personCheck.result && !personCheck.result.suitable_for_talking_head && (
                          <Badge variant="outline" className="text-xs bg-destructive/10 text-destructive border-destructive/30 gap-1">
                            <Users className="h-3 w-3" />
                            {personCheck.result.person_count} pessoas detectadas
                          </Badge>
                        )}
                        <TooltipProvider>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button
                                variant="outline"
                                onClick={async () => {
                                  if (!item.visual_asset_url) return;
                                  const result = await personCheck.analyze(item.visual_asset_url);
                                  if (result.person_count === null) {
                                    toast.error('Não foi possível analisar a imagem. Tente novamente.');
                                  } else if (result.suitable_for_talking_head) {
                                    setVideoModalOpen(true);
                                  } else {
                                    toast.error(`Imagem com ${result.person_count} pessoas detectadas. Talking Head funciona melhor com apenas 1 pessoa.`);
                                  }
                                }}
                                disabled={personCheck.isAnalyzing}
                                className={`gap-1 ${personCheck.result && !personCheck.result.suitable_for_talking_head 
                                  ? 'border-destructive/50 text-destructive hover:bg-destructive/10' 
                                  : 'border-primary/50 hover:bg-primary/10'}`}
                              >
                                {personCheck.isAnalyzing ? (
                                  <Loader2 className="h-4 w-4 animate-spin" />
                                ) : (
                                  <Film className="h-4 w-4" />
                                )}
                                {personCheck.isAnalyzing ? 'Analisando...' : 'Gerar Vídeo (Talking Head)'}
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent>
                              <p className="text-xs">
                                {personCheck.result && personCheck.result.person_count === null
                                  ? 'Falha na análise — clique para tentar novamente'
                                  : personCheck.result && !personCheck.result.suitable_for_talking_head
                                    ? 'Imagem com múltiplas pessoas — Talking Head não recomendado'
                                    : 'Analisa a imagem e cria um novo card de vídeo Reel usando Avatar IV.'}
                              </p>
                            </TooltipContent>
                          </Tooltip>
                        </TooltipProvider>
                      </div>
                    )}
                  </>
                )}
                {onApprove && (
                  <Button
                    onClick={() => onApprove(item.id)}
                    className="gap-1"
                    disabled={item.status === "Approved" || item.status === "Scheduled"}
                  >
                    <Check className="h-4 w-4" /> Approve
                  </Button>
                )}
                {!readOnly && item && (
                  <SendShareboostButton
                    contentItemId={item.id}
                    influencerId={item.influencer_id}
                    hasMedia={!!(item.visual_asset_url || item.video_asset_url)}
                  />
                )}
              </div>
            </div>
          </DrawerFooter>
        )}
      </DrawerContent>

      {/* Image Lightbox */}
      <Dialog open={imageLightboxOpen} onOpenChange={setImageLightboxOpen}>
        <DialogContent className="max-w-[95vw] max-h-[95vh] p-2 bg-black/95 border-none">
          <div className="flex items-center justify-center w-full h-full">
            {hasVisual && (
              <img
                src={item.visual_asset_url}
                alt={item.topic || "Content visual"}
                className="max-w-full max-h-[90vh] object-contain"
              />
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Video Download Modal */}
      {videoUrl && (
        <VideoDownloadModal
          isOpen={downloadModalOpen}
          onClose={() => setDownloadModalOpen(false)}
          videoUrl={videoUrl}
          thumbnailUrl={item?.visual_asset_url}
          fileName={`video-${item?.id || 'download'}.mp4`}
          influencerName={influencer?.name}
        />
      )}

      {/* Generate Video Modal (Talking Head) */}
      {item && (
        <GenerateVideoModal
          open={videoModalOpen}
          onOpenChange={setVideoModalOpen}
          contentItem={{
            id: item.id,
            influencer_id: item.influencer_id,
            visual_asset_url: item.visual_asset_url,
            caption_v1: item.caption_v1,
            caption_v2: item.caption_v2,
            topic: item.topic,
            hook_a: item.hook_a,
            type: item.type,
          }}
          influencer={influencer}
        />
      )}
    </Drawer>
  );
}
