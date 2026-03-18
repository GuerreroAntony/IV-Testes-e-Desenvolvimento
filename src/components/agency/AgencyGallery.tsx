import { useState, useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useBrandClientAuth } from "@/contexts/BrandClientAuthContext";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { AnimatedEmptyState } from "./AnimatedEmptyState";
import { ClientContentDetailModal } from "@/components/client/ClientContentDetailModal";
import { motion, AnimatePresence } from "framer-motion";
import {
  Search,
  Download,
  Copy,
  Check,
  Image as ImageIcon,
  Palette,
  Filter,
  Loader2,
  CheckCircle,
} from "lucide-react";
import { toast } from "sonner";

const cardVariants = {
  hidden: { opacity: 0, y: 20, scale: 0.95 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { delay: i * 0.06, type: "spring", stiffness: 300, damping: 24 },
  }),
};

/** Maps a campaign_asset or creative_asset to the shape expected by ClientContentDetailModal */
function toDetailPayload(asset: any): any {
  // campaign_asset (from campaign_assets table)
  if (asset.campaign_id || asset.campaign) {
    return {
      id: asset.id,
      image_url: asset.image_url,
      visual_asset_url: null,
      video_asset_url: null,
      caption_text: asset.caption_text,
      format: asset.format,
      status: asset.status === "approved" ? "Approved" : asset.status === "preview" ? "Draft" : asset.status,
      created_at: asset.created_at,
      approved_at: asset.approved_at,
      campaign_id: asset.campaign_id || (asset.campaign as any)?.id,
      campaign: asset.campaign,
      campaignName: (asset.campaign as any)?.name,
      content_source: "internal_campaign",
      type: null,
    };
  }
  // creative_asset (from creative_assets table — quick creatives)
  return {
    id: asset.id,
    image_url: asset.file_url,
    visual_asset_url: asset.file_url,
    video_asset_url: null,
    caption_text: asset.semantic_summary || null,
    format: asset.format || "feed_1_1",
    status: asset.status === "approved" ? "Approved" : asset.status === "preview" ? "Draft" : asset.status,
    created_at: asset.created_at,
    approved_at: asset.approved_at,
    campaign_id: null,
    campaignName: asset.title || "Criativo rápido",
    content_source: "agency_quick",
    type: null,
  };
}

export function AgencyGallery() {
  const { brandClient } = useBrandClientAuth();
  const [searchTerm, setSearchTerm] = useState("");
  const [formatFilter, setFormatFilter] = useState("all");
  const [selectedAsset, setSelectedAsset] = useState<any>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [approvingId, setApprovingId] = useState<string | null>(null);
  const queryClient = useQueryClient();

  const { data: assets, isLoading } = useQuery({
    queryKey: ["agency-gallery-campaigns", brandClient?.id],
    queryFn: async () => {
      if (!brandClient?.id) return [];
      const { data, error } = await supabase
        .from("campaign_assets")
        .select("*, campaign:campaigns(id, name), influencer:influencers(id, name, handle, profile_photo_url)")
        .eq("brand_client_id", brandClient.id)
        .in("status", ["approved", "preview"])
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data || [];
    },
    enabled: !!brandClient?.id,
  });

  const { data: quickAssets } = useQuery({
    queryKey: ["agency-gallery-quick", brandClient?.id],
    queryFn: async () => {
      if (!brandClient?.id) return [];
      const { data, error } = await supabase
        .from("creative_assets")
        .select("*")
        .eq("brand_client_id", brandClient.id)
        .eq("source", "agency_module")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data || [];
    },
    enabled: !!brandClient?.id,
  });

  const handleApproveQuickAsset = async (assetId: string) => {
    setApprovingId(assetId);
    try {
      const { data, error } = await supabase.functions.invoke("approve-agency-creative", {
        body: { asset_id: assetId },
      });
      if (error) throw error;
      if (data?.error === "INSUFFICIENT_CREDITS") {
        toast.error("Sem créditos disponíveis para aprovar.");
        return;
      }
      if (data?.error) throw new Error(data.error);
      toast.success("Criativo aprovado! 1 crédito consumido.");
      queryClient.invalidateQueries({ queryKey: ["agency-gallery-quick"] });
    } catch (e: any) {
      toast.error(`Erro ao aprovar: ${e.message || "Tente novamente"}`);
    } finally {
      setApprovingId(null);
    }
  };

  const filteredAssets = useMemo(() => {
    let items = assets || [];
    if (formatFilter !== "all") {
      items = items.filter((a) => a.format === formatFilter);
    }
    if (searchTerm) {
      const s = searchTerm.toLowerCase();
      items = items.filter(
        (a) =>
          a.caption_text?.toLowerCase().includes(s) ||
          (a.campaign as any)?.name?.toLowerCase().includes(s)
      );
    }
    return items;
  }, [assets, formatFilter, searchTerm]);

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    toast.success("Texto copiado!");
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleDownload = async (url: string, name: string) => {
    const { downloadFile } = await import("@/lib/downloadUtils");
    await downloadFile(url, name);
  };

  // Get influencer info from the selected asset (for the detail modal)
  const selectedInfluencer = selectedAsset?.influencer
    ? {
        name: (selectedAsset.influencer as any).name,
        handle: (selectedAsset.influencer as any).handle,
        profile_photo_url: (selectedAsset.influencer as any).profile_photo_url,
      }
    : null;

  if (isLoading) {
    return (
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <div key={i} className="space-y-2">
            <Skeleton className="aspect-square rounded-xl" />
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-3 w-1/2" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="space-y-6"
    >
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <h3 className="text-lg font-semibold">Galeria de Campanhas</h3>
        <p className="text-sm text-muted-foreground">
          Todos os materiais gerados pela Agência
        </p>
      </motion.div>

      {/* Filters */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="flex flex-col sm:flex-row gap-3"
      >
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Buscar por texto ou campanha..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select value={formatFilter} onValueChange={setFormatFilter}>
          <SelectTrigger className="w-full sm:w-[160px]">
            <Filter className="h-4 w-4 mr-2" />
            <SelectValue placeholder="Formato" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos</SelectItem>
            <SelectItem value="feed_1_1">Feed 1:1</SelectItem>
            <SelectItem value="feed_4_5">Feed 4:5</SelectItem>
            <SelectItem value="story">Story</SelectItem>
          </SelectContent>
        </Select>
      </motion.div>

      {/* Assets */}
      {filteredAssets.length === 0 && (!quickAssets || quickAssets.length === 0) ? (
        <AnimatedEmptyState
          icon={Palette}
          title="Galeria vazia"
          description="Os materiais gerados aparecerão aqui após a criação de campanhas ou criativos rápidos."
        />
      ) : (
        <>
          {filteredAssets.length > 0 && (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              <AnimatePresence>
                {filteredAssets.map((asset, i) => (
                  <motion.div
                    key={asset.id}
                    custom={i}
                    variants={cardVariants}
                    initial="hidden"
                    animate="visible"
                    layout
                  >
                    <Card
                      className="overflow-hidden group cursor-pointer hover:shadow-xl hover:shadow-primary/5 transition-all duration-300"
                      onClick={() => setSelectedAsset(asset)}
                    >
                      <div
                        className={`bg-muted relative ${
                          asset.format === "story"
                            ? "aspect-[9/16]"
                            : asset.format === "feed_1_1"
                            ? "aspect-square"
                            : "aspect-[4/5]"
                        }`}
                      >
                        {asset.image_url ? (
                          <img
                            src={asset.image_url}
                            alt=""
                            className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                            loading="lazy"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center">
                            <ImageIcon className="h-12 w-12 text-muted-foreground" />
                          </div>
                        )}
                        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-end justify-center pb-4 gap-2">
                          {asset.status === "approved" && (
                            <>
                              <Button
                                size="icon"
                                variant="secondary"
                                className="h-9 w-9 rounded-full"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (asset.image_url) handleDownload(asset.image_url, `campanha-${asset.id}.jpg`);
                                }}
                              >
                                <Download className="h-4 w-4" />
                              </Button>
                              {asset.caption_text && (
                                <Button
                                  size="icon"
                                  variant="secondary"
                                  className="h-9 w-9 rounded-full"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleCopy(asset.caption_text, asset.id);
                                  }}
                                >
                                  {copiedId === asset.id ? (
                                    <Check className="h-4 w-4" />
                                  ) : (
                                    <Copy className="h-4 w-4" />
                                  )}
                                </Button>
                              )}
                            </>
                          )}
                        </div>
                      </div>
                      <CardContent className="p-3">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <Badge variant="outline" className="text-xs">
                            {asset.format}
                          </Badge>
                          {asset.status === "approved" && (
                            <Badge variant="default" className="text-xs">
                              Aprovado
                            </Badge>
                          )}
                        </div>
                        {(asset.campaign as any)?.name && (
                          <p className="text-xs text-muted-foreground mt-1 truncate">
                            {(asset.campaign as any).name}
                          </p>
                        )}
                        {(asset.influencer as any)?.name && (
                          <p className="text-xs text-muted-foreground truncate">
                            {(asset.influencer as any).name}
                          </p>
                        )}
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {new Date(asset.created_at).toLocaleDateString("pt-BR")}
                        </p>
                      </CardContent>
                    </Card>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          )}

          {/* Quick Assets */}
          {quickAssets && quickAssets.length > 0 && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.3 }}
              className="space-y-4 pt-4 border-t"
            >
              <h4 className="text-base font-semibold">Criativos Rápidos</h4>
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                {quickAssets.map((asset, i) => {
                  const isPending = asset.status === "preview";
                  return (
                    <motion.div
                      key={asset.id}
                      custom={i}
                      variants={cardVariants}
                      initial="hidden"
                      animate="visible"
                    >
                      <Card
                        className="overflow-hidden group cursor-pointer hover:shadow-xl hover:shadow-primary/5 transition-all duration-300"
                        onClick={() => setSelectedAsset(asset)}
                      >
                        <div className="aspect-square bg-muted relative">
                          {asset.file_url ? (
                            <img
                              src={asset.file_url}
                              alt=""
                              className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                              loading="lazy"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center">
                              <ImageIcon className="h-12 w-12 text-muted-foreground" />
                            </div>
                          )}
                          {isPending && (
                            <div className="absolute top-2 right-2">
                              <Badge variant="secondary" className="text-[10px] bg-amber-100 text-amber-800 border-amber-200">
                                Pendente
                              </Badge>
                            </div>
                          )}
                        </div>
                        <CardContent className="p-3 space-y-2">
                          <p className="text-xs font-medium truncate">
                            {asset.title || "Criativo rápido"}
                          </p>
                          <div className="flex items-center justify-between">
                            <p className="text-xs text-muted-foreground">
                              {new Date(asset.created_at).toLocaleDateString("pt-BR")}
                            </p>
                            {isPending && (
                              <Button
                                size="sm"
                                variant="default"
                                className="h-7 text-xs px-2"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleApproveQuickAsset(asset.id);
                                }}
                                disabled={approvingId === asset.id}
                              >
                                {approvingId === asset.id ? (
                                  <Loader2 className="h-3 w-3 animate-spin" />
                                ) : (
                                  <CheckCircle className="h-3 w-3 mr-1" />
                                )}
                                Aprovar
                              </Button>
                            )}
                            {asset.status === "approved" && (
                              <Badge variant="default" className="text-[10px]">
                                Aprovado
                              </Badge>
                            )}
                          </div>
                        </CardContent>
                      </Card>
                    </motion.div>
                  );
                })}
              </div>
            </motion.div>
          )}
        </>
      )}

      {/* Unified Detail Modal */}
      <ClientContentDetailModal
        content={selectedAsset ? toDetailPayload(selectedAsset) : null}
        onClose={() => setSelectedAsset(null)}
        influencer={selectedInfluencer}
        brandClient={brandClient ? { name: brandClient.name } : null}
      />
    </motion.div>
  );
}
