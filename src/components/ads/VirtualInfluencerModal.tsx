import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Separator } from "@/components/ui/separator";
import { Users, Eye, TrendingUp, Instagram, Image, Film, Camera } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { NicheBadge } from "@/components/ui/NicheBadge";
import { formatMetricValue } from "@/hooks/useRealtimeSimMetrics";

interface VirtualInfluencerModalProps {
  influencer: {
    id: string;
    name: string;
    handle: string;
    niche: string;
    profile_photo_url?: string;
    followers: number;
    reach: number;
    tier: string;
    engagementRate?: number;
  } | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const tierLabels: Record<string, { label: string; color: string }> = {
  micro: { label: "Micro", color: "bg-green-500" },
  medium: { label: "Médio", color: "bg-blue-500" },
  macro: { label: "Macro", color: "bg-purple-500" },
  mega: { label: "Mega", color: "bg-orange-500" },
};

const formatIcons: Record<string, any> = {
  FeedPost: Image,
  Story: Camera,
  ReelVideo: Film,
  VideoShort: Film,
};

export function VirtualInfluencerModal({ influencer, open, onOpenChange }: VirtualInfluencerModalProps) {
  const { data: recentContent } = useQuery({
    queryKey: ["influencer-content-preview", influencer?.id],
    queryFn: async () => {
      if (!influencer?.id) return [];
      
      const { data, error } = await supabase
        .from("content_items")
        .select("id, type, format, visual_asset_url, video_asset_url, topic, hook_a")
        .eq("influencer_id", influencer.id)
        .or("visual_asset_url.neq.null,video_asset_url.neq.null")
        .order("created_at", { ascending: false })
        .limit(6);

      if (error) throw error;
      return data;
    },
    enabled: !!influencer?.id && open,
  });

  if (!influencer) return null;

  const tierInfo = tierLabels[influencer.tier] || tierLabels.micro;
  const initials = influencer.name.split(" ").map(n => n[0]).join("").substring(0, 2).toUpperCase();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-4">
            <Avatar className="h-16 w-16 ring-4 ring-primary/20">
              <AvatarImage src={influencer.profile_photo_url} alt={influencer.name} />
              <AvatarFallback className="text-lg bg-primary/10 text-primary">{initials}</AvatarFallback>
            </Avatar>
            <div className="flex-1">
              <DialogTitle className="text-xl">{influencer.name}</DialogTitle>
              <div className="flex items-center gap-2 mt-2">
                <NicheBadge niche={influencer.niche as any} />
                <Badge className={`${tierInfo.color} text-white text-xs`}>
                  {tierInfo.label}
                </Badge>
              </div>
            </div>
          </div>
        </DialogHeader>

        <Separator className="my-4" />

        {/* Metrics */}
        <div className="grid grid-cols-3 gap-4">
          <div className="text-center p-4 rounded-lg bg-gradient-to-br from-primary/10 to-primary/5 border border-primary/20">
            <Users className="h-5 w-5 mx-auto mb-2 text-primary" />
            <p className="text-2xl font-bold">{formatMetricValue(influencer.followers)}</p>
            <p className="text-xs text-muted-foreground">Seguidores</p>
          </div>
          <div className="text-center p-4 rounded-lg bg-gradient-to-br from-blue-500/10 to-blue-500/5 border border-blue-500/20">
            <Eye className="h-5 w-5 mx-auto mb-2 text-blue-500" />
            <p className="text-2xl font-bold">{formatMetricValue(influencer.reach)}</p>
            <p className="text-xs text-muted-foreground">Alcance Semanal</p>
          </div>
          <div className="text-center p-4 rounded-lg bg-gradient-to-br from-green-500/10 to-green-500/5 border border-green-500/20">
            <TrendingUp className="h-5 w-5 mx-auto mb-2 text-green-500" />
            <p className="text-2xl font-bold">{(influencer.engagementRate || 4.2).toFixed(1)}%</p>
            <p className="text-xs text-muted-foreground">Engajamento</p>
          </div>
        </div>

        {/* Recent Content */}
        {recentContent && recentContent.length > 0 && (
          <>
            <Separator className="my-4" />
            <div>
              <h4 className="font-semibold mb-3 flex items-center gap-2">
                <Instagram className="h-4 w-4" />
                Conteúdos Recentes
              </h4>
              <div className="grid grid-cols-3 gap-2">
                {recentContent.map((item) => {
                  const Icon = formatIcons[item.format || item.type] || Image;
                  const imageUrl = item.visual_asset_url || item.video_asset_url;
                  
                  return (
                    <div key={item.id} className="relative aspect-square rounded-lg overflow-hidden bg-muted group">
                      {imageUrl ? (
                        <img
                          src={imageUrl}
                          alt={item.topic || "Content"}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          <Icon className="h-8 w-8 text-muted-foreground" />
                        </div>
                      )}
                      <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                        <p className="text-white text-xs text-center p-2 line-clamp-3">
                          {item.hook_a || item.topic || "Conteúdo"}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </>
        )}

        {/* Bio placeholder */}
        <Separator className="my-4" />
        <div className="p-4 rounded-lg bg-gradient-to-br from-orange-50 to-rose-50 border border-orange-100">
          <h4 className="font-semibold mb-2 text-slate-800">Sobre o Influenciador Virtual</h4>
          <p className="text-sm text-slate-600">
            Criador de conteúdo especializado em {influencer.niche.toLowerCase()}. 
            A Nossa IA gera conteúdos autênticos e envolventes para marcas que querem 
            conectar com seu público de forma natural e impactante.
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
