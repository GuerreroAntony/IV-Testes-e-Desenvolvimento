import { useState } from "react";
import { useBrandClientAuth } from "@/contexts/BrandClientAuthContext";
import { useBrandGuides } from "@/hooks/useBrandGuides";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { BrandGuideSection } from "./BrandGuideSection";
import { CreditGauge } from "./CreditGauge";
import { ClientContentDetailModal } from "@/components/client/ClientContentDetailModal";
import { motion } from "framer-motion";
import {
  Sparkles,
  Users,
  Zap,
  ArrowRight,
  FileText,
  Clock,
  ImageIcon,
} from "lucide-react";

interface AgencyHomeProps {
  onAdvanced: () => void;
  onQuick: () => void;
  onNavigateDashboard: () => void;
  brandGuideDefaultOpen?: boolean;
}

const container = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.08 },
  },
};

const item = {
  hidden: { opacity: 0, y: 16 },
  show: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 300, damping: 24 } },
};

export function AgencyHome({ onAdvanced, onQuick, onNavigateDashboard, brandGuideDefaultOpen }: AgencyHomeProps) {
  const { brandClient, creditBalance } = useBrandClientAuth();
  const { data: guides } = useBrandGuides(brandClient?.id);
  const activeGuide = guides?.find((g) => g.status === "active");
  const [selectedAsset, setSelectedAsset] = useState<any>(null);

  // Recent assets for activity feed
  const { data: recentAssets } = useQuery({
    queryKey: ["agency-recent", brandClient?.id],
    queryFn: async () => {
      if (!brandClient?.id) return [];
      const { data } = await supabase
        .from("campaign_assets")
        .select("id, format, status, created_at, image_url, caption_text, approved_at, campaign_id, campaign:campaigns(id, name), influencer:influencers(id, name, handle, profile_photo_url)")
        .eq("brand_client_id", brandClient.id)
        .in("status", ["approved", "preview"])
        .order("created_at", { ascending: false })
        .limit(4);
      return data || [];
    },
    enabled: !!brandClient?.id,
  });

  const currentCredits = creditBalance.internal_asset;
  const firstName = brandClient?.contact_name?.split(" ")[0] || brandClient?.name || "Cliente";

  // Map recent asset to modal-compatible payload
  const toDetailPayload = (asset: any) => ({
    id: asset.id,
    image_url: asset.image_url,
    visual_asset_url: null,
    video_asset_url: null,
    caption_text: asset.caption_text || null,
    format: asset.format,
    status: asset.status === "approved" ? "Approved" : asset.status === "preview" ? "Draft" : asset.status,
    created_at: asset.created_at,
    approved_at: asset.approved_at,
    campaign_id: asset.campaign_id || (asset.campaign as any)?.id,
    campaign: asset.campaign,
    campaignName: (asset.campaign as any)?.name,
    content_source: "internal_campaign",
    type: null,
  });

  const selectedInfluencer = selectedAsset?.influencer
    ? {
        name: (selectedAsset.influencer as any).name,
        handle: (selectedAsset.influencer as any).handle,
        profile_photo_url: (selectedAsset.influencer as any).profile_photo_url,
      }
    : null;

  return (
    <motion.div
      variants={container}
      initial="hidden"
      animate="show"
      className="space-y-8"
    >
      {/* Greeting + Credit Gauge */}
      <motion.div variants={item} className="flex flex-col sm:flex-row items-center justify-between gap-6">
        <div className="text-center sm:text-left space-y-1">
          <h2 className="text-2xl sm:text-3xl font-bold">
            Olá, {firstName} 👋
          </h2>
          <p className="text-muted-foreground">
            O que vamos criar hoje?
          </p>
          {activeGuide ? (
            <Badge variant="default" className="gap-1.5 text-xs mt-2">
              <FileText className="h-3 w-3" />
              Brand Guide v{activeGuide.version} ativo
            </Badge>
          ) : (
            <Badge variant="outline" className="gap-1.5 text-xs mt-2 text-muted-foreground">
              <FileText className="h-3 w-3" />
              Brand Guide não configurado
            </Badge>
          )}
        </div>
        <CreditGauge credits={currentCredits} label="conteúdos disponíveis" />
      </motion.div>

      {/* Creation Cards */}
      <motion.div variants={item}>
        <div className="grid gap-4 sm:grid-cols-2">
          {/* Advanced Card */}
          <motion.button
            onClick={onAdvanced}
            whileHover={{ scale: 1.02, y: -2 }}
            whileTap={{ scale: 0.98 }}
            className="group relative overflow-hidden rounded-xl border-2 border-primary/20 bg-gradient-to-br from-primary/10 via-primary/5 to-transparent p-6 text-left transition-colors hover:border-primary/40"
          >
            <div className="absolute top-0 right-0 w-32 h-32 bg-primary/5 rounded-full -translate-y-1/2 translate-x-1/2 group-hover:bg-primary/10 transition-colors" />
            <div className="relative space-y-4">
              <div className="flex items-center gap-3">
                <div className="h-12 w-12 rounded-xl bg-primary/20 flex items-center justify-center group-hover:bg-primary/30 transition-colors">
                  <Users className="h-6 w-6 text-primary" />
                </div>
                <div>
                  <p className="font-bold text-lg">Campanha Avançada</p>
                  <p className="text-xs text-muted-foreground">Com influenciador</p>
                </div>
              </div>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Wizard completo com seleção de influenciadores, collab, múltiplas peças e aprovação.
              </p>
              <div className="flex items-center text-primary text-sm font-semibold gap-1 group-hover:gap-2 transition-all">
                Iniciar <ArrowRight className="h-4 w-4" />
              </div>
            </div>
          </motion.button>

          {/* Quick Card */}
          <motion.button
            onClick={onQuick}
            whileHover={{ scale: 1.02, y: -2 }}
            whileTap={{ scale: 0.98 }}
            className="group relative overflow-hidden rounded-xl border-2 border-muted bg-gradient-to-br from-accent/80 via-card to-transparent p-6 text-left transition-colors hover:border-primary/30"
          >
            <div className="absolute top-0 right-0 w-32 h-32 bg-accent/30 rounded-full -translate-y-1/2 translate-x-1/2 group-hover:bg-primary/10 transition-colors" />
            <div className="relative space-y-4">
              <div className="flex items-center gap-3">
                <div className="h-12 w-12 rounded-xl bg-accent flex items-center justify-center group-hover:bg-primary/20 transition-colors">
                  <Zap className="h-6 w-6 text-primary" />
                </div>
                 <div>
                  <p className="font-bold text-lg">Criativo Rápido</p>
                  <p className="text-xs text-muted-foreground">Peça única com assistente</p>
                </div>
              </div>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Wizard guiado para criar 1 peça: digital ou impressa. Panfletos, cards, ads, social — com assistente criativo e influenciador opcional.
              </p>
              <div className="flex items-center text-primary text-sm font-semibold gap-1 group-hover:gap-2 transition-all">
                Iniciar <ArrowRight className="h-4 w-4" />
              </div>
            </div>
          </motion.button>
        </div>
      </motion.div>

      {/* Recent Activity */}
      {recentAssets && recentAssets.length > 0 && (
        <motion.div variants={item}>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Clock className="h-4 w-4 text-muted-foreground" />
                Atividade Recente
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {recentAssets.map((asset, i) => (
                  <motion.div
                    key={asset.id}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.4 + i * 0.08 }}
                    className="flex items-center justify-between p-2.5 rounded-lg hover:bg-muted/50 transition-colors cursor-pointer"
                    onClick={() => setSelectedAsset(asset)}
                  >
                    <div className="flex items-center gap-3">
                      {(asset as any).image_url ? (
                        <img
                          src={(asset as any).image_url}
                          alt={(asset.campaign as any)?.name || "Criativo"}
                          className="h-10 w-10 rounded-lg object-cover flex-shrink-0"
                        />
                      ) : (
                        <div className="h-10 w-10 rounded-lg bg-muted flex items-center justify-center flex-shrink-0">
                          <ImageIcon className="h-4 w-4 text-muted-foreground" />
                        </div>
                      )}
                      <div>
                        <p className="text-sm font-medium">
                          {(asset.campaign as any)?.name || "Criativo rápido"}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {new Date(asset.created_at!).toLocaleDateString("pt-BR")}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className="text-xs">
                        {asset.format}
                      </Badge>
                      <Badge
                        variant={asset.status === "approved" ? "default" : "secondary"}
                        className="text-xs"
                      >
                        {asset.status === "approved" ? "Aprovado" : "Preview"}
                      </Badge>
                    </div>
                  </motion.div>
                ))}
              </div>
            </CardContent>
          </Card>
        </motion.div>
      )}

      {/* Brand Guide Collapsible */}
      <motion.div variants={item}>
        <BrandGuideSection defaultOpen={brandGuideDefaultOpen} />
      </motion.div>

      {/* Detail Modal for recent activity clicks */}
      <ClientContentDetailModal
        content={selectedAsset ? toDetailPayload(selectedAsset) : null}
        onClose={() => setSelectedAsset(null)}
        influencer={selectedInfluencer}
        brandClient={brandClient ? { name: brandClient.name } : null}
      />
    </motion.div>
  );
}
