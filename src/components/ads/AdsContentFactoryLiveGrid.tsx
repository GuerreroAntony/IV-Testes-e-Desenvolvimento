import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { ContentCardVisual } from "@/components/content/ContentCardVisual";



export function AdsContentFactoryLiveGrid() {

  const { data: items, isLoading, refetch } = useQuery({
    queryKey: ["ads-live-content-grid"],
    queryFn: async () => {
      // First, fetch videos separately to ensure we always have them
      // Only fetch content with remote URLs (supabase storage), not local assets
      // Exclude unpaid B2C campaign content and promotional posts
      const { data: videoData } = await supabase
        .from("content_items")
        .select(
          `
          id, type, format, status, created_at, language, campaign_id,
          visual_status, visual_asset_url, visual_error, visual_locked, visual_seed,
          video_status, video_asset_url, video_error, video_duration_seconds,
          platform_targets, influencer_id,
          influencer:influencers!content_items_influencer_id_fkey(id, name, handle, niche, profile_photo_url, status, is_public, show_in_content_factory),
          campaign:campaigns(id, campaign_type, status, approved_at)
        `
        )
        .not("video_asset_url", "is", null)
        .like("video_asset_url", "https://%")
        .neq("format", "promotional")
        .order("created_at", { ascending: false })
        .limit(8);

      // Then fetch other visual content - only remote URLs, not demo campaign assets
      // Exclude unpaid B2C campaign content and promotional posts
      const { data: imageData, error } = await supabase
        .from("content_items")
        .select(
          `
          id, type, format, status, created_at, language, campaign_id,
          visual_status, visual_asset_url, visual_error, visual_locked, visual_seed,
          video_status, video_asset_url, video_error, video_duration_seconds,
          platform_targets, influencer_id,
          influencer:influencers!content_items_influencer_id_fkey(id, name, handle, niche, profile_photo_url, status, is_public, show_in_content_factory),
          campaign:campaigns(id, campaign_type, status, approved_at)
        `
        )
        .not("visual_asset_url", "is", null)
        .like("visual_asset_url", "https://%")
        .is("video_asset_url", null)
        .neq("format", "promotional")
        .order("created_at", { ascending: false })
        .limit(20);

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
      
      const videos = (videoData || []).filter(filterContent) as any[];
      const images = (imageData || []).filter(filterContent) as any[];

      // Prioritize videos at the beginning, then mix with images
      // Ensure at least 3 videos are shown if available
      const prioritizedVideos = videos.slice(0, 4);
      const remainingImages = images.slice(0, 12 - prioritizedVideos.length);
      
      // Interleave videos with images for better visual variety
      const result: any[] = [];
      let vIdx = 0;
      let iIdx = 0;
      
      for (let i = 0; i < 12; i++) {
        // Place a video every 3rd position if available
        if (i % 3 === 0 && vIdx < prioritizedVideos.length) {
          result.push(prioritizedVideos[vIdx++]);
        } else if (iIdx < remainingImages.length) {
          result.push(remainingImages[iIdx++]);
        } else if (vIdx < prioritizedVideos.length) {
          result.push(prioritizedVideos[vIdx++]);
        }
      }
      
      return result;
    },
    refetchInterval: 15000,
  });

  // Only show live content - no demo fallback
  const visibleItems = useMemo(() => {
    const liveItems = (items || []).filter((i) => i.visual_asset_url || i.video_asset_url);
    return liveItems.slice(0, 12);
  }, [items]);

  return (
    <section className="py-20 md:py-24 px-4 bg-background relative overflow-hidden">
      <div className="absolute inset-0 pointer-events-none bg-gradient-to-br from-primary/5 via-transparent to-primary/5" />

      <div className="max-w-7xl mx-auto relative">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center mb-12"
        >
          <Badge className="mb-4 bg-primary/10 text-primary border-primary/20">
            <span className="relative flex h-2 w-2 mr-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary/60 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-primary"></span>
            </span>
            Ao vivo
          </Badge>
          <h2 className="text-3xl md:text-5xl font-bold text-foreground">
            Conteúdo sendo criado agora!
          </h2>
          <p className="mt-3 text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto">
            Observe conteúdos reais sendo gerados, publicados e distribuídos neste momento.
          </p>
        </motion.div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-5">
          {(isLoading ? Array.from({ length: 12 }) : visibleItems).map((item: any, index: number) => {
            if (isLoading) {
              return (
                <div
                  key={index}
                  className="rounded-lg border border-border bg-card/70 animate-pulse"
                  style={{ height: 260 }}
                />
              );
            }

            return (
              <motion.div
                key={item.id}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: Math.min(0.3, index * 0.03) }}
              >
              <ContentCardVisual
                  item={item}
                  influencer={item.influencer}
                  hideSimilarityScore
                  readOnly
                />
              </motion.div>
            );
          })}
        </div>
      </div>

    </section>
  );
}
