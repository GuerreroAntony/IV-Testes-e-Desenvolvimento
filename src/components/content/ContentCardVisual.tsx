import { FileText, Camera, Film, Image, Eye, Clock, Loader2, AlertCircle, RefreshCw, Maximize2, Calendar, Trash2, Volume2, VolumeX, Play, Pause } from "lucide-react";
import { PublishNowButton } from "./PublishNowButton";
import { ContentCardMetricsMini } from "@/components/metrics/ContentCardMetricsMini";
import { format } from "date-fns";
import { Badge } from "@/components/ui/badge";
import { NicheBadge } from "@/components/ui/NicheBadge";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { LanguageBadge } from "@/components/ui/LanguageBadge";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { ProfilePhotoLightbox } from "@/components/ui/ProfilePhotoLightbox";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useState, useRef, useEffect, memo, forwardRef } from "react";
import { displayHandle } from "@/lib/handleUtils";

interface ContentCardVisualProps {
  item: any;
  influencer?: any;
  onClick?: () => void;
  onRefresh?: () => void;
  onDelete?: (contentId: string, influencerId: string) => void;
  hideSimilarityScore?: boolean;
  /** When true, hides hover effects, date, and makes card non-interactive */
  readOnly?: boolean;
}

type ContentCardVisualInnerProps = ContentCardVisualProps & {
  forwardedRef?: React.Ref<HTMLDivElement>;
};

const formatIcons: Record<string, any> = {
  StaticPhoto: Image,
  SelfiePhoto: Camera,
  ReelVideo: Film,
  Carousel: FileText,
  Story: Camera,
  TikTokVideo: Film,
  YouTubeShort: Film,
  YouTubeLong: Film,
  VideoShort: Film,
};

const formatLabels: Record<string, string> = {
  StaticPhoto: "Feed 1:1",
  SelfiePhoto: "Feed 4:5",
  ReelVideo: "Reel 9:16",
  Carousel: "Carousel",
  Story: "Story 9:16",
  StoryVideo: "Story 9:16",
  TikTokVideo: "TikTok 9:16",
  YouTubeShort: "YT Short 9:16",
  YouTubeLong: "YT Video",
  VideoShort: "Reel 9:16",
};

// Aspect ratio classes per format - using explicit ratios for proper rendering
const formatAspectClasses: Record<string, string> = {
  StaticPhoto: "aspect-square",               // 1:1
  SelfiePhoto: "aspect-feed-portrait",        // 4:5
  Carousel: "aspect-square",                  // 1:1
  Story: "aspect-portrait",                   // 9:16 (tall vertical)
  StoryVideo: "aspect-portrait",              // 9:16 (tall vertical)
  ReelVideo: "aspect-portrait",               // 9:16 (tall vertical)
  TikTokVideo: "aspect-portrait",             // 9:16 (tall vertical)
  YouTubeShort: "aspect-portrait",            // 9:16 (tall vertical)
  YouTubeLong: "aspect-video",                // 16:9
  VideoShort: "aspect-portrait",              // 9:16 (tall vertical)
};

type MergedRef<T> = React.Ref<T> | undefined;

function setMergedRefs<T>(value: T, ...refs: MergedRef<T>[]) {
  refs.forEach((ref) => {
    if (!ref) return;
    if (typeof ref === "function") {
      ref(value);
      return;
    }
    try {
      (ref as React.MutableRefObject<T>).current = value;
    } catch {
      // ignore
    }
  });
}

function ContentCardVisualInner({
  item,
  influencer,
  onClick,
  onRefresh,
  onDelete,
  hideSimilarityScore,
  readOnly = false,
  forwardedRef,
}: ContentCardVisualInnerProps) {
  const [retrying, setRetrying] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [isVisible, setIsVisible] = useState(false);
   // Always start muted - user can unmute via speaker icon
   const [isMuted, setIsMuted] = useState(true);
  const [isPlaying, setIsPlaying] = useState(true);
  const cardRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  const toggleMute = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (videoRef.current) {
      videoRef.current.muted = !videoRef.current.muted;
      setIsMuted(videoRef.current.muted);
    }
  };

  const togglePlay = (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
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

  // Lazy loading with Intersection Observer
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          setIsVisible(entry.isIntersecting);
          // Pause video when card leaves viewport
          if (!entry.isIntersecting && videoRef.current) {
            videoRef.current.pause();
          }
        });
      },
      { rootMargin: "100px", threshold: 0.1 }
    );

    if (cardRef.current) {
      observer.observe(cardRef.current);
    }

    return () => observer.disconnect();
  }, []);
  
  // Determine format key
  const formatKey = item.format || item.type || "StaticPhoto";
  const FormatIcon = formatIcons[formatKey] || FileText;
  const formatLabel = formatLabels[formatKey] || formatKey;
  const aspectClass = formatAspectClasses[formatKey] || "aspect-square";
  
  // Visual status checks - VideoShort uses video_asset_url and video_status
  const isVideoShort = item.type === 'VideoShort' || item.format === 'VideoShort';
  // Check if ANY content type has a video attached (FeedPost with video, VideoShort, etc.)
  const hasAttachedVideo = item.video_status === "Ready" && !!item.video_asset_url;
  const videoUrl = hasAttachedVideo ? item.video_asset_url : null;
  const isVideoFile =
    hasAttachedVideo &&
    typeof videoUrl === "string" &&
    /\.(mp4|mov|webm)(\?|$)/i.test(videoUrl);

  // Demo items always have visual ready
  const isDemo = item.isDemo === true;
  // Content has visual if: has image OR has video (for any content type)
  const hasVisual = isDemo || hasAttachedVideo || (item.visual_status === "VisualGenerated" && item.visual_asset_url);
  const isQueued = item.visual_status === "VisualQueued";
  const isGenerating = item.video_status === "Generating" || item.visual_status === "VisualGenerating";
  const isFailed = item.video_status === "Failed" || item.visual_status === "VisualFailed";
  const isContextMismatch = isFailed && (item.visual_error?.includes("Context mismatch") || item.video_error?.includes("Context mismatch"));
  const isLocked = item.visual_locked === true;

  // Influencer info
  const influencerName = influencer?.name || "Unknown";
  const influencerHandle = displayHandle(influencer?.handle);
  const profilePhotoUrl = influencer?.profile_photo_url;
  const initials = influencerName.split(" ").map((n: string) => n[0]).join("").substring(0, 2).toUpperCase();

  const handleRetry = async (e: React.MouseEvent) => {
    e.stopPropagation();
    setRetrying(true);
    try {
      const { error } = await supabase.functions.invoke("process-visual-queue", {
        body: { action: "retry-single", content_item_id: item.id },
      });

      if (error) throw error;
      toast.success("Visual queued for retry");
      onRefresh?.();
    } catch (error) {
      console.error("Retry failed:", error);
      toast.error("Failed to retry");
    } finally {
      setRetrying(false);
    }
  };

  const handleAvatarClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (profilePhotoUrl) {
      setLightboxOpen(true);
    }
  };

  const getVisualStatusBadge = () => {
    // Voice status indicator
    const voiceStatus = item.voice_status;
    
    if (isQueued) {
      return (
        <Badge variant="outline" className="bg-yellow-500/10 text-yellow-500 border-yellow-500/20 text-[10px]">
          <Clock className="h-2.5 w-2.5 mr-1" />
          Queued
        </Badge>
      );
    }
    if (isGenerating) {
      return (
        <Badge variant="outline" className="bg-blue-500/10 text-blue-500 border-blue-500/20 text-[10px]">
          <Loader2 className="h-2.5 w-2.5 mr-1 animate-spin" />
          Generating
        </Badge>
      );
    }
    if (isFailed) {
      return (
        <Badge variant="outline" className="bg-red-500/10 text-red-500 border-red-500/20 text-[10px]">
          <AlertCircle className="h-2.5 w-2.5 mr-1" />
          Failed
        </Badge>
      );
    }
    return null;
  };

  const getAssetStatusBadges = () => {
    const badges = [];
    
    // For VideoShort: prioritize showing "9:16" and "Áudio" badges
    if (isVideoShort) {
      // Always show 9:16 format for VideoShort
      badges.push(
        <Badge key="format" variant="outline" className="bg-purple-500/10 text-purple-600 border-purple-500/20 text-[9px]">
          9:16
        </Badge>
      );
      
      // Video ready
      if (item.video_status === "Ready" && item.video_asset_url) {
        badges.push(
          <Badge key="vid" variant="outline" className="bg-green-500/10 text-green-600 border-green-500/20 text-[9px]">
            <Film className="h-2.5 w-2.5 mr-0.5" />
            Video
          </Badge>
        );
      }
      
      // Audio/Voice ready - show as "Áudio" for Portuguese context
      if (item.voice_status === "Ready" && item.voice_audio_url) {
        badges.push(
          <Badge key="audio" variant="outline" className="bg-blue-500/10 text-blue-600 border-blue-500/20 text-[9px]">
            🔊 Áudio
          </Badge>
        );
      } else if (item.voice_status === "Failed") {
        badges.push(
          <Badge key="audio" variant="outline" className="bg-red-500/10 text-red-600 border-red-500/20 text-[9px]">
            ⚠ Sem Áudio
          </Badge>
        );
      }
      
      return badges;
    }
    
    // For other content types (FeedPost, Story, etc.)
    // Image ready
    if (item.visual_status === "VisualGenerated" && item.visual_asset_url) {
      badges.push(
        <Badge key="img" variant="outline" className="bg-green-500/10 text-green-600 border-green-500/20 text-[9px]">
          <Image className="h-2.5 w-2.5 mr-0.5" />
          Img
        </Badge>
      );
    }
    
    // Video ready (attached to FeedPost)
    if (item.video_status === "Ready" && item.video_asset_url) {
      badges.push(
        <Badge key="vid" variant="outline" className="bg-green-500/10 text-green-600 border-green-500/20 text-[9px]">
          <Film className="h-2.5 w-2.5 mr-0.5" />
          Video
        </Badge>
      );
    }
    
    // Voice status
    if (item.voice_status === "Ready" && item.voice_audio_url) {
      badges.push(
        <Badge key="voice" variant="outline" className="bg-green-500/10 text-green-600 border-green-500/20 text-[9px]">
          Voice
        </Badge>
      );
    } else if (item.voice_status === "NeedsVoiceSetup") {
      badges.push(
        <Badge key="voice" variant="outline" className="bg-yellow-500/10 text-yellow-600 border-yellow-500/20 text-[9px]">
          Needs Voice
        </Badge>
      );
    }
    
    return badges;
  };

  return (
    <>
      <div
        ref={(node) => {
          cardRef.current = node;
          if (node) setMergedRefs(node, forwardedRef);
        }}
        onClick={readOnly || isGenerating ? undefined : onClick}
        className={`rounded-lg border border-border/50 bg-card/50 transition-all overflow-hidden ${
          readOnly || isGenerating ? '' : 'hover:border-primary/30 hover:bg-card cursor-pointer group'
        }`}
      >
        {/* Influencer Header */}
        <div className="p-2.5 flex items-center gap-2 border-b border-border/30">
          <Avatar 
            className="h-8 w-8 ring-2 ring-primary/20 cursor-pointer hover:ring-primary/50 transition-all"
            onClick={handleAvatarClick}
          >
            <AvatarImage src={profilePhotoUrl} alt={influencerName} />
            <AvatarFallback className="text-xs bg-primary/10 text-primary">
              {initials}
            </AvatarFallback>
          </Avatar>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-medium truncate">{influencerName}</p>
            <p className="text-[10px] text-muted-foreground font-mono truncate">{influencerHandle}</p>
          </div>
          <div className="flex items-center gap-1">
            <StatusBadge status={item.status.toLowerCase() as any} />
            {onDelete && (
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDelete(item.id, item.influencer_id);
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>
                    <p className="text-xs">Deletar conteúdo</p>
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            )}
          </div>
        </div>

        {/* Visual Thumbnail - Format-specific aspect ratio, media always fills with cover */}
        <div className={`relative bg-muted/20 overflow-hidden rounded-none ${aspectClass}`}>
          {!isVisible ? (
            <div className="absolute inset-0 bg-muted animate-pulse" />
          ) : hasVisual ? (
            hasAttachedVideo && isVideoFile ? (
              <div className="absolute inset-0">
                <video
                  ref={videoRef}
                  src={videoUrl}
                  className="absolute inset-0 w-full h-full object-cover"
                  style={{ objectFit: 'cover', objectPosition: 'center' }}
                  autoPlay
                  muted={isMuted}
                  loop
                  playsInline
                  preload="metadata"
                  poster={item.visual_asset_url}
                />
                {/* Video Controls */}
                <div className="absolute bottom-2 right-2 flex flex-col gap-1 z-10">
                  <Button
                    variant="secondary"
                    size="icon"
                    className="h-8 w-8 bg-black/60 hover:bg-black/80 backdrop-blur-sm border-0"
                    onClick={togglePlay}
                  >
                    {isPlaying ? (
                      <Pause className="h-4 w-4 text-white" />
                    ) : (
                      <Play className="h-4 w-4 text-white" />
                    )}
                  </Button>
                  <Button
                    variant="secondary"
                    size="icon"
                    className="h-8 w-8 bg-black/60 hover:bg-black/80 backdrop-blur-sm border-0"
                    onClick={(e) => {
                      e.stopPropagation();
                      e.preventDefault();
                      toggleMute(e);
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
            ) : item.visual_asset_url ? (
              <img
                src={item.visual_asset_url}
                alt="Asset preview"
                className="absolute inset-0 w-full h-full object-cover"
                style={{ objectFit: 'cover', objectPosition: 'center' }}
                loading="lazy"
              />
            ) : hasAttachedVideo && videoUrl ? (
              <img
                src={typeof videoUrl === 'string' ? videoUrl : '/placeholder.svg'}
                alt="Video preview"
                className="absolute inset-0 w-full h-full object-cover"
                style={{ objectFit: 'cover', objectPosition: 'center' }}
                loading="lazy"
              />
            ) : null
          ) : isQueued ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-yellow-500">
              <Clock className="h-8 w-8" />
              <span className="text-xs">In queue...</span>
            </div>
          ) : isGenerating ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-blue-500">
              <Loader2 className="h-8 w-8 animate-spin" />
              <span className="text-xs">{isVideoShort ? 'Generating video...' : 'Generating...'}</span>
            </div>
          ) : isFailed ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-destructive">
              <AlertCircle className="h-8 w-8" />
              <span className="text-xs text-center px-2">
                {isContextMismatch ? "Context mismatch" : "Failed"}
              </span>
              {!isVideoShort && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleRetry}
                  disabled={retrying}
                  className="mt-1 border-destructive/50 text-destructive hover:bg-destructive/10"
                >
                  {retrying ? (
                    <Loader2 className="h-3 w-3 mr-1 animate-spin" />
                  ) : (
                    <RefreshCw className="h-3 w-3 mr-1" />
                  )}
                  Retry
                </Button>
              )}
            </div>
          ) : (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-muted-foreground">
              <Clock className="h-8 w-8 opacity-50" />
              <span className="text-xs">Pending</span>
            </div>
          )}
          
          {/* Minimal overlay badges - format type only */}
          <div className="absolute top-2 left-2 flex flex-col gap-1">
            <Badge variant="secondary" className="bg-black/60 backdrop-blur-sm text-white text-[10px] border-0">
              <FormatIcon className="h-3 w-3 mr-1" />
              {formatLabel}
            </Badge>
            {isVideoShort && item.video_duration_seconds && (
              <Badge variant="secondary" className="bg-black/60 backdrop-blur-sm text-white text-[10px] border-0">
                {item.video_duration_seconds}s
              </Badge>
            )}
          </div>

          {/* Platform targets for VideoShort */}
          {isVideoShort && item.platform_targets && (
            <div className="absolute top-2 right-2 flex flex-col gap-1">
              {(item.platform_targets as string[]).slice(0, 2).map((platform: string) => (
                <Badge key={platform} variant="outline" className="bg-primary/20 backdrop-blur-sm text-white text-[9px] border-0">
                  {platform.replace('Instagram ', '').replace('YouTube ', 'YT ')}
                </Badge>
              ))}
            </div>
          )}

          {/* Visual status badge */}
          {getVisualStatusBadge() && (
            <div className="absolute bottom-2 left-2 flex gap-1">
              {getVisualStatusBadge()}
            </div>
          )}
          
          {/* Asset ready badges (top right corner) */}
          {hasVisual && getAssetStatusBadges().length > 0 && (
            <div className="absolute bottom-2 right-2 flex gap-1">
              {getAssetStatusBadges()}
            </div>
          )}

          {/* View icon on hover - hidden in readOnly mode */}
          {hasVisual && !readOnly && (
            <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
              <Eye className="h-8 w-8 text-white" />
            </div>
          )}

          {/* Camera icon - video generation availability indicator */}
          {hasVisual && !readOnly && (
            <div className="absolute top-2 right-2 z-10">
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <div className={`h-6 w-6 rounded-full flex items-center justify-center backdrop-blur-sm ${
                      formatKey === 'ReelVideo' || formatKey === 'Story' || formatKey === 'StoryVideo'
                        ? 'bg-green-500/80 text-white'
                        : 'bg-red-500/80 text-white'
                    }`}>
                      <Film className="h-3 w-3" />
                    </div>
                  </TooltipTrigger>
                  <TooltipContent side="left">
                    <p className="text-xs">
                      {formatKey === 'ReelVideo' || formatKey === 'Story' || formatKey === 'StoryVideo'
                        ? 'Talking Head disponível'
                        : 'Talking Head não disponível neste formato'}
                    </p>
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            </div>
          )}
        </div>

        {/* Content Info */}
        <div className="p-2.5 space-y-1.5">
          {/* Date + Similarity Score row */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <LanguageBadge language={item.language} />
              {influencer && <NicheBadge niche={influencer.niche} />}
              {item.is_backlog && (
                <Badge variant="outline" className="text-[10px] bg-amber-500/10 text-amber-600 border-amber-500/30">
                  Backlog
                </Badge>
              )}
            </div>
            <div className="flex items-center gap-2">
              {/* Similarity Score Badge - hidden when hideSimilarityScore is true */}
              {!hideSimilarityScore && item.visual_seed && item.visual_seed <= 100 && hasVisual && (
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Badge 
                        variant="outline" 
                        className={`text-[10px] ${
                          item.visual_seed >= 85 
                            ? 'bg-green-500/10 text-green-600 border-green-500/30' 
                            : item.visual_seed >= 75 
                              ? 'bg-yellow-500/10 text-yellow-600 border-yellow-500/30'
                              : 'bg-red-500/10 text-red-600 border-red-500/30'
                        }`}
                      >
                        {Math.round(item.visual_seed)}%
                      </Badge>
                    </TooltipTrigger>
                    <TooltipContent>
                      <p className="text-xs">Face similarity score</p>
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              )}
              {/* Date - hidden in readOnly mode */}
              {!readOnly && item.created_at && (
                <span className="text-[10px] text-muted-foreground flex items-center gap-1">
                  <Calendar className="h-3 w-3" />
                  {format(new Date(item.created_at), "dd/MM/yy")}
                </span>
              )}
            </div>
          </div>

          {/* Topic/Hook preview + Publish button */}
          <div className="flex items-center justify-between gap-1">
            {(item.hook_a || item.topic) ? (
              <p className="text-xs text-muted-foreground line-clamp-1 flex-1 min-w-0">
                {item.hook_a || item.topic}
              </p>
            ) : <div className="flex-1" />}
            {!readOnly && hasVisual && (
              <PublishNowButton
                contentItemId={item.id}
                influencerId={item.influencer_id}
                hasMedia={!!item.visual_asset_url || !!item.video_asset_url}
                compact
              />
            )}
          </div>

          {/* Post-level metrics for Published content */}
          {item.status === "Posted" && (
            <div className="pt-1 border-t border-border/30">
              <ContentCardMetricsMini
                contentItemId={item.id}
                isPublished={true}
                compact={true}
              />
            </div>
          )}
        </div>
      </div>

      {/* Profile Photo Lightbox */}
      {influencer && (
        <ProfilePhotoLightbox
          open={lightboxOpen}
          onOpenChange={setLightboxOpen}
          photoUrl={profilePhotoUrl}
          name={influencerName}
          handle={influencerHandle}
          niche={influencer.niche}
        />
      )}
    </>
  );
}

const ContentCardVisualWithRef = forwardRef<HTMLDivElement, ContentCardVisualProps>(
  function ContentCardVisualWithRef(props, ref) {
    return <ContentCardVisualInner {...props} forwardedRef={ref} />;
  },
);
ContentCardVisualWithRef.displayName = "ContentCardVisual";

// Memoize component to prevent unnecessary re-renders
export const ContentCardVisual = memo(ContentCardVisualWithRef, (prev, next) => {
  return (
    prev.item.id === next.item.id &&
    prev.item.status === next.item.status &&
    prev.item.visual_status === next.item.visual_status &&
    prev.item.video_status === next.item.video_status &&
    prev.item.visual_asset_url === next.item.visual_asset_url &&
    prev.item.video_asset_url === next.item.video_asset_url &&
    prev.influencer?.profile_photo_url === next.influencer?.profile_photo_url
  );
});
ContentCardVisual.displayName = "ContentCardVisual";
