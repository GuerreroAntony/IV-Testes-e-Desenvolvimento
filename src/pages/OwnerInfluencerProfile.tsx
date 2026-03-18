import { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { motion } from "framer-motion";
import { 
  ArrowLeft, 
  User, 
  Image as ImageIcon, 
  Video, 
  FileText,
  DollarSign,
  TrendingUp,
  Users,
  Calendar,
  Sparkles,
  Play,
  Eye,
  Download,
  ExternalLink,
  CreditCard
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCreatorAuth } from "@/contexts/CreatorAuthContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { NicheBadge } from "@/components/ui/NicheBadge";
import { DemoModeBanner } from "@/components/demo/DemoModeBanner";
import { InfluencerSubscriptionCard } from "@/components/owner/InfluencerSubscriptionCard";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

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

export default function OwnerInfluencerProfile() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useCreatorAuth();

  // Fetch influencer data
  const { data: influencer, isLoading: loadingInfluencer } = useQuery({
    queryKey: ["owner-influencer", id, user?.id],
    queryFn: async () => {
      if (!user || !id) return null;
      
      const { data, error } = await supabase
        .from("influencers")
        .select("*")
        .eq("id", id)
        .eq("created_by", user.id)
        .maybeSingle();

      if (error) throw error;
      return data;
    },
    enabled: !!user && !!id,
  });

  // Fetch pricing data
  const { data: pricing, isLoading: loadingPricing } = useQuery({
    queryKey: ["owner-influencer-pricing", id],
    queryFn: async () => {
      if (!id) return null;
      
      const { data, error } = await supabase
        .from("influencer_pricing")
        .select("*")
        .eq("influencer_id", id)
        .maybeSingle();

      if (error) throw error;
      return data;
    },
    enabled: !!id,
  });

  // Fetch content items
  const { data: contentItems, isLoading: loadingContent } = useQuery({
    queryKey: ["owner-influencer-content", id],
    queryFn: async () => {
      if (!id) return [];
      
      const { data, error } = await supabase
        .from("content_items")
        .select(`
          id, type, topic, caption_v1, visual_asset_url, video_asset_url, 
          status, created_at, campaign_id,
          campaigns (id, name, brand_name)
        `)
        .eq("influencer_id", id)
        .order("created_at", { ascending: false })
        .limit(20);

      if (error) throw error;
      return data || [];
    },
    enabled: !!id,
  });

  // Fetch campaigns
  const { data: campaigns, isLoading: loadingCampaigns } = useQuery({
    queryKey: ["owner-influencer-campaigns", id],
    queryFn: async () => {
      if (!id) return [];
      
      const { data, error } = await supabase
        .from("campaign_influencers")
        .select(`
          id, campaign_id, owner_approval_status, token_cost,
          campaigns (id, name, brand_name, status, start_date, end_date)
        `)
        .eq("influencer_id", id)
        .order("campaign_id", { ascending: false });

      if (error) throw error;
      return data || [];
    },
    enabled: !!id,
  });

  const isLoading = loadingInfluencer || loadingPricing;

  if (isLoading) {
    return (
      <main className="min-h-screen bg-background">
        <DemoModeBanner variant="platform" />
        <header className="border-b border-border bg-card sticky top-0 z-50">
          <div className="max-w-4xl mx-auto px-4 py-4">
            <div className="flex items-center gap-4">
              <Skeleton className="h-10 w-24" />
              <Skeleton className="h-6 w-48" />
            </div>
          </div>
        </header>
        <div className="max-w-4xl mx-auto px-4 py-8">
          <div className="flex items-center gap-6 mb-8">
            <Skeleton className="h-24 w-24 rounded-full" />
            <div className="space-y-2">
              <Skeleton className="h-8 w-48" />
              <Skeleton className="h-5 w-32" />
            </div>
          </div>
        </div>
      </main>
    );
  }

  if (!influencer) {
    return (
      <main className="min-h-screen bg-background">
        <DemoModeBanner variant="platform" />
        <header className="border-b border-border bg-card sticky top-0 z-50">
          <div className="max-w-4xl mx-auto px-4 py-4">
            <Button variant="ghost" onClick={() => navigate("/account")}>
              <ArrowLeft className="h-4 w-4 mr-2" />
              Voltar
            </Button>
          </div>
        </header>
        <div className="max-w-4xl mx-auto px-4 py-8">
          <Card>
            <CardContent className="p-8 text-center">
              <User className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="font-semibold text-foreground mb-2">Influenciador não encontrado</h3>
              <p className="text-muted-foreground">
                Este influenciador não existe ou você não tem permissão para visualizá-lo.
              </p>
            </CardContent>
          </Card>
        </div>
      </main>
    );
  }

  return (
    <>
      <Helmet>
        <title>{influencer.name} | Portal do Proprietário</title>
      </Helmet>

      <main className="min-h-screen bg-background">
        <DemoModeBanner variant="platform" />
        
        {/* Header */}
        <header className="border-b border-border bg-card sticky top-0 z-50">
          <div className="max-w-4xl mx-auto px-4 py-4">
            <div className="flex items-center justify-between">
              <Button variant="ghost" onClick={() => navigate("/account")}>
                <ArrowLeft className="h-4 w-4 mr-2" />
                Voltar
              </Button>
            </div>
          </div>
        </header>

        <div className="max-w-4xl mx-auto px-4 py-8">
          {/* Profile Header */}
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex flex-col md:flex-row items-center md:items-start gap-6 mb-8"
          >
            <Avatar className="h-28 w-28 border-4 border-border shadow-lg">
              <AvatarImage 
                src={influencer.profile_photo_url || undefined} 
                alt={influencer.name}
              />
              <AvatarFallback className="bg-primary/10 text-primary font-bold text-3xl">
                {influencer.name.charAt(0)}
              </AvatarFallback>
            </Avatar>

            <div className="flex-1 text-center md:text-left">
              <div className="flex flex-col md:flex-row items-center md:items-start gap-2 mb-2">
                <h1 className="text-2xl font-bold text-foreground">{influencer.name}</h1>
                <NicheBadge niche={influencer.niche} />
                <Badge variant={influencer.status === "Active" ? "default" : "secondary"}>
                  {influencer.status === "Active" ? "Ativo" : influencer.status}
                </Badge>
              </div>
              <p className="text-muted-foreground mb-4">@{influencer.handle}</p>

              {/* Quick Stats */}
              {pricing && (
                <div className="flex flex-wrap justify-center md:justify-start gap-4">
                  <div className="flex items-center gap-2 text-sm">
                    <Users className="h-4 w-4 text-muted-foreground" />
                    <span className="font-semibold">{formatFollowers(pricing.followers_count)}</span>
                    <span className="text-muted-foreground">seguidores</span>
                  </div>
                  {pricing.engagement_rate && (
                    <div className="flex items-center gap-2 text-sm">
                      <TrendingUp className="h-4 w-4 text-muted-foreground" />
                      <span className="font-semibold">{pricing.engagement_rate.toFixed(1)}%</span>
                      <span className="text-muted-foreground">engajamento</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          </motion.div>

          {/* Tabs */}
          <Tabs defaultValue="subscription" className="space-y-6">
            <TabsList className="grid w-full grid-cols-4">
              <TabsTrigger value="subscription" className="flex items-center gap-2">
                <CreditCard className="h-4 w-4" />
                <span className="hidden sm:inline">Assinatura</span>
                <span className="sm:hidden">Plano</span>
              </TabsTrigger>
              <TabsTrigger value="pricing" className="flex items-center gap-2">
                <DollarSign className="h-4 w-4" />
                <span className="hidden sm:inline">Preços</span>
                <span className="sm:hidden">R$</span>
              </TabsTrigger>
              <TabsTrigger value="content" className="flex items-center gap-2">
                <ImageIcon className="h-4 w-4" />
                <span className="hidden sm:inline">Conteúdo</span>
                <span className="sm:hidden">Posts</span>
                {contentItems && contentItems.length > 0 && (
                  <Badge variant="secondary" className="ml-1 text-xs">{contentItems.length}</Badge>
                )}
              </TabsTrigger>
              <TabsTrigger value="campaigns" className="flex items-center gap-2">
                <Calendar className="h-4 w-4" />
                <span className="hidden sm:inline">Campanhas</span>
                <span className="sm:hidden">Camp.</span>
                {campaigns && campaigns.length > 0 && (
                  <Badge variant="secondary" className="ml-1 text-xs">{campaigns.length}</Badge>
                )}
              </TabsTrigger>
            </TabsList>

            {/* Subscription Tab */}
            <TabsContent value="subscription" className="space-y-4">
              <InfluencerSubscriptionCard
                influencerId={influencer.id}
                influencerName={influencer.name}
                currentPlan={influencer.subscription_plan}
                subscriptionStatus={influencer.subscription_status}
                validUntil={influencer.subscription_valid_until}
                billingMethod={influencer.billing_method}
                nextBillingDate={influencer.next_billing_date}
              />
            </TabsContent>

            {/* Pricing Tab */}
            <TabsContent value="pricing" className="space-y-4">
              {!pricing ? (
                <Card>
                  <CardContent className="p-8 text-center">
                    <Sparkles className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
                    <p className="font-medium text-foreground mb-2">Tabela de preços em geração</p>
                    <p className="text-sm text-muted-foreground">
                      A tabela de preços será gerada automaticamente com base nas métricas do influenciador.
                    </p>
                  </CardContent>
                </Card>
              ) : (
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <DollarSign className="h-5 w-5 text-primary" />
                      Tabela de Preços
                    </CardTitle>
                    <CardDescription>
                      Valores calculados automaticamente com base em métricas e nicho
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                      {/* Feed Post */}
                      <div className="p-4 rounded-lg bg-muted/50 border">
                        <div className="flex items-center gap-2 mb-2">
                          <ImageIcon className="h-5 w-5 text-primary" />
                          <span className="font-medium">Post Feed</span>
                        </div>
                        <p className="text-2xl font-bold text-foreground">
                          R$ {formatCurrency(pricing.price_feed_post)}
                        </p>
                      </div>

                      {/* Story */}
                      <div className="p-4 rounded-lg bg-muted/50 border">
                        <div className="flex items-center gap-2 mb-2">
                          <FileText className="h-5 w-5 text-pink-500" />
                          <span className="font-medium">Story</span>
                        </div>
                        <p className="text-2xl font-bold text-foreground">
                          R$ {formatCurrency(pricing.price_story)}
                        </p>
                      </div>

                      {/* Stories Pack */}
                      <div className="p-4 rounded-lg bg-muted/50 border">
                        <div className="flex items-center gap-2 mb-2">
                          <FileText className="h-5 w-5 text-purple-500" />
                          <span className="font-medium">Pack Stories</span>
                        </div>
                        <p className="text-2xl font-bold text-foreground">
                          R$ {formatCurrency(pricing.price_feed_stories_pack)}
                        </p>
                      </div>

                      {/* Video Short */}
                      {pricing.price_video_short && (
                        <div className="p-4 rounded-lg bg-muted/50 border">
                          <div className="flex items-center gap-2 mb-2">
                            <Video className="h-5 w-5 text-blue-500" />
                            <span className="font-medium">Vídeo Curto</span>
                          </div>
                          <p className="text-2xl font-bold text-foreground">
                            R$ {formatCurrency(pricing.price_video_short)}
                          </p>
                        </div>
                      )}

                      {/* Video Medium */}
                      {pricing.price_video_medium && (
                        <div className="p-4 rounded-lg bg-muted/50 border">
                          <div className="flex items-center gap-2 mb-2">
                            <Video className="h-5 w-5 text-indigo-500" />
                            <span className="font-medium">Vídeo Médio</span>
                          </div>
                          <p className="text-2xl font-bold text-foreground">
                            R$ {formatCurrency(pricing.price_video_medium)}
                          </p>
                        </div>
                      )}

                      {/* Video Long */}
                      {pricing.price_video_long && (
                        <div className="p-4 rounded-lg bg-muted/50 border">
                          <div className="flex items-center gap-2 mb-2">
                            <Video className="h-5 w-5 text-cyan-500" />
                            <span className="font-medium">Vídeo Longo</span>
                          </div>
                          <p className="text-2xl font-bold text-foreground">
                            R$ {formatCurrency(pricing.price_video_long)}
                          </p>
                        </div>
                      )}
                    </div>

                    {pricing.is_custom_pricing && (
                      <Badge variant="outline" className="mt-4">
                        Preços personalizados
                      </Badge>
                    )}
                  </CardContent>
                </Card>
              )}
            </TabsContent>

            {/* Content Tab */}
            <TabsContent value="content" className="space-y-4">
              {loadingContent ? (
                <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                  {[1, 2, 3].map((i) => (
                    <Skeleton key={i} className="aspect-square rounded-lg" />
                  ))}
                </div>
              ) : !contentItems || contentItems.length === 0 ? (
                <Card>
                  <CardContent className="p-8 text-center">
                    <ImageIcon className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
                    <p className="font-medium text-foreground mb-2">Nenhum conteúdo gerado</p>
                    <p className="text-sm text-muted-foreground">
                      O conteúdo aparecerá aqui quando campanhas forem aprovadas e executadas.
                    </p>
                  </CardContent>
                </Card>
              ) : (
                <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                  {contentItems.map((item: any) => (
                    <motion.div
                      key={item.id}
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                    >
                      <Card className="overflow-hidden">
                        <div className="relative aspect-square">
                          {item.visual_asset_url ? (
                            <>
                              <img 
                                src={item.visual_asset_url} 
                                alt={item.topic || "Content"}
                                className="w-full h-full object-cover"
                              />
                              {item.video_asset_url && (
                                <div className="absolute inset-0 bg-black/30 flex items-center justify-center">
                                  <Play className="h-10 w-10 text-white" />
                                </div>
                              )}
                            </>
                          ) : (
                            <div className="w-full h-full bg-muted flex items-center justify-center">
                              {item.type === "VideoShort" ? (
                                <Video className="h-10 w-10 text-muted-foreground" />
                              ) : (
                                <ImageIcon className="h-10 w-10 text-muted-foreground" />
                              )}
                            </div>
                          )}

                          {/* Type badge */}
                          <Badge 
                            variant="secondary" 
                            className="absolute bottom-2 left-2 bg-black/60 text-white border-0"
                          >
                            {item.type === "FeedPost" ? "Post" : item.type === "Story" ? "Story" : "Vídeo"}
                          </Badge>

                          {/* Status badge */}
                          <Badge 
                            variant={item.status === "Published" ? "default" : "secondary"}
                            className="absolute top-2 right-2"
                          >
                            {item.status}
                          </Badge>
                        </div>
                        <CardContent className="p-3">
                          {item.topic && (
                            <p className="text-sm font-medium line-clamp-2 mb-1">{item.topic}</p>
                          )}
                          {item.campaigns && (
                            <p className="text-xs text-muted-foreground">
                              {item.campaigns.brand_name || item.campaigns.name}
                            </p>
                          )}
                          <p className="text-xs text-muted-foreground mt-1">
                            {format(new Date(item.created_at), "dd MMM yyyy", { locale: ptBR })}
                          </p>
                        </CardContent>
                      </Card>
                    </motion.div>
                  ))}
                </div>
              )}
            </TabsContent>

            {/* Campaigns Tab */}
            <TabsContent value="campaigns" className="space-y-4">
              {loadingCampaigns ? (
                <div className="space-y-3">
                  {[1, 2].map((i) => (
                    <Skeleton key={i} className="h-20 rounded-lg" />
                  ))}
                </div>
              ) : !campaigns || campaigns.length === 0 ? (
                <Card>
                  <CardContent className="p-8 text-center">
                    <Calendar className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
                    <p className="font-medium text-foreground mb-2">Nenhuma campanha</p>
                    <p className="text-sm text-muted-foreground">
                      As campanhas com este influenciador aparecerão aqui.
                    </p>
                  </CardContent>
                </Card>
              ) : (
                <div className="space-y-3">
                  {campaigns.map((item: any) => (
                    <Card key={item.id}>
                      <CardContent className="p-4">
                        <div className="flex items-center gap-4">
                          <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
                            <Calendar className="h-6 w-6 text-primary" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <h3 className="font-semibold text-foreground truncate">
                                {item.campaigns?.brand_name || item.campaigns?.name || "Campanha"}
                              </h3>
                              <Badge variant={item.campaigns?.status === "Active" ? "default" : "secondary"}>
                                {item.campaigns?.status || "Unknown"}
                              </Badge>
                              {item.owner_approval_status === "approved" && (
                                <Badge variant="outline" className="bg-green-500/10 text-green-600 border-green-500/30">
                                  Aprovada
                                </Badge>
                              )}
                            </div>
                            <div className="flex items-center gap-3 mt-1 text-sm text-muted-foreground">
                              {item.campaigns?.start_date && (
                                <span>
                                  {format(new Date(item.campaigns.start_date), "dd MMM", { locale: ptBR })}
                                  {item.campaigns.end_date && ` - ${format(new Date(item.campaigns.end_date), "dd MMM", { locale: ptBR })}`}
                                </span>
                              )}
                              {item.token_cost && (
                                <>
                                  <span>•</span>
                                  <span className="text-green-600 font-medium">
                                    R$ {item.token_cost.toLocaleString("pt-BR")}
                                  </span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </TabsContent>
          </Tabs>
        </div>
      </main>
    </>
  );
}