import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { 
  User, 
  Clock, 
  CheckCircle2, 
  XCircle, 
  AlertCircle,
  ChevronRight,
  Plus,
  Sparkles
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { NicheBadge } from "@/components/ui/NicheBadge";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCreatorAuth } from "@/contexts/CreatorAuthContext";
import { Database } from "@/integrations/supabase/types";

type InfluencerRow = Database["public"]["Tables"]["influencers"]["Row"];

interface StatusBadgeConfig {
  label: string;
  variant: "default" | "secondary" | "destructive" | "outline";
  icon: React.ReactNode;
  className: string;
}

const getStatusBadge = (subscriptionStatus: string | null, status: string): StatusBadgeConfig => {
  // Check subscription billing status first
  if (subscriptionStatus === "overdue") {
    return {
      label: "Pagamento Pendente",
      variant: "destructive",
      icon: <AlertCircle className="h-3 w-3" />,
      className: "bg-amber-500/10 text-amber-600 border-amber-500/30"
    };
  }

  if (subscriptionStatus === "canceled") {
    return {
      label: "Assinatura Cancelada",
      variant: "destructive",
      icon: <XCircle className="h-3 w-3" />,
      className: "bg-red-500/10 text-red-600 border-red-500/30"
    };
  }
  
  if (subscriptionStatus === "paused") {
    return {
      label: "Assinatura Pausada",
      variant: "outline",
      icon: <Clock className="h-3 w-3" />,
      className: "bg-muted text-muted-foreground"
    };
  }

  // Check approval status
  if (subscriptionStatus === "pending_approval") {
    return {
      label: "Aguardando Aprovação",
      variant: "secondary",
      icon: <Clock className="h-3 w-3" />,
      className: "bg-amber-500/10 text-amber-600 border-amber-500/30"
    };
  }
  
  if (subscriptionStatus === "rejected") {
    return {
      label: "Rejeitado",
      variant: "destructive",
      icon: <XCircle className="h-3 w-3" />,
      className: "bg-red-500/10 text-red-600 border-red-500/30"
    };
  }
  
  // Active subscription
  if (subscriptionStatus === "active" || subscriptionStatus === "approved" || status === "Active") {
    return {
      label: "Ativo",
      variant: "default",
      icon: <CheckCircle2 className="h-3 w-3" />,
      className: "bg-green-500/10 text-green-600 border-green-500/30"
    };
  }
  
  if (status === "Paused") {
    return {
      label: "Pausado",
      variant: "outline",
      icon: <AlertCircle className="h-3 w-3" />,
      className: "bg-muted text-muted-foreground"
    };
  }

  if (status === "Archived") {
    return {
      label: "Arquivado",
      variant: "outline",
      icon: <AlertCircle className="h-3 w-3" />,
      className: "bg-muted text-muted-foreground"
    };
  }
  
  return {
    label: status || "Desconhecido",
    variant: "outline",
    icon: null,
    className: ""
  };
};

export function MyInfluencersTab() {
  const navigate = useNavigate();
  const { user, isLoading: authLoading } = useCreatorAuth();
  
  const { data: influencers, isLoading } = useQuery({
    queryKey: ["user-influencers", user?.id],
    queryFn: async () => {
      if (!user) return [];
      
      const { data, error } = await supabase
        .from("influencers")
        .select("*")
        .eq("created_by", user.id)
        .is("deleted_at", null)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data as InfluencerRow[];
    },
    enabled: !!user && !authLoading,
  });

  if (isLoading) {
    return (
      <div className="space-y-4">
        {[1, 2].map((i) => (
          <Card key={i}>
            <CardContent className="p-4">
              <div className="flex items-center gap-4">
                <Skeleton className="h-14 w-14 rounded-full" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-5 w-40" />
                  <Skeleton className="h-4 w-24" />
                </div>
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
          <User className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
          <h3 className="font-semibold text-foreground mb-2">
            Nenhum Influenciador Virtual criado
          </h3>
          <p className="text-muted-foreground mb-4 max-w-sm mx-auto">
            Crie seu primeiro Influenciador Virtual ou Gêmeo Digital e comece a 
            ganhar com campanhas de marcas.
          </p>
          <Button onClick={() => navigate("/ads/create-influencer")}>
            <Plus className="h-4 w-4 mr-2" />
            Criar Influenciador
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header with create button */}
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          {influencers.length} influenciador{influencers.length !== 1 ? "es" : ""} criado{influencers.length !== 1 ? "s" : ""}
        </p>
        <Button variant="outline" size="sm" onClick={() => navigate("/ads/create-influencer")}>
          <Plus className="h-4 w-4 mr-2" />
          Criar Novo
        </Button>
      </div>

      {/* Influencers list */}
      {influencers.map((influencer, index) => {
        const statusConfig = getStatusBadge(influencer.subscription_status, influencer.status);
        
        return (
          <motion.div
            key={influencer.id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.1 }}
          >
            <Card 
              className="cursor-pointer hover:ring-2 hover:ring-primary/50 transition-all"
              onClick={() => navigate(`/account/influencer/${influencer.id}`)}
            >
              <CardContent className="p-4">
                <div className="flex items-center gap-4">
                  {/* Avatar */}
                  <Avatar className="h-14 w-14 border-2 border-border">
                    <AvatarImage 
                      src={influencer.profile_photo_url || undefined} 
                      alt={influencer.name}
                    />
                    <AvatarFallback className="bg-primary/10 text-primary font-semibold">
                      {influencer.name.charAt(0)}
                    </AvatarFallback>
                  </Avatar>

                  {/* Info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-semibold text-foreground truncate">
                        {influencer.name}
                      </h3>
                      <Badge variant="outline" className={statusConfig.className}>
                        {statusConfig.icon}
                        <span className="ml-1">{statusConfig.label}</span>
                      </Badge>
                    </div>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="text-sm text-muted-foreground">@{influencer.handle}</span>
                      <NicheBadge niche={influencer.niche} className="text-xs" />
                    </div>
                  </div>

                  {/* Arrow */}
                  <ChevronRight className="h-5 w-5 text-muted-foreground flex-shrink-0" />
                </div>

                {/* Status message for pending/rejected */}
                {influencer.subscription_status === "pending_approval" && (
                  <div className="mt-3 p-2 rounded-lg bg-amber-500/10 border border-amber-500/20">
                    <p className="text-xs text-amber-600 flex items-center gap-1">
                      <Sparkles className="h-3 w-3" />
                      Em análise pela equipe do InfluencerOS. Você será notificado quando for aprovado.
                    </p>
                  </div>
                )}

                {influencer.subscription_status === "rejected" && (
                  <div className="mt-3 p-2 rounded-lg bg-red-500/10 border border-red-500/20">
                    <p className="text-xs text-red-600 flex items-center gap-1">
                      <XCircle className="h-3 w-3" />
                      Este influenciador foi rejeitado. Entre em contato para mais informações.
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          </motion.div>
        );
      })}
    </div>
  );
}
