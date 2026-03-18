import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { ArrowLeft, Building2, Calendar, Target, Users, FileText, Video, Eye, Heart, MessageCircle, Share2, TrendingUp, BarChart3, CheckCircle2, Clock, Loader2 } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";
import { useBrandAuth } from "@/contexts/BrandAuthContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { format, differenceInDays, isAfter, isBefore, isWithinInterval } from "date-fns";
import { ptBR, enUS } from "date-fns/locale";

interface Campaign {
  id: string;
  name: string;
  status: string;
  objective: string | null;
  start_date: string | null;
  end_date: string | null;
  created_at: string;
  brand_name: string | null;
  cta: string | null;
}

interface ContentItem {
  id: string;
  type: string;
  format: string | null;
  topic: string | null;
  caption_v1: string | null;
  status: string;
  visual_asset_url: string | null;
  influencer: {
    id: string;
    name: string;
    handle: string;
    profile_photo_url: string | null;
    niche: string;
  } | null;
}

export default function BrandCampaignView() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user, brandAccess } = useBrandAuth();
  const { language } = useLanguage();
  const isPtBr = language === 'pt-BR';
  const locale = isPtBr ? ptBR : enUS;

  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [content, setContent] = useState<ContentItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [hasAccess, setHasAccess] = useState(true);

  useEffect(() => {
    if (!user || !brandAccess || !id) {
      navigate('/brand-login');
      return;
    }

    fetchCampaignData();
  }, [user, brandAccess, id]);

  const fetchCampaignData = async () => {
    if (!id || !brandAccess?.brand_id) return;

    try {
      // Fetch campaign
      const { data: campaignData, error: campaignError } = await supabase
        .from('campaigns')
        .select('*')
        .eq('id', id)
        .eq('brand_id', brandAccess.brand_id)
        .single();

      if (campaignError || !campaignData) {
        setHasAccess(false);
        setIsLoading(false);
        return;
      }

      setCampaign(campaignData);

      // Fetch content for this campaign
      const { data: contentData, error: contentError } = await supabase
        .from('content_items')
        .select(`
          id, type, format, topic, caption_v1, status, visual_asset_url,
          influencer:influencers(id, name, handle, profile_photo_url, niche)
        `)
        .eq('campaign_id', id)
        .order('created_at', { ascending: false });

      if (!contentError && contentData) {
        setContent(contentData as any);
      }
    } catch (error) {
      console.error('Error fetching campaign data:', error);
      setHasAccess(false);
    } finally {
      setIsLoading(false);
    }
  };

  // Calculate metrics
  const metrics = {
    totalContent: content.length,
    published: content.filter(c => c.status === 'Published').length,
    posts: content.filter(c => c.type === 'FeedPost' && c.format !== 'ReelVideo').length,
    reels: content.filter(c => c.format === 'ReelVideo').length,
    stories: content.filter(c => c.type === 'Story').length,
    influencers: [...new Set(content.map(c => c.influencer?.id).filter(Boolean))].length,
    // Simulated engagement (would come from real data)
    impressions: 0,
    likes: 0,
    comments: 0,
    engagementRate: 0,
  };

  // Group content by influencer
  const contentByInfluencer = content.reduce((acc, item) => {
    const infId = item.influencer?.id || 'unknown';
    if (!acc[infId]) {
      acc[infId] = {
        influencer: item.influencer,
        items: []
      };
    }
    acc[infId].items.push(item);
    return acc;
  }, {} as Record<string, { influencer: any; items: ContentItem[] }>);

  // Campaign status calculation
  const getCampaignStatus = () => {
    if (!campaign) return null;

    const now = new Date();
    const start = campaign.start_date ? new Date(campaign.start_date) : null;
    const end = campaign.end_date ? new Date(campaign.end_date) : null;

    if (start && end) {
      if (isBefore(now, start)) {
        const daysUntil = differenceInDays(start, now);
        return { 
          status: 'planned', 
          label: isPtBr ? 'Planejada' : 'Planned',
          detail: isPtBr ? `Começa em ${daysUntil} dias` : `Starts in ${daysUntil} days`
        };
      }
      if (isAfter(now, end)) {
        return { 
          status: 'ended', 
          label: isPtBr ? 'Encerrada' : 'Ended'
        };
      }
      if (isWithinInterval(now, { start, end })) {
        const daysRemaining = differenceInDays(end, now);
        const totalDays = differenceInDays(end, start);
        const progress = Math.round(((totalDays - daysRemaining) / totalDays) * 100);
        return { 
          status: 'active', 
          label: isPtBr ? 'Ativa' : 'Active',
          detail: isPtBr ? `${daysRemaining} dias restantes` : `${daysRemaining} days remaining`,
          progress
        };
      }
    }

    return { status: 'active', label: campaign.status };
  };

  const campaignStatus = getCampaignStatus();

  const formatNumber = (num: number) => {
    if (num >= 1000000) return `${(num / 1000000).toFixed(1)}M`;
    if (num >= 1000) return `${(num / 1000).toFixed(1)}K`;
    return num.toString();
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background">
        <div className="container mx-auto px-4 py-8">
          <Skeleton className="h-8 w-32 mb-8" />
          <Skeleton className="h-24 w-full mb-8" />
          <div className="grid grid-cols-4 gap-4 mb-8">
            {[...Array(4)].map((_, i) => (
              <Skeleton key={i} className="h-24" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (!hasAccess || !campaign) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Card className="max-w-md">
          <CardContent className="py-12 text-center">
            <Target className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" />
            <p className="text-lg font-medium">
              {isPtBr ? "Acesso Restrito" : "Access Restricted"}
            </p>
            <p className="text-sm text-muted-foreground mt-2">
              {isPtBr 
                ? "Você não tem permissão para visualizar esta campanha" 
                : "You don't have permission to view this campaign"}
            </p>
            <Button onClick={() => navigate('/brand-portal')} variant="outline" className="mt-4">
              <ArrowLeft className="h-4 w-4 mr-2" />
              {isPtBr ? "Voltar ao Portal" : "Back to Portal"}
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b bg-card">
        <div className="container mx-auto px-4 py-4">
          <Button 
            variant="ghost" 
            onClick={() => navigate('/brand-portal')}
            className="gap-2 mb-4"
          >
            <ArrowLeft className="h-4 w-4" />
            {isPtBr ? "Voltar ao Portal" : "Back to Portal"}
          </Button>

          <div className="flex items-center justify-between">
            <div>
              <div className="flex items-center gap-3">
                <h1 className="text-2xl font-bold">{campaign.name}</h1>
                <Badge 
                  variant={campaignStatus?.status === 'active' ? 'default' : 'secondary'}
                  className={campaignStatus?.status === 'active' ? 'bg-green-500' : ''}
                >
                  {campaignStatus?.label}
                </Badge>
              </div>
              {campaign.objective && (
                <p className="text-muted-foreground mt-1">{campaign.objective}</p>
              )}
            </div>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8 space-y-8">
        {/* Overview Section */}
        <section>
          <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <Target className="h-5 w-5 text-primary" />
            {isPtBr ? "Visão Geral" : "Overview"}
          </h2>

          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {/* Period Card */}
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
                    <Calendar className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">{isPtBr ? "Período" : "Period"}</p>
                    <p className="font-medium">
                      {campaign.start_date 
                        ? format(new Date(campaign.start_date), "dd MMM", { locale }) 
                        : "—"}
                      {" → "}
                      {campaign.end_date 
                        ? format(new Date(campaign.end_date), "dd MMM yyyy", { locale }) 
                        : isPtBr ? "Indefinido" : "Indefinite"}
                    </p>
                  </div>
                </div>
                {campaignStatus?.progress !== undefined && (
                  <div className="mt-4">
                    <div className="flex justify-between text-xs mb-1">
                      <span>{isPtBr ? "Progresso" : "Progress"}</span>
                      <span>{campaignStatus.progress}%</span>
                    </div>
                    <Progress value={campaignStatus.progress} className="h-2" />
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Influencers Card */}
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-lg bg-purple-500/10 flex items-center justify-center">
                    <Users className="h-5 w-5 text-purple-500" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold">{metrics.influencers}</p>
                    <p className="text-xs text-muted-foreground">
                      {isPtBr ? "Influenciadores" : "Influencers"}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Content Card */}
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-lg bg-blue-500/10 flex items-center justify-center">
                    <FileText className="h-5 w-5 text-blue-500" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold">{metrics.totalContent}</p>
                    <p className="text-xs text-muted-foreground">
                      {isPtBr ? "Conteúdos" : "Content Items"}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Published Card */}
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-lg bg-green-500/10 flex items-center justify-center">
                    <CheckCircle2 className="h-5 w-5 text-green-500" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold">{metrics.published}</p>
                    <p className="text-xs text-muted-foreground">
                      {isPtBr ? "Publicados" : "Published"}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </section>

        {/* Content & Metrics Tabs */}
        <Tabs defaultValue="content" className="space-y-6">
          <TabsList>
            <TabsTrigger value="content" className="gap-2">
              <FileText className="h-4 w-4" />
              {isPtBr ? "Conteúdos" : "Content"}
            </TabsTrigger>
            <TabsTrigger value="metrics" className="gap-2">
              <BarChart3 className="h-4 w-4" />
              {isPtBr ? "Métricas" : "Metrics"}
            </TabsTrigger>
          </TabsList>

          {/* Content Tab */}
          <TabsContent value="content" className="space-y-6">
            {Object.entries(contentByInfluencer).map(([infId, { influencer, items }]) => (
              <Card key={infId}>
                <CardHeader className="pb-3">
                  <div className="flex items-center gap-3">
                    <Avatar className="h-10 w-10">
                      <AvatarImage src={influencer?.profile_photo_url || ""} />
                      <AvatarFallback>{influencer?.name?.charAt(0) || "?"}</AvatarFallback>
                    </Avatar>
                    <div>
                      <CardTitle className="text-base">{influencer?.name || "Influenciador"}</CardTitle>
                      <CardDescription>@{influencer?.handle || "—"} • {influencer?.niche}</CardDescription>
                    </div>
                    <Badge variant="outline" className="ml-auto">
                      {items.length} {isPtBr ? "itens" : "items"}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {items.map((item) => (
                      <div 
                        key={item.id} 
                        className="p-4 rounded-lg border bg-muted/20 space-y-2"
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            {item.format === 'ReelVideo' ? (
                              <Video className="h-4 w-4 text-muted-foreground" />
                            ) : item.type === 'Story' ? (
                              <Eye className="h-4 w-4 text-muted-foreground" />
                            ) : (
                              <FileText className="h-4 w-4 text-muted-foreground" />
                            )}
                            <span className="text-sm font-medium">
                              {item.format === 'ReelVideo' ? 'Reel' : item.type === 'Story' ? 'Story' : 'Post'}
                            </span>
                          </div>
                          <Badge 
                            variant={item.status === 'Published' ? 'default' : 'secondary'}
                            className={item.status === 'Published' ? 'bg-green-500' : ''}
                          >
                            {item.status === 'Published' 
                              ? (isPtBr ? 'Publicado' : 'Published')
                              : item.status === 'Approved' 
                                ? (isPtBr ? 'Aprovado' : 'Approved')
                                : item.status}
                          </Badge>
                        </div>
                        
                        {item.topic && (
                          <p className="text-sm font-medium">{item.topic}</p>
                        )}
                        
                        {item.caption_v1 && (
                          <p className="text-sm text-muted-foreground line-clamp-3">
                            {item.caption_v1}
                          </p>
                        )}

                        {item.visual_asset_url && (
                          <img 
                            src={item.visual_asset_url} 
                            alt="Visual" 
                            className="rounded-md w-full h-32 object-cover mt-2"
                          />
                        )}
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            ))}

            {content.length === 0 && (
              <Card>
                <CardContent className="py-12 text-center">
                  <FileText className="h-12 w-12 mx-auto text-muted-foreground/30 mb-4" />
                  <p className="text-muted-foreground">
                    {isPtBr 
                      ? "Nenhum conteúdo gerado ainda" 
                      : "No content generated yet"}
                  </p>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          {/* Metrics Tab */}
          <TabsContent value="metrics" className="space-y-6">
            {/* Content Metrics */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <FileText className="h-5 w-5 text-primary" />
                  {isPtBr ? "Métricas de Conteúdo" : "Content Metrics"}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  <div className="text-center p-4 rounded-lg bg-muted/50">
                    <FileText className="h-6 w-6 mx-auto text-blue-500 mb-2" />
                    <p className="text-2xl font-bold">{metrics.posts}</p>
                    <p className="text-xs text-muted-foreground">Posts</p>
                  </div>
                  <div className="text-center p-4 rounded-lg bg-muted/50">
                    <Video className="h-6 w-6 mx-auto text-purple-500 mb-2" />
                    <p className="text-2xl font-bold">{metrics.reels}</p>
                    <p className="text-xs text-muted-foreground">Reels</p>
                  </div>
                  <div className="text-center p-4 rounded-lg bg-muted/50">
                    <Eye className="h-6 w-6 mx-auto text-orange-500 mb-2" />
                    <p className="text-2xl font-bold">{metrics.stories}</p>
                    <p className="text-xs text-muted-foreground">Stories</p>
                  </div>
                  <div className="text-center p-4 rounded-lg bg-muted/50">
                    <CheckCircle2 className="h-6 w-6 mx-auto text-green-500 mb-2" />
                    <p className="text-2xl font-bold">
                      {metrics.totalContent > 0 
                        ? `${Math.round((metrics.published / metrics.totalContent) * 100)}%` 
                        : "0%"}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {isPtBr ? "Taxa de Publicação" : "Publish Rate"}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Engagement Metrics */}
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-lg flex items-center gap-2">
                    <TrendingUp className="h-5 w-5 text-primary" />
                    {isPtBr ? "Engajamento" : "Engagement"}
                  </CardTitle>
                  {metrics.published === 0 && (
                    <Badge variant="outline" className="text-xs">
                      <Clock className="h-3 w-3 mr-1" />
                      {isPtBr ? "Dados após publicação" : "Data after publish"}
                    </Badge>
                  )}
                </div>
              </CardHeader>
              <CardContent>
                {metrics.published > 0 ? (
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
                    <div className="text-center p-4 rounded-lg bg-muted/50">
                      <Eye className="h-6 w-6 mx-auto text-blue-500 mb-2" />
                      <p className="text-2xl font-bold">{formatNumber(metrics.impressions)}</p>
                      <p className="text-xs text-muted-foreground">{isPtBr ? "Impressões" : "Impressions"}</p>
                    </div>
                    <div className="text-center p-4 rounded-lg bg-muted/50">
                      <Heart className="h-6 w-6 mx-auto text-red-500 mb-2" />
                      <p className="text-2xl font-bold">{formatNumber(metrics.likes)}</p>
                      <p className="text-xs text-muted-foreground">{isPtBr ? "Curtidas" : "Likes"}</p>
                    </div>
                    <div className="text-center p-4 rounded-lg bg-muted/50">
                      <MessageCircle className="h-6 w-6 mx-auto text-purple-500 mb-2" />
                      <p className="text-2xl font-bold">{formatNumber(metrics.comments)}</p>
                      <p className="text-xs text-muted-foreground">{isPtBr ? "Comentários" : "Comments"}</p>
                    </div>
                    <div className="text-center p-4 rounded-lg bg-muted/50">
                      <Share2 className="h-6 w-6 mx-auto text-orange-500 mb-2" />
                      <p className="text-2xl font-bold">0</p>
                      <p className="text-xs text-muted-foreground">{isPtBr ? "Compartilhamentos" : "Shares"}</p>
                    </div>
                    <div className="text-center p-4 rounded-lg bg-muted/50">
                      <TrendingUp className="h-6 w-6 mx-auto text-green-500 mb-2" />
                      <p className="text-2xl font-bold">{metrics.engagementRate.toFixed(1)}%</p>
                      <p className="text-xs text-muted-foreground">{isPtBr ? "Engajamento" : "Engagement"}</p>
                    </div>
                  </div>
                ) : (
                  <div className="py-8 text-center">
                    <BarChart3 className="h-12 w-12 mx-auto text-muted-foreground/30 mb-3" />
                    <p className="text-sm text-muted-foreground">
                      {isPtBr 
                        ? "Métricas de engajamento serão exibidas após a publicação dos conteúdos" 
                        : "Engagement metrics will be displayed after content is published"}
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Per Influencer Metrics */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Users className="h-5 w-5 text-primary" />
                  {isPtBr ? "Por Influenciador" : "By Influencer"}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {Object.entries(contentByInfluencer).map(([infId, { influencer, items }]) => {
                    const published = items.filter(i => i.status === 'Published').length;
                    
                    return (
                      <div key={infId} className="flex items-center justify-between p-3 rounded-lg border bg-muted/20">
                        <div className="flex items-center gap-3">
                          <Avatar className="h-8 w-8">
                            <AvatarImage src={influencer?.profile_photo_url || ""} />
                            <AvatarFallback>{influencer?.name?.charAt(0) || "?"}</AvatarFallback>
                          </Avatar>
                          <div>
                            <p className="text-sm font-medium">{influencer?.name}</p>
                            <p className="text-xs text-muted-foreground">@{influencer?.handle}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-4 text-sm">
                          <div className="text-center">
                            <p className="font-semibold">{items.length}</p>
                            <p className="text-xs text-muted-foreground">{isPtBr ? "Itens" : "Items"}</p>
                          </div>
                          <div className="text-center">
                            <p className="font-semibold">{published}</p>
                            <p className="text-xs text-muted-foreground">{isPtBr ? "Pub." : "Pub."}</p>
                          </div>
                          <div className="text-center">
                            <p className="font-semibold">—</p>
                            <p className="text-xs text-muted-foreground">{isPtBr ? "Eng." : "Eng."}</p>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}
