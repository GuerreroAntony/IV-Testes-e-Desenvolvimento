import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { motion, AnimatePresence } from "framer-motion";
import { 
  ArrowLeft, Megaphone, Plus, Eye, Clock, CheckCircle, 
  XCircle, AlertTriangle, Wallet, Loader2, ChevronRight,
  LogOut, RefreshCw
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { useCreatorAuth } from "@/contexts/CreatorAuthContext";
import { useUserWallet, formatCentsToBRL } from "@/hooks/useUserWallet";
import { useUserCampaigns, getCampaignDisplayStatus } from "@/hooks/useCampaignApproval";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

export default function MyCampaigns() {
  const navigate = useNavigate();
  const { signOut, profile, user } = useCreatorAuth();
  const { data: wallet, isLoading: walletLoading } = useUserWallet();
  const { data: campaigns, isLoading: campaignsLoading, refetch } = useUserCampaigns();

  const [activeTab, setActiveTab] = useState<"all" | "pending" | "active">("all");

  const getStatusConfig = (campaign: any) => {
    const displayStatus = getCampaignDisplayStatus(campaign);
    
    const configs: Record<string, { icon: React.ReactNode; bgColor: string }> = {
      draft: { icon: <Clock className="h-4 w-4" />, bgColor: "bg-gray-500" },
      pending_advertiser: { icon: <AlertTriangle className="h-4 w-4" />, bgColor: "bg-orange-500" },
      pending_influencer: { icon: <Clock className="h-4 w-4" />, bgColor: "bg-yellow-500" },
      active: { icon: <CheckCircle className="h-4 w-4" />, bgColor: "bg-green-500" },
      rejected: { icon: <XCircle className="h-4 w-4" />, bgColor: "bg-red-500" },
      completed: { icon: <CheckCircle className="h-4 w-4" />, bgColor: "bg-blue-500" },
    };

    return {
      ...displayStatus,
      ...configs[displayStatus.status],
    };
  };

  const filteredCampaigns = campaigns?.filter(campaign => {
    const status = getCampaignDisplayStatus(campaign);
    if (activeTab === "pending") {
      return status.status === "pending_advertiser" || status.status === "pending_influencer";
    }
    if (activeTab === "active") {
      return status.status === "active";
    }
    return true;
  }) || [];

  const pendingCount = campaigns?.filter(c => {
    const s = getCampaignDisplayStatus(c);
    return s.status === "pending_advertiser" || s.status === "pending_influencer";
  }).length || 0;

  const activeCount = campaigns?.filter(c => {
    const s = getCampaignDisplayStatus(c);
    return s.status === "active";
  }).length || 0;

  return (
    <>
      <Helmet>
        <title>Minhas Campanhas | Influenciadores Virtuais</title>
      </Helmet>

      <div className="min-h-screen bg-background">
        {/* Header */}
        <header className="border-b">
          <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between">
            <Link to="/account" className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors">
              <ArrowLeft className="h-4 w-4" />
              Voltar
            </Link>
            <div className="flex items-center gap-2">
              <Megaphone className="h-5 w-5 text-primary" />
              <span className="font-semibold">Minhas Campanhas</span>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={async () => {
                await signOut();
                navigate("/ads");
              }}
              className="text-muted-foreground hover:text-foreground"
            >
              <LogOut className="h-4 w-4 mr-2" />
              Sair
            </Button>
          </div>
        </header>

        <main className="max-w-4xl mx-auto px-4 py-6">
          {/* Wallet Balance */}
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-6"
          >
            <Card className="bg-primary/5 border-primary/20">
              <CardContent className="p-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                    <Wallet className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Saldo disponível</p>
                    <p className="text-xl font-bold text-primary">
                      {walletLoading ? "..." : formatCentsToBRL(wallet?.balance_cents || 0)}
                    </p>
                  </div>
                </div>
                <Button variant="outline" size="sm" onClick={() => navigate("/ads/campaign")}>
                  <Plus className="h-4 w-4 mr-1" />
                  Nova Campanha
                </Button>
              </CardContent>
            </Card>
          </motion.div>

          {/* Tabs */}
          <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as any)} className="mb-6">
            <div className="flex items-center justify-between mb-4">
              <TabsList>
                <TabsTrigger value="all" className="gap-2">
                  Todas
                  {campaigns && <Badge variant="secondary" className="ml-1">{campaigns.length}</Badge>}
                </TabsTrigger>
                <TabsTrigger value="pending" className="gap-2">
                  Pendentes
                  {pendingCount > 0 && <Badge className="ml-1 bg-orange-500">{pendingCount}</Badge>}
                </TabsTrigger>
                <TabsTrigger value="active" className="gap-2">
                  Ativas
                  {activeCount > 0 && <Badge className="ml-1 bg-green-500">{activeCount}</Badge>}
                </TabsTrigger>
              </TabsList>
              <Button variant="ghost" size="sm" onClick={() => refetch()}>
                <RefreshCw className="h-4 w-4" />
              </Button>
            </div>

            <TabsContent value={activeTab} className="mt-0">
              {campaignsLoading ? (
                <div className="space-y-3">
                  {[1, 2, 3].map(i => (
                    <Skeleton key={i} className="h-24 w-full" />
                  ))}
                </div>
              ) : filteredCampaigns.length === 0 ? (
                <Card>
                  <CardContent className="py-12 text-center">
                    <Megaphone className="h-12 w-12 text-muted-foreground/40 mx-auto mb-4" />
                    <h3 className="font-semibold mb-1">
                      {activeTab === "pending" 
                        ? "Nenhuma campanha pendente" 
                        : activeTab === "active"
                        ? "Nenhuma campanha ativa"
                        : "Nenhuma campanha encontrada"
                      }
                    </h3>
                    <p className="text-sm text-muted-foreground mb-4">
                      {activeTab === "all" && "Crie sua primeira campanha para começar"}
                    </p>
                    {activeTab === "all" && (
                      <Button onClick={() => navigate("/ads/campaign")}>
                        <Plus className="h-4 w-4 mr-2" />
                        Criar Campanha
                      </Button>
                    )}
                  </CardContent>
                </Card>
              ) : (
                <AnimatePresence mode="popLayout">
                  <div className="space-y-3">
                    {filteredCampaigns.map((campaign, index) => {
                      const statusConfig = getStatusConfig(campaign);
                      const influencers = campaign.campaign_influencers || [];

                      return (
                        <motion.div
                          key={campaign.id}
                          layout
                          initial={{ opacity: 0, y: 20 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, scale: 0.95 }}
                          transition={{ delay: index * 0.05 }}
                        >
                          <Card 
                            className="hover:border-primary/30 transition-colors cursor-pointer"
                            onClick={() => navigate(`/ads/campaign/${campaign.id}`)}
                          >
                            <CardContent className="p-4">
                              <div className="flex items-start gap-4">
                                <div className={`w-10 h-10 rounded-lg ${statusConfig.bgColor} flex items-center justify-center text-white shrink-0`}>
                                  {statusConfig.icon}
                                </div>
                                
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center gap-2 mb-1">
                                    <h3 className="font-semibold truncate">{campaign.name}</h3>
                                    <Badge className={`${statusConfig.bgColor} text-white shrink-0`}>
                                      {statusConfig.label}
                                    </Badge>
                                  </div>

                                  <p className="text-sm text-muted-foreground mb-2">
                                    Criada em {format(new Date(campaign.created_at), "dd 'de' MMMM", { locale: ptBR })}
                                  </p>

                                  {/* Influencers */}
                                  {influencers.length > 0 && (
                                    <div className="flex items-center gap-2">
                                      <div className="flex -space-x-2">
                                        {influencers.slice(0, 3).map((ci: any) => (
                                          <div 
                                            key={ci.id}
                                            className="w-6 h-6 rounded-full bg-muted border-2 border-background overflow-hidden"
                                          >
                                            {ci.influencers?.profile_photo_url ? (
                                              <img 
                                                src={ci.influencers.profile_photo_url} 
                                                alt="" 
                                                className="w-full h-full object-cover"
                                              />
                                            ) : (
                                              <div className="w-full h-full bg-primary/20" />
                                            )}
                                          </div>
                                        ))}
                                      </div>
                                      <span className="text-xs text-muted-foreground">
                                        {influencers.length} influenciador{influencers.length > 1 ? "es" : ""}
                                      </span>
                                    </div>
                                  )}

                                  {/* Financials */}
                                  <div className="flex items-center gap-4 mt-2 text-xs">
                                    {campaign.total_cost_cents > 0 && (
                                      <span className="text-muted-foreground">
                                        Custo: <strong>{formatCentsToBRL(campaign.total_cost_cents)}</strong>
                                      </span>
                                    )}
                                    {campaign.reserved_cost_cents > 0 && (
                                      <span className="text-yellow-600">
                                        Reservado: {formatCentsToBRL(campaign.reserved_cost_cents)}
                                      </span>
                                    )}
                                    {campaign.charged_cost_cents > 0 && (
                                      <span className="text-green-600">
                                        Cobrado: {formatCentsToBRL(campaign.charged_cost_cents)}
                                      </span>
                                    )}
                                  </div>
                                </div>

                                <ChevronRight className="h-5 w-5 text-muted-foreground shrink-0" />
                              </div>

                              {/* Action hint for pending campaigns */}
                              {statusConfig.status === "pending_advertiser" && (
                                <div className="mt-3 pt-3 border-t flex items-center justify-between">
                                  <span className="text-sm text-orange-600 font-medium">
                                    ⚠️ Revise e aprove os conteúdos gerados
                                  </span>
                                  <Button size="sm" variant="outline">
                                    <Eye className="h-4 w-4 mr-1" />
                                    Revisar
                                  </Button>
                                </div>
                              )}

                              {statusConfig.status === "pending_influencer" && (
                                <div className="mt-3 pt-3 border-t">
                                  <span className="text-sm text-yellow-600 font-medium">
                                    ⏳ Aguardando aprovação do influenciador
                                  </span>
                                </div>
                              )}
                            </CardContent>
                          </Card>
                        </motion.div>
                      );
                    })}
                  </div>
                </AnimatePresence>
              )}
            </TabsContent>
          </Tabs>
        </main>
      </div>
    </>
  );
}
