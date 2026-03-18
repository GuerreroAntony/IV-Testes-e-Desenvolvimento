import { useState } from "react";
import { Helmet } from "react-helmet-async";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  TrendingUp,
  Eye,
  Heart,
  MessageCircle,
  Wallet,
  Calendar as CalendarIcon,
  Image as ImageIcon,
  Video,
  FileText,
  Play,
  Clock,
  CheckCircle2,
  Megaphone,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useAdvertiserCampaigns, useAdvertiserStats, AdvertiserCampaign } from "@/hooks/useAdvertiserCampaigns";
import { useCreatorAuth } from "@/contexts/CreatorAuthContext";
import { DemoModeBanner } from "@/components/demo/DemoModeBanner";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

export default function AdvertiserDashboard() {
  const navigate = useNavigate();
  const { user, signOut } = useCreatorAuth();
  const { data: campaigns, isLoading } = useAdvertiserCampaigns();
  const { stats } = useAdvertiserStats();
  
  const [selectedCampaign, setSelectedCampaign] = useState<AdvertiserCampaign | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);

  const formatNumber = (num: number) => {
    if (num >= 1000000) return `${(num / 1000000).toFixed(1)}M`;
    if (num >= 1000) return `${(num / 1000).toFixed(1)}K`;
    return num.toLocaleString("pt-BR");
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "Active":
        return <Badge className="bg-green-500">Ativa</Badge>;
      case "Completed":
        return <Badge variant="secondary">Concluída</Badge>;
      case "Scheduled":
        return <Badge className="bg-blue-500">Agendada</Badge>;
      case "Published":
        return <Badge className="bg-green-600">Publicado</Badge>;
      case "Approved":
        return <Badge className="bg-amber-500">Aprovado</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  const getContentIcon = (type: string) => {
    switch (type) {
      case "FeedPost":
        return <ImageIcon className="h-4 w-4" />;
      case "Story":
        return <FileText className="h-4 w-4" />;
      case "VideoShort":
        return <Video className="h-4 w-4" />;
      default:
        return <FileText className="h-4 w-4" />;
    }
  };

  const openCampaignDetail = (campaign: AdvertiserCampaign) => {
    setSelectedCampaign(campaign);
    setDetailOpen(true);
  };

  return (
    <>
      <Helmet>
        <title>Dashboard do Anunciante | InfluencerOS</title>
      </Helmet>

      <main className="min-h-screen bg-background">
        {/* Demo Mode Banner */}
        <DemoModeBanner variant="advertiser" />
        
        {/* Header */}
        <header className="border-b border-border bg-card sticky top-0 z-50">
          <div className="max-w-6xl mx-auto px-4 py-4">
            <div className="flex items-center justify-between">
              <Button variant="ghost" onClick={() => navigate("/account")}>
                <ArrowLeft className="h-4 w-4 mr-2" />
                Voltar
              </Button>
              <div className="flex items-center gap-2">
                <Megaphone className="h-5 w-5 text-primary" />
                <span className="font-semibold text-foreground">Dashboard do Anunciante</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-sm text-muted-foreground">{user?.email}</span>
                <Button variant="outline" size="sm" onClick={() => signOut()}>
                  Sair
                </Button>
              </div>
            </div>
          </div>
        </header>

        <div className="max-w-6xl mx-auto px-4 py-8">
          {/* Stats Cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                    <Wallet className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-foreground">{formatNumber(stats.totalSpend)}</p>
                    <p className="text-xs text-muted-foreground">Créditos Gastos</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-blue-500/10 flex items-center justify-center">
                    <Eye className="h-5 w-5 text-blue-500" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-foreground">{formatNumber(stats.totalReach)}</p>
                    <p className="text-xs text-muted-foreground">Alcance Total</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-pink-500/10 flex items-center justify-center">
                    <Heart className="h-5 w-5 text-pink-500" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-foreground">{stats.avgEngagement.toFixed(1)}%</p>
                    <p className="text-xs text-muted-foreground">Engajamento Médio</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-green-500/10 flex items-center justify-center">
                    <CheckCircle2 className="h-5 w-5 text-green-500" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-foreground">{stats.publishedContent}/{stats.totalContent}</p>
                    <p className="text-xs text-muted-foreground">Conteúdos Publicados</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Campaigns */}
          <Tabs defaultValue="campaigns" className="space-y-6">
            <TabsList>
              <TabsTrigger value="campaigns" className="flex items-center gap-2">
                <Megaphone className="h-4 w-4" />
                Minhas Campanhas
              </TabsTrigger>
              <TabsTrigger value="calendar" className="flex items-center gap-2">
                <CalendarIcon className="h-4 w-4" />
                Calendário de Entregas
              </TabsTrigger>
            </TabsList>

            <TabsContent value="campaigns" className="space-y-4">
              {/* Header with New Campaign button */}
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold text-foreground">Minhas Campanhas</h2>
                <Button onClick={() => navigate("/ads/campaign")}>
                  <Megaphone className="h-4 w-4 mr-2" />
                  Nova Campanha
                </Button>
              </div>

              {isLoading ? (
                <Card>
                  <CardContent className="p-8 text-center text-muted-foreground">
                    Carregando campanhas...
                  </CardContent>
                </Card>
              ) : !campaigns || campaigns.length === 0 ? (
                <Card>
                  <CardContent className="p-8 text-center">
                    <Megaphone className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
                    <p className="font-medium text-foreground mb-2">Nenhuma campanha encontrada</p>
                    <p className="text-sm text-muted-foreground">
                      Suas campanhas aparecerão aqui quando você criar uma.
                    </p>
                    <Button className="mt-4" onClick={() => navigate("/ads/campaign")}>
                      Criar Campanha
                    </Button>
                  </CardContent>
                </Card>
              ) : (
                <div className="grid gap-4">
                  {campaigns.map((campaign) => (
                    <motion.div
                      key={campaign.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                    >
                      <Card 
                        className="cursor-pointer hover:ring-2 hover:ring-primary/50 transition-all"
                        onClick={() => openCampaignDetail(campaign)}
                      >
                        <CardHeader className="pb-2">
                          <div className="flex items-center justify-between">
                            <div>
                              <CardTitle className="text-lg">{campaign.name}</CardTitle>
                              <CardDescription>
                                {campaign.brand_name} • {campaign.start_date && format(new Date(campaign.start_date), "dd MMM", { locale: ptBR })} 
                                {campaign.end_date && ` - ${format(new Date(campaign.end_date), "dd MMM yyyy", { locale: ptBR })}`}
                              </CardDescription>
                            </div>
                            {getStatusBadge(campaign.status)}
                          </div>
                        </CardHeader>
                        <CardContent>
                          <div className="flex flex-wrap gap-6">
                            {/* Influencers */}
                            <div className="flex items-center gap-2">
                              <Users className="h-4 w-4 text-muted-foreground" />
                              <div className="flex -space-x-2">
                                {campaign.influencers.slice(0, 3).map((inf: any) => (
                                  <Avatar key={inf.id} className="h-8 w-8 border-2 border-background">
                                    <AvatarImage src={inf.profile_photo_url || undefined} />
                                    <AvatarFallback className="text-xs">{inf.name.charAt(0)}</AvatarFallback>
                                  </Avatar>
                                ))}
                              </div>
                              <span className="text-sm text-muted-foreground">
                                {campaign.influencers.length} influencer{campaign.influencers.length !== 1 ? "s" : ""}
                              </span>
                            </div>

                            {/* Metrics */}
                            {campaign.metrics && (
                              <>
                                <div className="flex items-center gap-1 text-sm">
                                  <Eye className="h-4 w-4 text-muted-foreground" />
                                  <span>{formatNumber(campaign.metrics.reach)}</span>
                                </div>
                                <div className="flex items-center gap-1 text-sm">
                                  <Heart className="h-4 w-4 text-muted-foreground" />
                                  <span>{formatNumber(campaign.metrics.likes)}</span>
                                </div>
                                <div className="flex items-center gap-1 text-sm">
                                  <MessageCircle className="h-4 w-4 text-muted-foreground" />
                                  <span>{formatNumber(campaign.metrics.comments)}</span>
                                </div>
                              </>
                            )}

                            {/* Cost */}
                            <div className="flex items-center gap-1 text-sm ml-auto">
                              <Wallet className="h-4 w-4 text-muted-foreground" />
                              <span className="font-medium">{formatNumber(campaign.total_cost)} créditos</span>
                            </div>
                          </div>

                          {/* Content Preview */}
                          {campaign.content_items.length > 0 && (
                            <div className="mt-4 flex gap-2 overflow-x-auto pb-2">
                              {campaign.content_items.slice(0, 4).map((item: any) => {
                                console.log("Content item preview:", item.id, "visual_asset_url:", item.visual_asset_url);
                                return (
                                  <div 
                                    key={item.id} 
                                    className="relative flex-shrink-0 w-20 h-20 rounded-lg overflow-hidden bg-muted"
                                  >
                                    {item.visual_asset_url ? (
                                      <div className="relative w-full h-full">
                                        <div className="absolute inset-0 flex items-center justify-center">
                                          {getContentIcon(item.type)}
                                        </div>
                                        <img 
                                          src={item.visual_asset_url} 
                                          alt={item.topic || "Conteúdo da campanha"} 
                                          className="relative z-10 w-full h-full object-cover"
                                          loading="lazy"
                                          referrerPolicy="no-referrer"
                                          crossOrigin="anonymous"
                                          onLoad={() => console.log("Image loaded successfully:", item.id)}
                                          onError={(e) => {
                                            console.error("Image failed to load:", item.id, item.visual_asset_url);
                                            // Keep layout + show fallback icon underneath
                                            e.currentTarget.style.opacity = "0";
                                          }}
                                        />
                                      </div>
                                    ) : (
                                      <div className="w-full h-full flex items-center justify-center">
                                        {getContentIcon(item.type)}
                                      </div>
                                    )}
                                    <div className="absolute bottom-1 left-1">
                                      <Badge variant="secondary" className="text-[10px] px-1 py-0">
                                        {item.type === "FeedPost" ? "Post" : item.type === "Story" ? "Story" : "Vídeo"}
                                      </Badge>
                                    </div>
                                  </div>
                                );
                              })}
                              {campaign.content_items.length > 4 && (
                                <div className="flex-shrink-0 w-20 h-20 rounded-lg bg-muted flex items-center justify-center text-sm text-muted-foreground">
                                  +{campaign.content_items.length - 4}
                                </div>
                              )}
                            </div>
                          )}
                        </CardContent>
                      </Card>
                    </motion.div>
                  ))}
                </div>
              )}
            </TabsContent>

            <TabsContent value="calendar" className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <CalendarIcon className="h-5 w-5" />
                    Cronograma de Entregas
                  </CardTitle>
                  <CardDescription>
                    Visualize todas as publicações agendadas das suas campanhas
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {campaigns && campaigns.length > 0 ? (
                    <div className="space-y-3">
                      {campaigns.flatMap(campaign => 
                        campaign.content_items.map(item => ({
                          ...item,
                          campaignName: campaign.name,
                          brandName: campaign.brand_name,
                          influencers: campaign.influencers,
                        }))
                      )
                      .filter(item => item.scheduled_at)
                      .sort((a, b) => new Date(a.scheduled_at!).getTime() - new Date(b.scheduled_at!).getTime())
                      .map((item: any) => (
                        <div 
                          key={item.id}
                          className="flex items-center gap-4 p-3 rounded-lg border border-border bg-card"
                        >
                          {/* Date */}
                          <div className="flex-shrink-0 w-16 text-center">
                            <div className="text-2xl font-bold text-foreground">
                              {format(new Date(item.scheduled_at), "dd", { locale: ptBR })}
                            </div>
                            <div className="text-xs text-muted-foreground uppercase">
                              {format(new Date(item.scheduled_at), "MMM", { locale: ptBR })}
                            </div>
                          </div>

                          {/* Content Preview */}
                          <div className="flex-shrink-0 w-12 h-12 rounded-lg overflow-hidden bg-muted">
                            {item.visual_asset_url ? (
                              <img
                                src={item.visual_asset_url}
                                alt={item.topic || "Conteúdo"}
                                className="w-full h-full object-cover"
                                loading="lazy"
                                referrerPolicy="no-referrer"
                                crossOrigin="anonymous"
                                onError={(e) => {
                                  e.currentTarget.style.display = "none";
                                }}
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center">
                                {getContentIcon(item.type)}
                              </div>
                            )}
                          </div>

                          {/* Info */}
                          <div className="flex-1 min-w-0">
                            <p className="font-medium text-foreground truncate">{item.topic || "Conteúdo"}</p>
                            <p className="text-sm text-muted-foreground">{item.campaignName}</p>
                          </div>

                          {/* Type & Status */}
                          <div className="flex items-center gap-2">
                            <Badge variant="outline">
                              {item.type === "FeedPost" ? "Post" : item.type === "Story" ? "Story" : "Vídeo"}
                            </Badge>
                            {getStatusBadge(item.status)}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-center text-muted-foreground py-8">
                      Nenhum conteúdo agendado
                    </p>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </div>

        {/* Campaign Detail Dialog */}
        <Dialog open={detailOpen} onOpenChange={setDetailOpen}>
          <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
            {selectedCampaign && (
              <>
                <DialogHeader>
                  <DialogTitle className="flex items-center gap-2">
                    {selectedCampaign.name}
                    {getStatusBadge(selectedCampaign.status)}
                  </DialogTitle>
                </DialogHeader>

                <div className="space-y-6">
                  {/* Campaign Info */}
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <p className="text-sm text-muted-foreground">Marca</p>
                      <p className="font-medium">{selectedCampaign.brand_name}</p>
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Período</p>
                      <p className="font-medium">
                        {selectedCampaign.start_date && format(new Date(selectedCampaign.start_date), "dd/MM/yyyy")}
                        {selectedCampaign.end_date && ` - ${format(new Date(selectedCampaign.end_date), "dd/MM/yyyy")}`}
                      </p>
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Objetivo</p>
                      <p className="font-medium">{selectedCampaign.objective || "Não definido"}</p>
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Custo Total</p>
                      <p className="font-medium text-primary">{formatNumber(selectedCampaign.total_cost)} créditos</p>
                    </div>
                  </div>

                  {/* Metrics */}
                  {selectedCampaign.metrics && (
                    <div>
                      <h4 className="font-medium mb-3">Métricas</h4>
                      <div className="grid grid-cols-4 gap-3">
                        <div className="p-3 rounded-lg bg-muted text-center">
                          <p className="text-xl font-bold">{formatNumber(selectedCampaign.metrics.reach)}</p>
                          <p className="text-xs text-muted-foreground">Alcance</p>
                        </div>
                        <div className="p-3 rounded-lg bg-muted text-center">
                          <p className="text-xl font-bold">{formatNumber(selectedCampaign.metrics.impressions)}</p>
                          <p className="text-xs text-muted-foreground">Impressões</p>
                        </div>
                        <div className="p-3 rounded-lg bg-muted text-center">
                          <p className="text-xl font-bold">{selectedCampaign.metrics.engagement_rate.toFixed(1)}%</p>
                          <p className="text-xs text-muted-foreground">Engajamento</p>
                        </div>
                        <div className="p-3 rounded-lg bg-muted text-center">
                          <p className="text-xl font-bold">{formatNumber(selectedCampaign.metrics.likes)}</p>
                          <p className="text-xs text-muted-foreground">Curtidas</p>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Influencers */}
                  <div>
                    <h4 className="font-medium mb-3">Influenciadores</h4>
                    <div className="flex flex-wrap gap-3">
                      {selectedCampaign.influencers.map((inf: any) => (
                        <div key={inf.id} className="flex items-center gap-2 p-2 rounded-lg bg-muted">
                          <Avatar className="h-8 w-8">
                            <AvatarImage src={inf.profile_photo_url || undefined} />
                            <AvatarFallback>{inf.name.charAt(0)}</AvatarFallback>
                          </Avatar>
                          <div>
                            <p className="text-sm font-medium">{inf.name}</p>
                            <p className="text-xs text-muted-foreground">@{inf.handle}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Content Items */}
                  <div>
                    <h4 className="font-medium mb-3">Conteúdos ({selectedCampaign.content_items.length})</h4>
                    <div className="grid grid-cols-3 gap-3">
                      {selectedCampaign.content_items.map((item: any) => (
                        <div key={item.id} className="rounded-lg overflow-hidden border border-border">
                          <div className="aspect-square relative bg-muted">
                            {item.visual_asset_url ? (
                              <img 
                                src={item.visual_asset_url} 
                                alt={item.topic || "Content"} 
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center">
                                {getContentIcon(item.type)}
                              </div>
                            )}
                            <div className="absolute top-2 right-2">
                              {getStatusBadge(item.status)}
                            </div>
                          </div>
                          <div className="p-2">
                            <p className="text-sm font-medium truncate">{item.topic || "Conteúdo"}</p>
                            <p className="text-xs text-muted-foreground">
                              {item.scheduled_at && format(new Date(item.scheduled_at), "dd/MM HH:mm")}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </>
            )}
          </DialogContent>
        </Dialog>
      </main>
    </>
  );
}