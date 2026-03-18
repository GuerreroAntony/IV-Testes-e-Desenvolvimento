import { useState, useRef, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { 
  Image as ImageIcon, 
  Video,
  Film,
  Eye,
  Palette,
  Play,
  Pause,
  Volume2,
  VolumeX,
  Loader2
} from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { format } from "date-fns";

export interface NormalizedContentItem {
  id: string;
  title: string | null;
  caption: string | null;
  created_at: string;
  content_type: 'post' | 'story' | 'video' | 'feed45' | 'square11' | 'story916' | 'campaign_asset';
  format_label: string;
  source: 'editorial' | 'campaign';
  media_url: string | null;
  thumb_url: string | null;
  video_url: string | null;
  has_video: boolean;
  is_generating_video?: boolean;
  campaign_id?: string | null;
  campaign_name?: string | null;
  influencer_id: string;
  status?: string;
  hashtags?: string | null;
  cta?: string | null;
  // Campaign asset specific
  retries_text?: number;
  retries_visual?: number;
  // Original raw data for modal
  _raw: any;
}

interface ContentCardGridProps {
  items: NormalizedContentItem[];
  onCardClick: (item: NormalizedContentItem) => void;
  emptyIcon?: React.ReactNode;
  emptyTitle?: string;
  emptyDescription?: string;
  isLoading?: boolean;
}

export function ContentCardGrid({ 
  items, 
  onCardClick,
  emptyIcon,
  emptyTitle = "Nenhum conteúdo",
  emptyDescription = "Não há conteúdos disponíveis",
  isLoading = false
}: ContentCardGridProps) {
  if (isLoading) {
    return (
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {[1, 2, 3].map(i => (
          <Card key={i} className="overflow-hidden animate-pulse">
            <div className="aspect-[9/16] bg-muted" />
            <CardContent className="p-4 space-y-2">
              <div className="h-4 bg-muted rounded w-1/2" />
              <div className="h-3 bg-muted rounded w-3/4" />
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center py-12">
          {emptyIcon || <ImageIcon className="h-12 w-12 text-muted-foreground mb-4" />}
          <h3 className="text-lg font-medium mb-2">{emptyTitle}</h3>
          <p className="text-muted-foreground text-center">{emptyDescription}</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="grid gap-4 grid-cols-2 sm:grid-cols-3 lg:grid-cols-4">
      {items.map(item => (
        <ContentCard 
          key={item.id} 
          item={item}
          onClick={() => onCardClick(item)}
        />
      ))}
    </div>
  );
}

const VIDEO_ELIGIBLE_FORMATS = ['ReelVideo', 'Story', 'StoryVideo'];
const VIDEO_ELIGIBLE_ASSET_FORMATS = ['story', 'reels'];

function isVideoEligibleFormat(contentType: string, raw?: any): boolean {
  const format = raw?.format || raw?.format_type || '';
  const type = raw?.type || '';
  if (VIDEO_ELIGIBLE_FORMATS.includes(format) || VIDEO_ELIGIBLE_FORMATS.includes(type)) return true;
  if (VIDEO_ELIGIBLE_ASSET_FORMATS.includes(format?.toLowerCase())) return true;
  if (contentType === 'story916' || contentType === 'video') return true;
  return false;
}

function ContentCard({ 
  item, 
  onClick 
}: { 
  item: NormalizedContentItem; 
  onClick: () => void;
}) {
  const hasImage = item.media_url || item.thumb_url;
  const displayImage = item.thumb_url || item.media_url;
  const videoUrl = item.video_url;
  const hasVideo = item.has_video && videoUrl;
  const isGeneratingVideo = item.is_generating_video;
  
  // Video controls state
  const videoRef = useRef<HTMLVideoElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
   // Always start muted - user can unmute via speaker icon
   const [isMuted, setIsMuted] = useState(true);
  const [isVisible, setIsVisible] = useState(true); // Start visible for immediate interaction

  // Try to autoplay when visible (muted autoplay is allowed on most browsers)
  useEffect(() => {
    if (!hasVideo || !isVisible) return;
    const video = videoRef.current;
    if (!video) return;

    // Ensure muted state is applied before attempting play
    video.muted = isMuted;
    video.play().catch(() => {
      // ignore; user can still start via play button
    });
  }, [hasVideo, isVisible]);

  // Lazy loading with Intersection Observer
  useEffect(() => {
    if (!hasVideo) return;
    
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          setIsVisible(entry.isIntersecting);
          if (!entry.isIntersecting && videoRef.current) {
            videoRef.current.pause();
            setIsPlaying(false);
          }
        });
      },
      { rootMargin: "100px", threshold: 0.1 }
    );

    if (cardRef.current) {
      observer.observe(cardRef.current);
    }

    return () => observer.disconnect();
  }, [hasVideo]);

  // Sync muted state when video ref becomes available
  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.muted = isMuted;
    }
  }, [isMuted, isVisible]);

  const togglePlay = (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    if (videoRef.current) {
      if (videoRef.current.paused) {
        videoRef.current.play().catch(() => {
          // Autoplay might be blocked, try muted
          if (videoRef.current) {
            videoRef.current.muted = true;
            setIsMuted(true);
            videoRef.current.play();
          }
        });
        setIsPlaying(true);
      } else {
        videoRef.current.pause();
        setIsPlaying(false);
      }
    }
  };

  const toggleMute = (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    if (videoRef.current) {
      const video = videoRef.current;
      const newMuted = !video.muted;
      video.muted = newMuted;
      setIsMuted(newMuted);

      // If user is unmuting, ensure playback starts (some browsers keep it paused)
      if (!newMuted && video.paused) {
        video.play().catch(() => {
          // If unmuted play is blocked, fall back to muted playback
          video.muted = true;
          setIsMuted(true);
          video.play().catch(() => {
            // ignore
          });
        });
        setIsPlaying(true);
      }
    }
  };

  return (
    <Card 
      ref={cardRef}
      className={`content-card-wrapper overflow-hidden transition-colors group ${
        isGeneratingVideo 
          ? 'cursor-default opacity-90 border-yellow-500/40' 
          : 'cursor-pointer hover:border-primary/50'
      }`}
      onClick={isGeneratingVideo ? undefined : onClick}
    >
      {/* Visual Preview */}
      {hasVideo && videoUrl ? (
        <div className="aspect-[9/16] bg-muted relative overflow-hidden">
          <video
            ref={videoRef}
            src={videoUrl}
            className="absolute inset-0 w-full h-full object-cover"
            style={{ objectFit: 'cover', objectPosition: 'center' }}
            muted={isMuted}
            autoPlay
            loop
            playsInline
            preload="metadata"
            poster={displayImage || undefined}
            onPlay={() => setIsPlaying(true)}
            onPause={() => setIsPlaying(false)}
          />
          
          {/* Video Controls - Play/Pause and Volume */}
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
              onClick={toggleMute}
            >
              {isMuted ? (
                <VolumeX className="h-4 w-4 text-white" />
              ) : (
                <Volume2 className="h-4 w-4 text-white" />
              )}
            </Button>
          </div>
          
          {/* Video badge */}
          <div className="absolute top-2 right-2">
            <Badge variant="secondary" className="bg-black/60 text-white border-0">
              <Film className="h-3 w-3 mr-1" />
              Vídeo
            </Badge>
          </div>
          
          {/* Source indicator for campaigns */}
          {item.source === 'campaign' && (
            <div className="absolute top-2 left-2">
              <Badge variant="secondary" className="bg-primary/80 text-white border-0">
                <Palette className="h-3 w-3 mr-1" />
                Campanha
              </Badge>
            </div>
          )}
        </div>
      ) : hasImage ? (
        <div className="aspect-[9/16] bg-muted relative overflow-hidden">
          <img 
            src={displayImage!} 
            alt={item.title || "Conteúdo"}
            className="w-full h-full object-cover"
            style={{ objectFit: 'cover', objectPosition: 'center' }}
          />
          {/* Generating video overlay */}
          {isGeneratingVideo ? (
            <div className="absolute inset-0 bg-black/50 backdrop-blur-[2px] flex flex-col items-center justify-center gap-3 z-20">
              <Loader2 className="h-10 w-10 text-yellow-400 animate-spin" />
              <div className="text-center px-4">
                <p className="text-white text-sm font-medium">Gerando vídeo...</p>
                <p className="text-white/70 text-xs mt-1">Isso pode levar alguns minutos</p>
              </div>
              <Badge variant="secondary" className="bg-yellow-500/20 text-yellow-300 border-yellow-500/40">
                <Film className="h-3 w-3 mr-1" />
                Talking Head
              </Badge>
            </div>
          ) : (
            <>
              {/* Click indicator overlay */}
              <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                <Eye className="h-8 w-8 text-white" />
              </div>
              {/* Video eligibility icon */}
              {!item.has_video && (
                <div className="absolute top-2 right-2 z-10">
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <div className={`h-6 w-6 rounded-full flex items-center justify-center backdrop-blur-sm ${
                          isVideoEligibleFormat(item.content_type, item._raw)
                            ? 'bg-green-500/80 text-white'
                            : 'bg-red-500/80 text-white'
                        }`}>
                          <Film className="h-3 w-3" />
                        </div>
                      </TooltipTrigger>
                      <TooltipContent side="left">
                        <p className="text-xs">
                          {isVideoEligibleFormat(item.content_type, item._raw)
                            ? 'Talking Head disponível'
                            : 'Talking Head não disponível neste formato'}
                        </p>
                      </TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                </div>
              )}
            </>
          )}
          {/* Source indicator for campaigns */}
          {item.source === 'campaign' && (
            <div className="absolute top-2 left-2">
              <Badge variant="secondary" className="bg-primary/80 text-white border-0">
                <Palette className="h-3 w-3 mr-1" />
                Campanha
              </Badge>
            </div>
          )}
        </div>
      ) : (
        <div className="aspect-[9/16] bg-muted flex items-center justify-center relative group-hover:bg-muted/80 transition-colors">
          {item.has_video ? (
            <Video className="h-12 w-12 text-muted-foreground" />
          ) : (
            <ImageIcon className="h-12 w-12 text-muted-foreground" />
          )}
          {/* Click indicator for empty state */}
          <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
            <Eye className="h-8 w-8 text-white" />
          </div>
        </div>
      )}

      <CardContent className="p-4 space-y-2">
        {/* Type Badge + Date */}
        <div className="flex items-center gap-2 flex-wrap">
          <Badge variant="outline">{item.format_label}</Badge>
          {item.campaign_name && (
            <Badge variant="secondary" className="text-xs">
              {item.campaign_name}
            </Badge>
          )}
          <span className="text-xs text-muted-foreground">
            {format(new Date(item.created_at), "dd/MM/yyyy")}
          </span>
        </div>

        {/* Topic/Title preview */}
        {item.title && (
          <p className="text-sm font-medium line-clamp-1">
            {item.title}
          </p>
        )}

        {/* Caption preview */}
        {item.caption && (
          <p className="text-xs text-muted-foreground line-clamp-2">
            {item.caption}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
export function normalizeContentItem(item: any): NormalizedContentItem {
  const type = item.type || 'FeedPost';
  const format = item.format || '';
  const hasVideo = item.video_status === 'Ready' && item.video_asset_url;
  const isGeneratingVideo = item.video_status === 'Generating';
  let formatLabel = 'Post';
  let contentType: NormalizedContentItem['content_type'] = 'post';
  
  if (type === 'VideoShort' || hasVideo) {
    formatLabel = 'Vídeo';
    contentType = 'video';
  } else if (type === 'Story' || format.includes('9:16') || format.includes('9_16')) {
    formatLabel = 'Story';
    contentType = 'story916';
  } else if (format.includes('4:5') || format.includes('4_5') || format === 'SelfiePhoto') {
    formatLabel = 'Feed 4:5';
    contentType = 'feed45';
  } else if (format.includes('1:1') || format.includes('1_1') || format === 'StaticPhoto') {
    formatLabel = 'Post 1:1';
    contentType = 'square11';
  }

  return {
    id: item.id,
    title: item.topic || null,
    caption: item.caption_v1 || null,
    created_at: item.created_at,
    content_type: contentType,
    format_label: formatLabel,
    source: 'editorial',
    media_url: item.visual_asset_url || null,
    thumb_url: item.visual_asset_url || null,
    video_url: item.video_asset_url || null,
    has_video: hasVideo,
    is_generating_video: isGeneratingVideo,
    campaign_id: item.campaign_id || null,
    campaign_name: null,
    influencer_id: item.influencer_id,
    status: item.status,
    hashtags: item.hashtags,
    cta: item.cta,
    _raw: item,
  };
}

// Normalizer function for campaign_assets
export function normalizeCampaignAsset(asset: any, campaignName?: string): NormalizedContentItem {
  const format = asset.format || '';
  
  let formatLabel = 'Arte';
  let contentType: NormalizedContentItem['content_type'] = 'campaign_asset';
  
  if (format.includes('9:16') || format.includes('9_16') || format === 'story') {
    formatLabel = 'Story 9:16';
    contentType = 'story916';
  } else if (format.includes('4:5') || format.includes('4_5') || format === 'feed_4_5') {
    formatLabel = 'Feed 4:5';
    contentType = 'feed45';
  } else if (format.includes('1:1') || format.includes('1_1') || format === 'feed_1_1') {
    formatLabel = 'Post 1:1';
    contentType = 'square11';
  }

  return {
    id: asset.id,
    title: campaignName || 'Campanha',
    caption: asset.caption_text || null,
    created_at: asset.created_at,
    content_type: contentType,
    format_label: formatLabel,
    source: 'campaign',
    media_url: asset.image_url || null,
    thumb_url: asset.image_url || null,
    video_url: null,
    has_video: false,
    campaign_id: asset.campaign_id,
    campaign_name: campaignName,
    influencer_id: asset.influencer_id,
    status: asset.status,
    retries_text: asset.retries_text,
    retries_visual: asset.retries_visual,
    _raw: asset,
  };
}

// Normalizer for content_items that are from campaigns
export function normalizeCampaignContentItem(item: any, campaignName?: string): NormalizedContentItem {
  const normalized = normalizeContentItem(item);
  return {
    ...normalized,
    source: 'campaign',
    campaign_name: campaignName || 'Campanha',
  };
}
