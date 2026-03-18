import { useState } from "react";
import { motion } from "framer-motion";
import { 
  DollarSign, 
  Image as ImageIcon, 
  Video, 
  FileText,
  TrendingUp,
  Users,
  Sparkles
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { NicheBadge } from "@/components/ui/NicheBadge";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCreatorAuth } from "@/contexts/CreatorAuthContext";
import { Separator } from "@/components/ui/separator";

interface InfluencerWithPricing {
  id: string;
  name: string;
  handle: string;
  niche: string;
  profile_photo_url: string | null;
  pricing: {
    followers_count: number;
    engagement_rate: number | null;
    price_feed_post: number;
    price_story: number;
    price_feed_stories_pack: number;
    price_video_short: number | null;
    price_video_medium: number | null;
    price_video_long: number | null;
    is_custom_pricing: boolean;
  } | null;
}

function formatCurrency(value: number): string {
  return value.toLocaleString("pt-BR", { minimumFractionDigits: 0, maximumFractionDigits: 0 });
}

function formatFollowers(count: number): string {
  if (count >= 1000000) {
    return `${(count / 1000000).toFixed(1)}M`;
  }
  if (count >= 1000) {
    return `${(count / 1000).toFixed(0)}K`;
  }
  return count.toString();
}

export function InfluencerPricingTab() {
  const { user, isLoading: authLoading } = useCreatorAuth();
  
  const { data: influencers, isLoading } = useQuery({
    queryKey: ["user-influencers-pricing", user?.id],
    queryFn: async () => {
      if (!user) return [];
      
      // Get influencers created by user
      const { data: userInfluencers, error: infError } = await supabase
        .from("influencers")
        .select("id, name, handle, niche, profile_photo_url")
        .eq("created_by", user.id)
        .is("deleted_at", null)
        .order("created_at", { ascending: false });

      if (infError) throw infError;
      if (!userInfluencers || userInfluencers.length === 0) return [];

      const influencerIds = userInfluencers.map((i) => i.id);

      // Get pricing for each influencer
      const { data: pricingData, error: priceError } = await supabase
        .from("influencer_pricing")
        .select("*")
        .in("influencer_id", influencerIds);

      if (priceError) throw priceError;

      // Combine data
      const result: InfluencerWithPricing[] = userInfluencers.map((inf) => {
        const pricing = pricingData?.find((p) => p.influencer_id === inf.id);
        return {
          ...inf,
          pricing: pricing ? {
            followers_count: pricing.followers_count,
            engagement_rate: pricing.engagement_rate,
            price_feed_post: pricing.price_feed_post,
            price_story: pricing.price_story,
            price_feed_stories_pack: pricing.price_feed_stories_pack,
            price_video_short: pricing.price_video_short,
            price_video_medium: pricing.price_video_medium,
            price_video_long: pricing.price_video_long,
            is_custom_pricing: pricing.is_custom_pricing,
          } : null,
        };
      });

      return result;
    },
    enabled: !!user && !authLoading,
  });

  if (isLoading) {
    return (
      <div className="space-y-4">
        {[1, 2].map((i) => (
          <Card key={i}>
            <CardContent className="p-6">
              <div className="flex items-center gap-4">
                <Skeleton className="h-16 w-16 rounded-full" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-5 w-40" />
                  <Skeleton className="h-4 w-24" />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-4 mt-6">
                <Skeleton className="h-20 rounded-lg" />
                <Skeleton className="h-20 rounded-lg" />
                <Skeleton className="h-20 rounded-lg" />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  if (!influencers || influencers.length === 0) {
    return (
      <Card>
        <CardContent className="p-8 text-center">
          <DollarSign className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
          <h3 className="font-semibold text-foreground mb-2">
            Nenhum Influenciador com Tabela de Preços
          </h3>
          <p className="text-muted-foreground max-w-sm mx-auto">
            Crie seu primeiro Influenciador Virtual para ter uma tabela de preços 
            automática baseada em métricas e nicho.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
        <DollarSign className="h-5 w-5 text-primary" />
        <h3 className="font-semibold text-foreground">Tabelas de Preços</h3>
        <Badge variant="secondary" className="text-xs">{influencers.length} influenciador{influencers.length !== 1 ? "es" : ""}</Badge>
      </div>

      {influencers.map((influencer, index) => (
        <motion.div
          key={influencer.id}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: index * 0.1 }}
        >
          <Card>
            <CardHeader className="pb-4">
              <div className="flex items-center gap-4">
                <Avatar className="h-16 w-16 border-2 border-border">
                  <AvatarImage 
                    src={influencer.profile_photo_url || undefined} 
                    alt={influencer.name}
                  />
                  <AvatarFallback className="bg-primary/10 text-primary font-semibold text-lg">
                    {influencer.name.charAt(0)}
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <CardTitle className="text-lg">{influencer.name}</CardTitle>
                    <NicheBadge niche={influencer.niche} className="text-xs" />
                  </div>
                  <p className="text-sm text-muted-foreground">@{influencer.handle}</p>
                  {influencer.pricing && (
                    <div className="flex items-center gap-4 mt-2">
                      <div className="flex items-center gap-1 text-sm">
                        <Users className="h-4 w-4 text-muted-foreground" />
                        <span className="font-medium">{formatFollowers(influencer.pricing.followers_count)}</span>
                        <span className="text-muted-foreground">seguidores</span>
                      </div>
                      {influencer.pricing.engagement_rate && (
                        <div className="flex items-center gap-1 text-sm">
                          <TrendingUp className="h-4 w-4 text-muted-foreground" />
                          <span className="font-medium">{influencer.pricing.engagement_rate.toFixed(1)}%</span>
                          <span className="text-muted-foreground">engajamento</span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </CardHeader>
            
            <Separator />
            
            <CardContent className="pt-4">
              {!influencer.pricing ? (
                <div className="text-center py-6 text-muted-foreground">
                  <Sparkles className="h-8 w-8 mx-auto mb-2 opacity-50" />
                  <p className="text-sm">Tabela de preços será gerada automaticamente</p>
                </div>
              ) : (
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
                  {/* Feed Post */}
                  <div className="p-3 rounded-lg bg-muted/50 border">
                    <div className="flex items-center gap-2 mb-2">
                      <ImageIcon className="h-4 w-4 text-primary" />
                      <span className="text-xs font-medium text-muted-foreground">Post</span>
                    </div>
                    <p className="text-lg font-bold text-foreground">
                      R$ {formatCurrency(influencer.pricing.price_feed_post)}
                    </p>
                  </div>

                  {/* Story */}
                  <div className="p-3 rounded-lg bg-muted/50 border">
                    <div className="flex items-center gap-2 mb-2">
                      <FileText className="h-4 w-4 text-pink-500" />
                      <span className="text-xs font-medium text-muted-foreground">Story</span>
                    </div>
                    <p className="text-lg font-bold text-foreground">
                      R$ {formatCurrency(influencer.pricing.price_story)}
                    </p>
                  </div>

                  {/* Stories Pack */}
                  <div className="p-3 rounded-lg bg-muted/50 border">
                    <div className="flex items-center gap-2 mb-2">
                      <FileText className="h-4 w-4 text-purple-500" />
                      <span className="text-xs font-medium text-muted-foreground">Pack Stories</span>
                    </div>
                    <p className="text-lg font-bold text-foreground">
                      R$ {formatCurrency(influencer.pricing.price_feed_stories_pack)}
                    </p>
                  </div>

                  {/* Video Short */}
                  {influencer.pricing.price_video_short && (
                    <div className="p-3 rounded-lg bg-muted/50 border">
                      <div className="flex items-center gap-2 mb-2">
                        <Video className="h-4 w-4 text-blue-500" />
                        <span className="text-xs font-medium text-muted-foreground">Vídeo Curto</span>
                      </div>
                      <p className="text-lg font-bold text-foreground">
                        R$ {formatCurrency(influencer.pricing.price_video_short)}
                      </p>
                    </div>
                  )}

                  {/* Video Medium */}
                  {influencer.pricing.price_video_medium && (
                    <div className="p-3 rounded-lg bg-muted/50 border">
                      <div className="flex items-center gap-2 mb-2">
                        <Video className="h-4 w-4 text-indigo-500" />
                        <span className="text-xs font-medium text-muted-foreground">Vídeo Médio</span>
                      </div>
                      <p className="text-lg font-bold text-foreground">
                        R$ {formatCurrency(influencer.pricing.price_video_medium)}
                      </p>
                    </div>
                  )}

                  {/* Video Long */}
                  {influencer.pricing.price_video_long && (
                    <div className="p-3 rounded-lg bg-muted/50 border">
                      <div className="flex items-center gap-2 mb-2">
                        <Video className="h-4 w-4 text-cyan-500" />
                        <span className="text-xs font-medium text-muted-foreground">Vídeo Longo</span>
                      </div>
                      <p className="text-lg font-bold text-foreground">
                        R$ {formatCurrency(influencer.pricing.price_video_long)}
                      </p>
                    </div>
                  )}
                </div>
              )}
              
              {influencer.pricing?.is_custom_pricing && (
                <Badge variant="outline" className="mt-3 text-xs">
                  Preços personalizados
                </Badge>
              )}
            </CardContent>
          </Card>
        </motion.div>
      ))}
    </div>
  );
}