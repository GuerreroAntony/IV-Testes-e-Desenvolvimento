import { useState } from "react";
import { Helmet } from "react-helmet-async";
import { motion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { 
  Inbox, 
  DollarSign, 
  CheckCircle2, 
  XCircle, 
  Clock, 
  Eye,
  Download,
  ChevronRight,
  User,
  Image as ImageIcon,
  Video,
  FileText,
  TrendingUp,
  Wallet,
  AlertCircle,
  Trash2,
  Play,
  Sparkles,
  Users,
  Megaphone,
  Calendar as CalendarIcon,
  LogOut,
  CreditCard
} from "lucide-react";
import { useCreatorAuth } from "@/contexts/CreatorAuthContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { toast } from "sonner";
import { 
  usePendingCampaigns, 
  useApproveCampaign, 
  useRejectCampaign, 
  useOwnerEarnings,
  useOwnerCampaignStats,
  PendingCampaignInfluencer
} from "@/hooks/useOwnerCampaigns";
import { useOwnerApprovedContent, OwnerContentItem } from "@/hooks/useOwnerApprovedContent";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";

import { MyInfluencersTab } from "@/components/owner/MyInfluencersTab";
import { MyCampaignsTab } from "@/components/owner/MyCampaignsTab";
import { CreatorCalendarTab } from "@/components/owner/CreatorCalendarTab";
import { AdvertiserCalendarTab } from "@/components/owner/AdvertiserCalendarTab";
import { InfluencerPricingTab } from "@/components/owner/InfluencerPricingTab";
import { WalletTab } from "@/components/owner/WalletTab";
import { useUserInfluencers } from "@/hooks/useUserInfluencers";
import { useUserWallet } from "@/hooks/useUserWallet";
import { DemoModeBanner } from "@/components/demo/DemoModeBanner";

export default function AccountHome() {
  const navigate = useNavigate();
  const { signOut, profile } = useCreatorAuth();
  const [selectedCampaign, setSelectedCampaign] = useState<PendingCampaignInfluencer | null>(null);
  const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState("");
  const [detailsDialogOpen, setDetailsDialogOpen] = useState(false);

  const { data: pendingCampaigns, isLoading: loadingPending } = usePendingCampaigns();
  const { data: earningsData, isLoading: loadingEarnings } = useOwnerEarnings();
  const { data: stats, isLoading: loadingStats } = useOwnerCampaignStats();
  const { data: approvedContent, isLoading: loadingContent } = useOwnerApprovedContent();
  const { data: userInfluencers } = useUserInfluencers();
  const { data: wallet } = useUserWallet();
  
  // Count campaigns for user's influencers
  const campaignsCount = stats ? (stats.pending + stats.approved + stats.inProgress + stats.completed) : 0;
  
  const [selectedContentItem, setSelectedContentItem] = useState<OwnerContentItem | null>(null);
  const [contentDetailOpen, setContentDetailOpen] = useState(false);
  
  const approveMutation = useApproveCampaign();
  const rejectMutation = useRejectCampaign();

  const handleApprove = async (campaignInfluencer: PendingCampaignInfluencer) => {
    await approveMutation.mutateAsync({ campaignInfluencerId: campaignInfluencer.id });
  };

  const handleReject = async () => {
    if (!selectedCampaign) return;
    await rejectMutation.mutateAsync({ 
      campaignInfluencerId: selectedCampaign.id,
      reason: rejectReason 
    });
    setRejectDialogOpen(false);
    setRejectReason("");
    setSelectedCampaign(null);
  };

  const openRejectDialog = (campaign: PendingCampaignInfluencer) => {
    setSelectedCampaign(campaign);
    setRejectDialogOpen(true);
  };

  const openDetails = (campaign: PendingCampaignInfluencer) => {
    setSelectedCampaign(campaign);
    setDetailsDialogOpen(true);
  };

  const getContentTypeIcon = (type: string) => {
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

  const formatTokens = (tokens: number) => {
    return tokens.toLocaleString("pt-BR");
  };

  const userName = profile?.full_name || "Usuário";

  return (
    <>
      <Helmet>
        <title>Minha Conta | InfluencerOS</title>
      </Helmet>

      <main className="min-h-screen bg-background">
        {/* Demo Mode Banner */}
        <DemoModeBanner variant="platform" />
        
        {/* Header */}
        <header className="border-b border-border bg-card sticky top-0 z-50">
          <div className="max-w-6xl mx-auto px-4 py-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <User className="h-5 w-5 text-primary" />
                <span className="font-semibold text-foreground">
                  Olá, {userName}! 👋
                </span>
              </div>
              <div className="flex items-center gap-2">
                {/* Logout Button */}
                <Button 
                  variant="ghost" 
                  size="sm"
                  onClick={async () => {
                    await signOut();
                    navigate("/minhaconta", { replace: true });
                  }}
                  className="text-muted-foreground hover:text-destructive"
                >
                  <LogOut className="h-4 w-4 mr-1" />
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
                  <div className="w-10 h-10 rounded-full bg-amber-500/10 flex items-center justify-center">
                    <Clock className="h-5 w-5 text-amber-500" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-foreground">{stats?.pending || 0}</p>
                    <p className="text-xs text-muted-foreground">Aguardando Aprovação</p>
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
                    <p className="text-2xl font-bold text-foreground">{stats?.approved || 0}</p>
                    <p className="text-xs text-muted-foreground">Aprovadas</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                    <TrendingUp className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-foreground">{stats?.inProgress || 0}</p>
                    <p className="text-xs text-muted-foreground">Em Andamento</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="cursor-pointer hover:ring-2 hover:ring-primary/30 transition-all" onClick={() => {
              const tabsEl = document.querySelector('[value="wallet"]') as HTMLElement;
              tabsEl?.click();
            }}>
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-emerald-500/10 flex items-center justify-center">
                    <Wallet className="h-5 w-5 text-emerald-500" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-foreground">
                      {wallet ? `R$ ${(wallet.balance_cents / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}` : 'R$ 0,00'}
                    </p>
                    <p className="text-xs text-muted-foreground">Saldo Carteira</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Tabs */}
          <Tabs defaultValue="influencers" className="space-y-6">
            <TabsList className="flex h-auto gap-1 p-1 w-full overflow-x-auto [&::-webkit-scrollbar]:h-1.5 [&::-webkit-scrollbar-track]:bg-muted/30 [&::-webkit-scrollbar-track]:rounded-full [&::-webkit-scrollbar-thumb]:bg-muted-foreground/30 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb:hover]:bg-muted-foreground/50" style={{ flexWrap: 'nowrap' }}>
              <TabsTrigger value="influencers" className="flex items-center gap-1.5 px-2 sm:px-3 py-2 text-xs sm:text-sm whitespace-nowrap">
                <Users className="h-4 w-4 shrink-0" />
                <span className="hidden lg:inline">Meus Influenciadores</span>
                <span className="lg:hidden">Influencers</span>
                {(userInfluencers?.length || 0) > 0 && (
                  <Badge variant="secondary" className="ml-1 text-xs">{userInfluencers?.length}</Badge>
                )}
              </TabsTrigger>
              <TabsTrigger value="calendar" className="flex items-center gap-1.5 px-2 sm:px-3 py-2 text-xs sm:text-sm whitespace-nowrap">
                <CalendarIcon className="h-4 w-4 shrink-0" />
                <span>Calendário</span>
              </TabsTrigger>
              <TabsTrigger value="campaigns" className="flex items-center gap-1.5 px-2 sm:px-3 py-2 text-xs sm:text-sm whitespace-nowrap">
                <Megaphone className="h-4 w-4 shrink-0" />
                <span className="hidden lg:inline">Minhas Campanhas</span>
                <span className="lg:hidden">Campanhas</span>
                {campaignsCount > 0 && (
                  <Badge variant="secondary" className="ml-1 text-xs">{campaignsCount}</Badge>
                )}
              </TabsTrigger>
              <TabsTrigger value="content" className="flex items-center gap-1.5 px-2 sm:px-3 py-2 text-xs sm:text-sm whitespace-nowrap">
                <Sparkles className="h-4 w-4 shrink-0" />
                <span>Conteúdo</span>
                {(approvedContent?.length || 0) > 0 && (
                  <Badge variant="secondary" className="ml-1 text-xs">{approvedContent?.length}</Badge>
                )}
              </TabsTrigger>
              <TabsTrigger value="inbox" className="flex items-center gap-1.5 px-2 sm:px-3 py-2 text-xs sm:text-sm whitespace-nowrap">
                <Inbox className="h-4 w-4 shrink-0" />
                <span>Propostas</span>
                {(stats?.pending || 0) > 0 && (
                  <Badge variant="destructive" className="ml-1 text-xs">{stats?.pending}</Badge>
                )}
              </TabsTrigger>
              <TabsTrigger value="pricing" className="flex items-center gap-1.5 px-2 sm:px-3 py-2 text-xs sm:text-sm whitespace-nowrap">
                <DollarSign className="h-4 w-4 shrink-0" />
                <span>Preços</span>
                {(userInfluencers?.length || 0) > 0 && (
                  <Badge variant="secondary" className="ml-1 text-xs">{userInfluencers?.length}</Badge>
                )}
              </TabsTrigger>
              <TabsTrigger value="wallet" className="flex items-center gap-1.5 px-2 sm:px-3 py-2 text-xs sm:text-sm whitespace-nowrap">
                <CreditCard className="h-4 w-4 shrink-0" />
                <span>Carteira</span>
              </TabsTrigger>
              <TabsTrigger value="earnings" className="flex items-center gap-1.5 px-2 sm:px-3 py-2 text-xs sm:text-sm whitespace-nowrap">
                <Wallet className="h-4 w-4 shrink-0" />
                <span>Ganhos</span>
                {(earningsData?.earnings?.length || 0) > 0 && (
                  <Badge variant="secondary" className="ml-1 text-xs">{earningsData?.earnings?.length}</Badge>
                )}
              </TabsTrigger>
            </TabsList>

            {/* My Influencers Tab */}
            <TabsContent value="influencers" className="space-y-4">
              <MyInfluencersTab />
            </TabsContent>

            {/* Calendar Tab */}
            <TabsContent value="calendar" className="space-y-4">
              <CreatorCalendarTab />
              <Separator className="my-6" />
              <AdvertiserCalendarTab />
            </TabsContent>

            {/* My Campaigns Tab */}
            <TabsContent value="campaigns" className="space-y-4">
              <MyCampaignsTab />
            </TabsContent>

            {/* Pricing Tab */}
            <TabsContent value="pricing" className="space-y-4">
              <InfluencerPricingTab />
            </TabsContent>

            {/* Wallet Tab */}
            <TabsContent value="wallet" className="space-y-4">
              <WalletTab />
            </TabsContent>

            {/* Content Tab */}
            <TabsContent value="content" className="space-y-4">
              {/* Warning about 7 day expiration */}
              <Alert className="bg-amber-500/10 border-amber-500/30">
                <Trash2 className="h-4 w-4 text-amber-500" />
                <AlertDescription className="text-amber-700 dark:text-amber-400">
                  <strong>Atenção:</strong> O conteúdo gerado é automaticamente excluído após 7 dias da criação. 
                  Baixe ou publique o conteúdo antes que expire.
                </AlertDescription>
              </Alert>

              {loadingContent ? (
                <Card>
                  <CardContent className="p-8 text-center text-muted-foreground">
                    Carregando conteúdo...
                  </CardContent>
                </Card>
              ) : !approvedContent || approvedContent.length === 0 ? (
                <Card>
                  <CardContent className="p-8 text-center">
                    <Sparkles className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
                    <p className="font-medium text-foreground mb-2">Nenhum conteúdo disponível</p>
                    <p className="text-sm text-muted-foreground max-w-md mx-auto">
                      Seu conteúdo aparece aqui quando campanhas são aprovadas e o conteúdo é gerado para seus influenciadores.
                      Aprove propostas de marcas na aba "Propostas" para começar a receber conteúdo.
                    </p>
                  </CardContent>
                </Card>
              ) : (
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                  {approvedContent.map((item) => (
                    <motion.div
                      key={item.id}
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      className="cursor-pointer"
                      onClick={() => {
                        setSelectedContentItem(item);
                        setContentDetailOpen(true);
                      }}
                    >
                      <Card className="overflow-hidden hover:ring-2 hover:ring-primary/50 transition-all">
                        <div className="relative">
                          {/* Visual Preview */}
                          {item.visual_asset_url ? (
                            <div className="aspect-square relative">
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
                            </div>
                          ) : (
                            <div className="aspect-square bg-muted flex items-center justify-center">
                              {item.type === "VideoShort" ? (
                                <Video className="h-10 w-10 text-muted-foreground" />
                              ) : item.type === "Story" ? (
                                <FileText className="h-10 w-10 text-muted-foreground" />
                              ) : (
                                <ImageIcon className="h-10 w-10 text-muted-foreground" />
                              )}
                            </div>
                          )}

                          {/* Days remaining badge */}
                          {item.daysRemaining !== undefined && item.daysRemaining <= 3 && (
                            <div className="absolute top-2 right-2">
                              <Badge variant="destructive" className="text-xs">
                                {item.daysRemaining <= 0 ? "Expira hoje" : `${item.daysRemaining}d restantes`}
                              </Badge>
                            </div>
                          )}

                          {/* Type badge */}
                          <div className="absolute top-2 left-2">
                            <Badge variant="secondary" className="text-xs">
                              {getContentTypeIcon(item.type)}
                              <span className="ml-1">
                                {item.type === "FeedPost" ? "Post" : item.type === "VideoShort" ? "Vídeo" : "Story"}
                              </span>
                            </Badge>
                          </div>
                        </div>

                        <CardContent className="p-3">
                          <p className="text-sm font-medium truncate">{item.topic || "Sem título"}</p>
                          <p className="text-xs text-muted-foreground truncate">
                            {item.influencer?.name || "Influenciador"}
                          </p>
                        </CardContent>
                      </Card>
                    </motion.div>
                  ))}
                </div>
              )}
            </TabsContent>

            {/* Inbox Tab */}
            <TabsContent value="inbox" className="space-y-4">
              {loadingPending ? (
                <Card>
                  <CardContent className="p-8 text-center text-muted-foreground">
                    Carregando propostas...
                  </CardContent>
                </Card>
              ) : !pendingCampaigns || pendingCampaigns.length === 0 ? (
                <Card>
                  <CardContent className="p-8 text-center">
                    <Inbox className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
                    <p className="font-medium text-foreground mb-2">Nenhuma proposta pendente</p>
                    <p className="text-sm text-muted-foreground max-w-md mx-auto">
                      Quando marcas enviarem propostas de campanhas para seus influenciadores, elas aparecerão aqui para sua aprovação.
                    </p>
                  </CardContent>
                </Card>
              ) : (
                <div className="space-y-4">
                  {pendingCampaigns.map((campaign) => (
                    <motion.div
                      key={campaign.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                    >
                      <Card className="hover:ring-2 hover:ring-primary/30 transition-all">
                        <CardContent className="p-4">
                          <div className="flex items-center gap-4">
                            {/* Influencer Avatar */}
                            <Avatar className="h-12 w-12 border-2 border-border">
                              {campaign.influencer?.profile_photo_url ? (
                                <AvatarImage src={campaign.influencer.profile_photo_url} />
                              ) : (
                                <AvatarFallback>
                                  <User className="h-6 w-6" />
                                </AvatarFallback>
                              )}
                            </Avatar>

                            {/* Campaign Info */}
                            <div className="flex-1 min-w-0">
                              <p className="font-medium text-foreground truncate">
                                {campaign.campaign?.name || "Campanha sem nome"}
                              </p>
                              <p className="text-sm text-muted-foreground truncate">
                                Para: {campaign.influencer?.name || "Influenciador"}
                              </p>
                              <div className="flex items-center gap-2 mt-1">
                                <Badge variant="outline" className="text-xs">
                                  {campaign.campaign?.brand_name || "Marca"}
                                </Badge>
                                {campaign.token_cost && (
                                  <Badge variant="secondary" className="text-xs">
                                    {formatTokens(campaign.token_cost)} tokens
                                  </Badge>
                                )}
                              </div>
                            </div>

                            {/* Actions */}
                            <div className="flex items-center gap-2">
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => openDetails(campaign)}
                              >
                                <Eye className="h-4 w-4 mr-1" />
                                Ver
                              </Button>
                              <Button
                                variant="destructive"
                                size="sm"
                                onClick={() => openRejectDialog(campaign)}
                                disabled={rejectMutation.isPending}
                              >
                                <XCircle className="h-4 w-4 mr-1" />
                                Recusar
                              </Button>
                              <Button
                                size="sm"
                                onClick={() => handleApprove(campaign)}
                                disabled={approveMutation.isPending}
                              >
                                <CheckCircle2 className="h-4 w-4 mr-1" />
                                Aprovar
                              </Button>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    </motion.div>
                  ))}
                </div>
              )}
            </TabsContent>

            {/* Earnings Tab */}
            <TabsContent value="earnings" className="space-y-4">
              {loadingEarnings ? (
                <Card>
                  <CardContent className="p-8 text-center text-muted-foreground">
                    Carregando ganhos...
                  </CardContent>
                </Card>
              ) : (
                <>
                  {/* Earnings Summary */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                    <Card>
                      <CardContent className="p-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full bg-green-500/10 flex items-center justify-center">
                            <DollarSign className="h-5 w-5 text-green-500" />
                          </div>
                          <div>
                            <p className="text-2xl font-bold text-foreground">
                              R$ {((earningsData?.summary?.total || 0) / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                            </p>
                            <p className="text-xs text-muted-foreground">Total Ganho</p>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                    <Card>
                      <CardContent className="p-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full bg-amber-500/10 flex items-center justify-center">
                            <Clock className="h-5 w-5 text-amber-500" />
                          </div>
                          <div>
                            <p className="text-2xl font-bold text-foreground">
                              R$ {((earningsData?.summary?.pending || 0) / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                            </p>
                            <p className="text-xs text-muted-foreground">Pendente</p>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                    <Card>
                      <CardContent className="p-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                            <TrendingUp className="h-5 w-5 text-primary" />
                          </div>
                          <div>
                            <p className="text-2xl font-bold text-foreground">
                              {earningsData?.earnings?.length || 0}
                            </p>
                            <p className="text-xs text-muted-foreground">Campanhas Pagas</p>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  </div>

                  {/* Earnings History */}
                  {!earningsData?.earnings || earningsData.earnings.length === 0 ? (
                    <Card>
                      <CardContent className="p-8 text-center">
                        <Wallet className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
                        <p className="font-medium text-foreground mb-2">Nenhum ganho registrado</p>
                        <p className="text-sm text-muted-foreground max-w-md mx-auto">
                          Seus ganhos de campanhas aparecerão aqui quando o pagamento for processado.
                        </p>
                      </CardContent>
                    </Card>
                  ) : (
                    <Card>
                      <CardHeader>
                        <CardTitle className="text-lg">Histórico de Ganhos</CardTitle>
                      </CardHeader>
                      <CardContent className="p-0">
                        <div className="divide-y divide-border">
                          {earningsData.earnings.map((earning: any) => (
                            <div key={earning.id} className="p-4 flex items-center justify-between">
                              <div>
                                <p className="font-medium">{earning.campaign_name}</p>
                                <p className="text-sm text-muted-foreground">
                                  {earning.influencer_name} • {format(new Date(earning.created_at), "dd/MM/yyyy", { locale: ptBR })}
                                </p>
                              </div>
                              <div className="text-right">
                                <p className="font-bold text-green-600">
                                  +R$ {(earning.amount / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                                </p>
                                <Badge variant={earning.status === 'paid' ? 'default' : 'secondary'} className="text-xs">
                                  {earning.status === 'paid' ? 'Pago' : 'Pendente'}
                                </Badge>
                              </div>
                            </div>
                          ))}
                        </div>
                      </CardContent>
                    </Card>
                  )}
                </>
              )}
            </TabsContent>
          </Tabs>
        </div>
      </main>

      {/* Reject Dialog */}
      <Dialog open={rejectDialogOpen} onOpenChange={setRejectDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Recusar Proposta</DialogTitle>
            <DialogDescription>
              Você está recusando a proposta de campanha "{selectedCampaign?.campaign?.name}" para o influenciador {selectedCampaign?.influencer?.name}.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="reason">Motivo da recusa (opcional)</Label>
              <Textarea
                id="reason"
                placeholder="Explique brevemente o motivo da recusa..."
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRejectDialogOpen(false)}>
              Cancelar
            </Button>
            <Button 
              variant="destructive" 
              onClick={handleReject}
              disabled={rejectMutation.isPending}
            >
              {rejectMutation.isPending ? "Recusando..." : "Confirmar Recusa"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Details Dialog */}
      <Dialog open={detailsDialogOpen} onOpenChange={setDetailsDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{selectedCampaign?.campaign?.name}</DialogTitle>
            <DialogDescription>
              Detalhes da proposta de campanha para {selectedCampaign?.influencer?.name}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            {/* Campaign Details */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label className="text-muted-foreground">Marca</Label>
                <p className="font-medium">{selectedCampaign?.campaign?.brand_name || "Não especificada"}</p>
              </div>
              <div>
                <Label className="text-muted-foreground">Tokens Oferecidos</Label>
                <p className="font-medium">{selectedCampaign?.token_cost ? formatTokens(selectedCampaign.token_cost) : "Não definido"}</p>
              </div>
              <div>
                <Label className="text-muted-foreground">Período</Label>
                <p className="font-medium">
                  {selectedCampaign?.campaign?.start_date && selectedCampaign?.campaign?.end_date
                    ? `${format(new Date(selectedCampaign.campaign.start_date), "dd/MM/yyyy", { locale: ptBR })} - ${format(new Date(selectedCampaign.campaign.end_date), "dd/MM/yyyy", { locale: ptBR })}`
                    : "Não definido"}
                </p>
              </div>
              <div>
                <Label className="text-muted-foreground">Influenciador</Label>
                <p className="font-medium">{selectedCampaign?.influencer?.name}</p>
              </div>
            </div>

            {/* Content Items */}
            {selectedCampaign?.content_items && selectedCampaign.content_items.length > 0 && (
              <div className="space-y-2">
                <Label className="text-muted-foreground">Conteúdo Gerado ({selectedCampaign.content_items.length} itens)</Label>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                  {selectedCampaign.content_items.slice(0, 6).map((content: any) => (
                    <div key={content.id} className="aspect-square rounded-lg bg-muted overflow-hidden relative">
                      {content.visual_asset_url ? (
                        <img 
                          src={content.visual_asset_url} 
                          alt={content.topic || "Content"} 
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          {getContentTypeIcon(content.type)}
                        </div>
                      )}
                      <Badge className="absolute bottom-1 left-1 text-xs" variant="secondary">
                        {content.type === "FeedPost" ? "Post" : content.type === "VideoShort" ? "Vídeo" : "Story"}
                      </Badge>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDetailsDialogOpen(false)}>
              Fechar
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                setDetailsDialogOpen(false);
                if (selectedCampaign) openRejectDialog(selectedCampaign);
              }}
            >
              <XCircle className="h-4 w-4 mr-1" />
              Recusar
            </Button>
            <Button
              onClick={() => {
                if (selectedCampaign) handleApprove(selectedCampaign);
                setDetailsDialogOpen(false);
              }}
              disabled={approveMutation.isPending}
            >
              <CheckCircle2 className="h-4 w-4 mr-1" />
              Aprovar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Content Detail Dialog */}
      <Dialog open={contentDetailOpen} onOpenChange={setContentDetailOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{selectedContentItem?.topic || "Conteúdo"}</DialogTitle>
            <DialogDescription>
              {selectedContentItem?.influencer?.name} • {selectedContentItem?.type === "FeedPost" ? "Post" : selectedContentItem?.type === "VideoShort" ? "Vídeo" : "Story"}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {/* Visual */}
            {selectedContentItem?.visual_asset_url && (
              <div className="aspect-square rounded-lg overflow-hidden bg-muted">
                <img 
                  src={selectedContentItem.visual_asset_url} 
                  alt={selectedContentItem.topic || "Content"}
                  className="w-full h-full object-cover"
                />
              </div>
            )}

            {/* Caption */}
            {selectedContentItem?.caption_v1 && (
              <div className="space-y-1">
                <Label className="text-muted-foreground">Legenda</Label>
                <p className="text-sm whitespace-pre-wrap">{selectedContentItem.caption_v1}</p>
              </div>
            )}

            {/* Metadata */}
            <div className="grid grid-cols-2 gap-2 text-sm">
              <div>
                <Label className="text-muted-foreground">Criado em</Label>
                <p>{selectedContentItem?.created_at ? format(new Date(selectedContentItem.created_at), "dd/MM/yyyy HH:mm", { locale: ptBR }) : "-"}</p>
              </div>
              {selectedContentItem?.daysRemaining !== undefined && (
                <div>
                  <Label className="text-muted-foreground">Expira em</Label>
                  <p className={selectedContentItem.daysRemaining <= 3 ? "text-destructive font-medium" : ""}>
                    {selectedContentItem.daysRemaining <= 0 ? "Hoje" : `${selectedContentItem.daysRemaining} dias`}
                  </p>
                </div>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setContentDetailOpen(false)}>
              Fechar
            </Button>
            {selectedContentItem?.visual_asset_url && (
              <Button
                variant="secondary"
                onClick={async () => {
                  const { downloadFile } = await import("@/lib/downloadUtils");
                  await downloadFile(selectedContentItem.visual_asset_url!, `content-${selectedContentItem.id}.png`);
                }}
              >
                <Download className="h-4 w-4 mr-1" />
                Baixar Imagem
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
