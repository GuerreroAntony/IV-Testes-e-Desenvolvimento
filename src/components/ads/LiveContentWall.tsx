import { useState, useMemo, memo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Pause, Play, Film, Image, Camera } from "lucide-react";
import { motion } from "framer-motion";

import demoGatoradeLeo from "@/assets/demo-campaigns/gatorade-leo.png";
import demoKrispyKremeAna from "@/assets/demo-campaigns/krispykreme-ana.png";
import demoMorumbiSofia from "@/assets/demo-campaigns/morumbi-sofia.png";
import demoPizzaHutLuca from "@/assets/demo-campaigns/pizzahut-luca.png";
import demoVolkswagenDaniel from "@/assets/demo-campaigns/volkswagen-daniel.png";

interface ContentItem {
  id: string;
  type: string;
  format: string | null;
  visual_asset_url: string | null;
  video_asset_url: string | null;
  topic: string | null;
  hook_a: string | null;
  caption_v1: string | null;
  influencer_id: string;
  influencer?: {
    name: string;
    handle: string;
    profile_photo_url: string | null;
    status?: string;
  };
}

const formatIcons: Record<string, any> = {
  ReelVideo: Film,
  VideoShort: Film,
  TikTokVideo: Film,
  Story: Camera,
  default: Image,
};

const formatBadges: Record<string, { label: string; color: string }> = {
  FeedPost: { label: "Feed", color: "bg-blue-500" },
  Story: { label: "Story", color: "bg-pink-500" },
  ReelVideo: { label: "Reels", color: "bg-purple-500" },
  VideoShort: { label: "Video", color: "bg-orange-500" },
  TikTokVideo: { label: "TikTok", color: "bg-cyan-500" },
};

const DEMO_ITEMS: ContentItem[] = [
  {
    id: "demo-1",
    type: "FeedPost",
    format: "StaticPhoto",
    visual_asset_url: demoKrispyKremeAna,
    video_asset_url: null,
    topic: "Demo",
    hook_a: "Demo",
    caption_v1: null,
    influencer_id: "demo",
    influencer: { name: "Ana", handle: "ana.demo", profile_photo_url: null, status: "Paused" },
  },
  {
    id: "demo-2",
    type: "Story",
    format: "Story",
    visual_asset_url: demoMorumbiSofia,
    video_asset_url: null,
    topic: "Demo",
    hook_a: "Demo",
    caption_v1: null,
    influencer_id: "demo",
    influencer: { name: "Sofia", handle: "sofia.demo", profile_photo_url: null, status: "Paused" },
  },
  {
    id: "demo-3",
    type: "FeedPost",
    format: "Carousel",
    visual_asset_url: demoGatoradeLeo,
    video_asset_url: null,
    topic: "Demo",
    hook_a: "Demo",
    caption_v1: null,
    influencer_id: "demo",
    influencer: { name: "Leo", handle: "leo.demo", profile_photo_url: null, status: "Paused" },
  },
  {
    id: "demo-4",
    type: "FeedPost",
    format: "StaticPhoto",
    visual_asset_url: demoPizzaHutLuca,
    video_asset_url: null,
    topic: "Demo",
    hook_a: "Demo",
    caption_v1: null,
    influencer_id: "demo",
    influencer: { name: "Luca", handle: "luca.demo", profile_photo_url: null, status: "Paused" },
  },
  {
    id: "demo-5",
    type: "FeedPost",
    format: "StaticPhoto",
    visual_asset_url: demoVolkswagenDaniel,
    video_asset_url: null,
    topic: "Demo",
    hook_a: "Demo",
    caption_v1: null,
    influencer_id: "demo",
    influencer: { name: "Daniel", handle: "daniel.demo", profile_photo_url: null, status: "Paused" },
  },
];

const ContentCard = memo(({ item, index }: { item: ContentItem; index: number }) => {
  const [isHovered, setIsHovered] = useState(false);
  
  const hasVisual = item.visual_asset_url || item.video_asset_url;
  const formatKey = item.format || item.type || "FeedPost";
  const badge = formatBadges[formatKey] || formatBadges.FeedPost;
  const Icon = formatIcons[formatKey] || formatIcons.default;
  
  if (!hasVisual) return null;

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.8 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ delay: index * 0.02, duration: 0.4 }}
      className="relative rounded-2xl overflow-hidden shadow-2xl group cursor-pointer flex-shrink-0"
      style={{
        width: "220px",
        height: "300px",
      }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {item.video_asset_url ? (
        <video
          src={item.video_asset_url}
          className="w-full h-full object-cover"
          muted
          loop
          playsInline
          autoPlay
          preload="metadata"
          poster={item.visual_asset_url || undefined}
        />
      ) : (
        <img
          src={item.visual_asset_url!}
          alt={item.topic || "Conteúdo"}
          className="w-full h-full object-cover"
          loading="lazy"
          decoding="async"
        />
      )}
      
      {/* Badge */}
      <div className="absolute top-3 left-3">
        <Badge className={`${badge.color} text-white text-[10px] border-0 shadow-lg`}>
          <Icon className="h-3 w-3 mr-1" />
          {badge.label}
        </Badge>
      </div>

      {/* Hover Overlay */}
      <div className={`absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent transition-opacity duration-300 ${isHovered ? 'opacity-100' : 'opacity-0'}`}>
        <div className="absolute bottom-0 left-0 right-0 p-4">
          <p className="text-white text-sm font-medium line-clamp-2">
            {item.hook_a || item.topic || "Conteúdo gerado pela Nossa IA"}
          </p>
          {item.influencer && (
            <p className="text-white/70 text-xs mt-1">
              @{item.influencer.handle}
            </p>
          )}
        </div>
      </div>
    </motion.div>
  );
});

ContentCard.displayName = "ContentCard";

// Skeleton loading card
const SkeletonCard = ({ index }: { index: number }) => (
  <div 
    className="flex-shrink-0 rounded-2xl overflow-hidden"
    style={{ width: "220px", height: "300px" }}
  >
    <div 
      className="w-full h-full bg-gradient-to-br from-primary/20 via-primary/10 to-primary/20 animate-pulse"
      style={{ animationDelay: `${index * 0.1}s` }}
    />
  </div>
);

export function LiveContentWall() {
  const [isPaused, setIsPaused] = useState(false);
  
  const { data: contentItems, isLoading } = useQuery({
    queryKey: ["live-content-wall"],
    queryFn: async () => {
      // Fetch videos separately - only remote URLs, not local demo assets
      // Exclude unpaid B2C campaign content and promotional posts
      const { data: videoData } = await supabase
        .from("content_items")
        .select(`
          id, type, format, visual_asset_url, video_asset_url, topic, hook_a, caption_v1, influencer_id, campaign_id,
          influencer:influencers!content_items_influencer_id_fkey(name, handle, profile_photo_url, status, is_public, show_in_content_factory),
          campaign:campaigns(id, campaign_type, status, approved_at)
        `)
        .not("video_asset_url", "is", null)
        .like("video_asset_url", "https://%")
        .neq("format", "promotional")
        .order("created_at", { ascending: false })
        .limit(12);

      // Fetch image content - only remote URLs from Supabase storage
      // Exclude unpaid B2C campaign content and promotional posts
      const { data: imageData, error } = await supabase
        .from("content_items")
        .select(`
          id, type, format, visual_asset_url, video_asset_url, topic, hook_a, caption_v1, influencer_id, campaign_id,
          influencer:influencers!content_items_influencer_id_fkey(name, handle, profile_photo_url, status, is_public, show_in_content_factory),
          campaign:campaigns(id, campaign_type, status, approved_at)
        `)
        .not("visual_asset_url", "is", null)
        .like("visual_asset_url", "https://%")
        .is("video_asset_url", null)
        .neq("format", "promotional")
        .order("created_at", { ascending: false })
        .limit(24);

      if (error) throw error;
      
      // Filter content - exclude unpaid B2C campaigns and promotional content
      // Show content from ALL influencers (including paused ones)
      const filterContent = (item: any) => {
        // Must have influencer (any status is fine for public display)
        if (!item.influencer) return false;
        
        // Hide promotional content from public pages
        if (item.format === 'promotional') return false;
        
        // Only show content from public influencers
        if (item.influencer.is_public === false) return false;
        
        // Only show content from influencers visible in content factory
        if (item.influencer.show_in_content_factory === false) return false;
        
        // If no campaign, show it (organic content)
        if (!item.campaign_id || !item.campaign) return true;
        
        // If not B2C, show it
        if (item.campaign.campaign_type !== 'B2C') return true;
        
        // If B2C and approved (paid), show it
        if (item.campaign.status === 'Active' || item.campaign.approved_at) return true;
        
        // B2C not paid - hide it
        return false;
      };
      
      const videos = (videoData || []).filter(filterContent) as ContentItem[];
      const images = (imageData || []).filter(filterContent) as ContentItem[];
      
      // Interleave videos with images for variety
      const result: ContentItem[] = [];
      let vIdx = 0;
      let iIdx = 0;
      
       while (result.length < 18 && (vIdx < videos.length || iIdx < images.length)) {
         // Add a video every 4th item
         if (result.length % 4 === 0 && vIdx < videos.length) {
           result.push(videos[vIdx++]);
         } else if (iIdx < images.length) {
           result.push(images[iIdx++]);
         } else if (vIdx < videos.length) {
           result.push(videos[vIdx++]);
         }
       }
      
      return result;
    },
    refetchInterval: 60000,
    staleTime: 60000,
    refetchOnMount: "always",
    refetchOnWindowFocus: true,
    retry: 1,
  });

  const visibleItems = useMemo(() => {
    const live = (contentItems || []).filter(
      (item) => item.visual_asset_url || item.video_asset_url,
    );

    // Se não houver conteúdo ainda, mantém a parede “viva” com demos (sem bloquear o carregamento).
    const result: ContentItem[] = [...live];
    let i = 0;
    while (result.length < 18) {
      const base = DEMO_ITEMS[i % DEMO_ITEMS.length];
      result.push({ ...base, id: `demo-fill-${i}` });
      i += 1;
    }

    return result;
  }, [contentItems]);

  // Split into three rows for more visual impact
  const row1 = visibleItems.slice(0, Math.ceil(visibleItems.length / 3));
  const row2 = visibleItems.slice(Math.ceil(visibleItems.length / 3), Math.ceil(visibleItems.length * 2 / 3));
  const row3 = visibleItems.slice(Math.ceil(visibleItems.length * 2 / 3));

  return (
    <div className="absolute inset-0 overflow-hidden">
      {/* Subtle dark gradient overlays - showing more content */}
      <div className="absolute inset-0 bg-gradient-to-r from-background/60 via-transparent to-background/60 z-10 pointer-events-none" />
      <div className="absolute inset-0 bg-gradient-to-b from-background/40 via-transparent to-background/70 z-10 pointer-events-none" />

      {/* Pause button */}
      <div className="absolute bottom-6 right-6 z-30">
        <Button
          variant="outline"
          size="sm"
          onClick={() => setIsPaused(!isPaused)}
          className="bg-card/90 backdrop-blur-md border-border hover:bg-card"
        >
          {isPaused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
          <span className="ml-2 text-xs">{isPaused ? "Retomar" : "Pausar"}</span>
        </Button>
      </div>

      {/* Marquee Rows - more visible */}
      <div className="absolute inset-0 flex flex-col justify-center gap-4 -rotate-6 scale-125 opacity-80">
        {isLoading ? (
          <>
            <div className="flex gap-4">
              {[...Array(10)].map((_, i) => (
                <SkeletonCard key={i} index={i} />
              ))}
            </div>
            <div className="flex gap-4">
              {[...Array(10)].map((_, i) => (
                <SkeletonCard key={i} index={i} />
              ))}
            </div>
            <div className="flex gap-4">
              {[...Array(10)].map((_, i) => (
                <SkeletonCard key={i} index={i} />
              ))}
            </div>
          </>
        ) : visibleItems.length > 0 ? (
          <>
            {/* Row 1 - moves left */}
            <div
              className={`flex gap-4 ${isPaused ? "" : "animate-marquee-left"}`}
              style={{
                animationDuration: "80s",
                animationPlayState: isPaused ? "paused" : "running",
              }}
            >
              {[...row1, ...row1].map((item, index) => (
                <ContentCard key={`r1-${item.id}-${index}`} item={item} index={index % row1.length} />
              ))}
            </div>

            {/* Row 2 - moves right */}
            <div
              className={`flex gap-4 ${isPaused ? "" : "animate-marquee-right"}`}
              style={{
                animationDuration: "60s",
                animationPlayState: isPaused ? "paused" : "running",
              }}
            >
              {[...row2, ...row2].map((item, index) => (
                <ContentCard key={`r2-${item.id}-${index}`} item={item} index={index % row2.length} />
              ))}
            </div>

            {/* Row 3 - moves left slower */}
            <div
              className={`flex gap-4 ${isPaused ? "" : "animate-marquee-left"}`}
              style={{
                animationDuration: "100s",
                animationPlayState: isPaused ? "paused" : "running",
              }}
            >
              {[...row3, ...row3].map((item, index) => (
                <ContentCard key={`r3-${item.id}-${index}`} item={item} index={index % row3.length} />
              ))}
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}
