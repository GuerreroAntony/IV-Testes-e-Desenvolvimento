import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { 
  Megaphone, 
  Clock, 
  CheckCircle2, 
  XCircle,
  Play,
  ChevronRight,
  Plus,
  Eye,
  Users,
  Building2
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Separator } from "@/components/ui/separator";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCreatorAuth } from "@/contexts/CreatorAuthContext";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

interface UserCampaign {
  id: string;
  name: string;
  brand_name: string | null;
  status: string;
  created_at: string;
  posts_per_influencer: number;
  reels_per_influencer: number;
}

interface InfluencerCampaign {
  id: string;
  campaign_id: string;
  owner_approval_status: string | null;
  token_cost: number | null;
  campaign: {
    id: string;
    name: string;
    brand_name: string | null;
    status: string;
    start_date: string | null;
    end_date: string | null;
  };
  influencer: {
    id: string;
    name: string;
    handle: string;
    profile_photo_url: string | null;
  };
  content_count: number;
}

const getStatusBadge = (status: string) => {
  switch (status) {
    case "Draft":
      return {
        label: "Rascunho",
        className: "bg-muted text-muted-foreground",
        icon: <Clock className="h-3 w-3" />
      };
    case "Active":
      return {
        label: "Ativa",
        className: "bg-green-500/10 text-green-600 border-green-500/30",
        icon: <Play className="h-3 w-3" />
      };
    case "Completed":
      return {
        label: "Concluída",
        className: "bg-blue-500/10 text-blue-600 border-blue-500/30",
        icon: <CheckCircle2 className="h-3 w-3" />
      };
    case "Paused":
      return {
        label: "Pausada",
        className: "bg-amber-500/10 text-amber-600 border-amber-500/30",
        icon: <Clock className="h-3 w-3" />
      };
    case "Cancelled":
      return {
        label: "Cancelada",
        className: "bg-red-500/10 text-red-600 border-red-500/30",
        icon: <XCircle className="h-3 w-3" />
      };
    default:
      return {
        label: status,
        className: "bg-muted text-muted-foreground",
        icon: null
      };
  }
};

const getApprovalBadge = (status: string | null) => {
  switch (status) {
    case "approved":
      return {
        label: "Aprovada",
        className: "bg-green-500/10 text-green-600 border-green-500/30",
      };
    case "pending":
      return {
        label: "Aguardando",
        className: "bg-amber-500/10 text-amber-600 border-amber-500/30",
      };
    case "rejected":
      return {
        label: "Rejeitada",
        className: "bg-red-500/10 text-red-600 border-red-500/30",
      };
    case "not_required":
      return {
        label: "Automática",
        className: "bg-blue-500/10 text-blue-600 border-blue-500/30",
      };
    default:
      return null;
  }
};

export function MyCampaignsTab() {
  const navigate = useNavigate();
  const { user } = useCreatorAuth();

  // Fetch B2C campaigns created by this user (advertiser mode)
  const { data: myCampaigns, isLoading: loadingMy } = useQuery({
    queryKey: ["user-campaigns", user?.id],
    queryFn: async () => {
      if (!user) return [];
      
      const { data, error } = await supabase
        .from("campaigns")
        .select("id, name, brand_name, status, created_at, posts_per_influencer, reels_per_influencer")
        .eq("campaign_type", "B2C")
        .eq("b2c_user_id", user.id)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data as UserCampaign[];
    },
    enabled: !!user,
  });

  // Fetch campaigns that use the user's influencers (creator mode)
  const { data: influencerCampaigns, isLoading: loadingInfluencer } = useQuery({
    queryKey: ["influencer-campaigns", user?.id],
    queryFn: async () => {
      if (!user) return [];
      
      // Get influencers created by user
      const { data: userInfluencers, error: infError } = await supabase
        .from("influencers")
        .select("id, name, handle, profile_photo_url")
        .eq("created_by", user.id)
        .is("deleted_at", null);

      if (infError) throw infError;
      if (!userInfluencers || userInfluencers.length === 0) return [];

      const influencerIds = userInfluencers.map((i) => i.id);

      // Get campaign_influencers for these influencers
      const { data: ciData, error: ciError } = await supabase
        .from("campaign_influencers")
        .select(`
          id,
          campaign_id,
          influencer_id,
          owner_approval_status,
          token_cost
        `)
        .in("influencer_id", influencerIds);

      if (ciError) throw ciError;
      if (!ciData || ciData.length === 0) return [];

      const campaignIds = [...new Set(ciData.map((ci) => ci.campaign_id))];

      // Get campaigns
      const { data: campaigns, error: campError } = await supabase
        .from("campaigns")
        .select("id, name, brand_name, status, start_date, end_date")
        .in("id", campaignIds);

      if (campError) throw campError;

      // Get content counts
      const { data: contentCounts, error: contentError } = await supabase
        .from("content_items")
        .select("campaign_id, influencer_id")
        .in("campaign_id", campaignIds)
        .in("influencer_id", influencerIds);

      if (contentError) throw contentError;

      // Combine data
      const result: InfluencerCampaign[] = ciData.map((ci) => {
        const campaign = campaigns?.find((c) => c.id === ci.campaign_id);
        const influencer = userInfluencers.find((i) => i.id === ci.influencer_id);
        const contentCount = contentCounts?.filter(
          (c) => c.campaign_id === ci.campaign_id && c.influencer_id === ci.influencer_id
        ).length || 0;

        return {
          id: ci.id,
          campaign_id: ci.campaign_id,
          owner_approval_status: ci.owner_approval_status,
          token_cost: ci.token_cost,
          campaign: campaign || { id: ci.campaign_id, name: "Unknown", brand_name: null, status: "Unknown", start_date: null, end_date: null },
          influencer: influencer || { id: ci.influencer_id, name: "Unknown", handle: "unknown", profile_photo_url: null },
          content_count: contentCount,
        };
      });

      return result;
    },
    enabled: !!user,
  });

  const isLoading = loadingMy || loadingInfluencer;

  if (isLoading) {
    return (
      <div className="space-y-4">
        {[1, 2].map((i) => (
          <Card key={i}>
            <CardContent className="p-4">
              <div className="space-y-2">
                <Skeleton className="h-5 w-48" />
                <Skeleton className="h-4 w-32" />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  const hasMyCampaigns = myCampaigns && myCampaigns.length > 0;
  const hasInfluencerCampaigns = influencerCampaigns && influencerCampaigns.length > 0;

  if (!hasMyCampaigns && !hasInfluencerCampaigns) {
    return (
      <Card>
        <CardContent className="p-8 text-center">
          <Megaphone className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
          <h3 className="font-semibold text-foreground mb-2">
            Nenhuma campanha encontrada
          </h3>
          <p className="text-muted-foreground mb-4 max-w-sm mx-auto">
            Crie sua primeira campanha com Influenciadores Virtuais ou aguarde 
            propostas de marcas para seus influenciadores.
          </p>
          <Button onClick={() => navigate("/ads/campaign")}>
            <Plus className="h-4 w-4 mr-2" />
            Criar Campanha
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header with create button - always visible when there are any campaigns */}
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          {(myCampaigns?.length || 0) + (influencerCampaigns?.length || 0)} campanha{((myCampaigns?.length || 0) + (influencerCampaigns?.length || 0)) !== 1 ? "s" : ""} encontrada{((myCampaigns?.length || 0) + (influencerCampaigns?.length || 0)) !== 1 ? "s" : ""}
        </p>
        <Button variant="outline" size="sm" onClick={() => navigate("/ads/campaign")}>
          <Plus className="h-4 w-4 mr-2" />
          Nova Campanha
        </Button>
      </div>

      {/* Campaigns using my influencers */}
      {hasInfluencerCampaigns && (
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <Building2 className="h-5 w-5 text-primary" />
            <h3 className="font-semibold text-foreground">Campanhas com meus Influenciadores</h3>
            <Badge variant="secondary" className="text-xs">{influencerCampaigns.length}</Badge>
          </div>

          {influencerCampaigns.map((item, index) => {
            const statusConfig = getStatusBadge(item.campaign.status);
            const approvalBadge = getApprovalBadge(item.owner_approval_status);
            
            return (
              <motion.div
                key={item.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.05 }}
              >
                <Card className="hover:ring-2 hover:ring-primary/30 transition-all">
                  <CardContent className="p-4">
                    <div className="flex items-center gap-4">
                      {/* Influencer Avatar */}
                      <Avatar className="h-12 w-12 border-2 border-border">
                        <AvatarImage 
                          src={item.influencer.profile_photo_url || undefined} 
                          alt={item.influencer.name}
                        />
                        <AvatarFallback className="bg-primary/10 text-primary font-semibold">
                          {item.influencer.name.charAt(0)}
                        </AvatarFallback>
                      </Avatar>

                      {/* Info */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="font-semibold text-foreground truncate">
                            {item.campaign.brand_name || item.campaign.name}
                          </h3>
                          <Badge variant="outline" className={statusConfig.className}>
                            {statusConfig.icon}
                            <span className="ml-1">{statusConfig.label}</span>
                          </Badge>
                          {approvalBadge && (
                            <Badge variant="outline" className={approvalBadge.className}>
                              {approvalBadge.label}
                            </Badge>
                          )}
                        </div>
                        <div className="flex items-center gap-3 mt-1 text-sm text-muted-foreground">
                          <span>@{item.influencer.handle}</span>
                          <span>•</span>
                          <span>{item.content_count} conteúdo{item.content_count !== 1 ? "s" : ""}</span>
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

                      <ChevronRight className="h-5 w-5 text-muted-foreground flex-shrink-0" />
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            );
          })}
        </div>
      )}

      {hasMyCampaigns && hasInfluencerCampaigns && (
        <Separator />
      )}

      {/* My B2C campaigns */}
      {hasMyCampaigns && (
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <Megaphone className="h-5 w-5 text-primary" />
            <h3 className="font-semibold text-foreground">Minhas Campanhas (Anunciante)</h3>
            <Badge variant="secondary" className="text-xs">{myCampaigns.length}</Badge>
          </div>

          {myCampaigns.map((campaign, index) => {
            const statusConfig = getStatusBadge(campaign.status);
            const totalContent = campaign.posts_per_influencer + campaign.reels_per_influencer;
            
            return (
              <motion.div
                key={campaign.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.05 }}
              >
                <Card 
                  className="cursor-pointer hover:ring-2 hover:ring-primary/50 transition-all"
                  onClick={() => navigate(`/ads/campaign/${campaign.id}`)}
                >
                  <CardContent className="p-4">
                    <div className="flex items-center gap-4">
                      {/* Icon */}
                      <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
                        <Megaphone className="h-6 w-6 text-primary" />
                      </div>

                      {/* Info */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="font-semibold text-foreground truncate">
                            {campaign.brand_name || campaign.name}
                          </h3>
                          <Badge variant="outline" className={statusConfig.className}>
                            {statusConfig.icon}
                            <span className="ml-1">{statusConfig.label}</span>
                          </Badge>
                        </div>
                        <div className="flex items-center gap-3 mt-1 text-sm text-muted-foreground">
                          <span>
                            {format(new Date(campaign.created_at), "dd MMM yyyy", { locale: ptBR })}
                          </span>
                          <span>•</span>
                          <span>{totalContent} conteúdo{totalContent !== 1 ? "s" : ""}</span>
                        </div>
                      </div>

                      {/* View button */}
                      <Button 
                        variant="ghost" 
                        size="sm" 
                        className="flex-shrink-0"
                        onClick={(e) => {
                          e.stopPropagation();
                          navigate(`/ads/campaign/${campaign.id}`);
                        }}
                      >
                        <Eye className="h-4 w-4 mr-1" />
                        Ver
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
}
