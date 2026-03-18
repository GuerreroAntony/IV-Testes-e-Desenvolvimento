import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { 
  Palette, 
  AlertCircle, 
  Sparkles
} from "lucide-react";
import { NavigateFunction } from "react-router-dom";
import { Card, CardContent } from "@/components/ui/card";
import { ContentCardGrid, normalizeCampaignAsset, normalizeCampaignContentItem, NormalizedContentItem } from "./ContentCardGrid";
import { ContentFilters, ContentFormat, DatePreset, getDateRangeFromPreset, matchesFormatFilter, matchesDateFilter } from "./ContentFilters";
import { ClientContentDetailModal } from "./ClientContentDetailModal";

interface CampaignContentTabProps {
  brandClientId: string | undefined;
  influencerId?: string | null;
  isBlocked: boolean;
  creditBalance: {
    static_post: number;
    video: number;
    internal_asset: number;
  };
  navigate: NavigateFunction;
  influencer?: {
    name: string;
    handle: string;
    profile_photo_url?: string;
  } | null;
  brandClient?: {
    name: string;
  } | null;
}

export function CampaignContentTab({ 
  brandClientId, 
  influencerId,
  isBlocked, 
  creditBalance,
  navigate,
  influencer,
  brandClient,
}: CampaignContentTabProps) {
  const [selectedContent, setSelectedContent] = useState<NormalizedContentItem | null>(null);
  const [selectedFormat, setSelectedFormat] = useState<ContentFormat>('all');
  const [datePreset, setDatePreset] = useState<DatePreset>('all');
  const [customDateRange, setCustomDateRange] = useState<{ start: Date | null; end: Date | null }>({ start: null, end: null });

  // Fetch ALL campaign content for this influencer
  // This includes: campaign_assets AND content_items with campaign_id
  // For collabs, we need to check the junction table campaign_asset_influencers
  const { data: campaignContent, isLoading } = useQuery({
    queryKey: ["brand-client-campaign-content", brandClientId, influencerId],
    queryFn: async () => {
      if (!brandClientId || !influencerId) return [];
      
      const results: NormalizedContentItem[] = [];
      const processedAssetIds = new Set<string>();
      
      // 1. First, get all asset IDs where this influencer participated as COLLAB partner
      // We need this list BEFORE the main query to prevent duplicates
      const { data: collabParticipations } = await supabase
        .from("campaign_asset_influencers")
        .select("campaign_asset_id")
        .eq("influencer_id", influencerId);
      
      const collabAssetIds = new Set(
        (collabParticipations || []).map(p => p.campaign_asset_id)
      );
      
      // 2. Get campaign_assets where this influencer is the PRIMARY influencer
      const { data: primaryAssets } = await supabase
        .from("campaign_assets")
        .select(`
          *,
          campaign:campaigns(id, name, status, campaign_type)
        `)
        .eq("influencer_id", influencerId)
        .eq("brand_client_id", brandClientId)
        .order("created_at", { ascending: false });
      
      if (primaryAssets) {
        for (const asset of primaryAssets) {
          const campaignName = asset.campaign?.name;
          results.push(normalizeCampaignAsset(asset, campaignName));
          processedAssetIds.add(asset.id);
        }
      }
      
      // 3. For collab assets NOT already fetched (where this influencer isn't the primary)
      // Fetch the full asset data only for those not in processedAssetIds
      const collabOnlyAssetIds = [...collabAssetIds].filter(id => !processedAssetIds.has(id));
      
      if (collabOnlyAssetIds.length > 0) {
        const { data: collabAssets } = await supabase
          .from("campaign_assets")
          .select(`
            *,
            campaign:campaigns(id, name, status, campaign_type)
          `)
          .in("id", collabOnlyAssetIds);
        
        if (collabAssets) {
          for (const asset of collabAssets) {
            if (!processedAssetIds.has(asset.id)) {
              const campaignName = asset.campaign?.name;
              results.push(normalizeCampaignAsset(asset, campaignName));
              processedAssetIds.add(asset.id);
            }
          }
        }
      }
      
      // 3. Get content_items that have a campaign_id (from external/B2C campaigns)
      const { data: campaignItems } = await supabase
        .from("content_items")
        .select(`
          *,
          campaign:campaigns(id, name, status, campaign_type, owner_brand_client_id)
        `)
        .eq("influencer_id", influencerId)
        .not("campaign_id", "is", null)
        .in("status", ["Draft", "Approved", "Published", "Scheduled"])
        .order("created_at", { ascending: false });
      
      // Filter to only campaigns owned by this brand client
      const filteredCampaignItems = (campaignItems || []).filter(item => {
        const campaign = item.campaign as any;
        return campaign?.owner_brand_client_id === brandClientId;
      });
      if (filteredCampaignItems) {
        for (const item of filteredCampaignItems) {
           // Avoid duplicates (common case: an internal campaign has BOTH a campaign_asset row
           // and a content_item row pointing to the same media URL)
           const itemMediaUrl: string | null = item.visual_asset_url || null;
           const itemCampaignId: string | null = item.campaign_id || null;

           const alreadyAdded = results.some((r) => {
             const raw = r._raw;
             const rMediaUrl: string | null = raw?.image_url || raw?.visual_asset_url || null;
             const rCampaignId: string | null = raw?.campaign_id || null;
             if (itemCampaignId && rCampaignId && itemCampaignId !== rCampaignId) return false;
             if (itemMediaUrl && rMediaUrl && itemMediaUrl === rMediaUrl) return true;
             return r.id === item.id;
           });

           if (!alreadyAdded) {
            const campaignName = item.campaign?.name;
            results.push(normalizeCampaignContentItem(item, campaignName));
          }
        }
      }
      
      // Sort all by created_at desc
      return results.sort((a, b) => 
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );
    },
    enabled: !!brandClientId && !!influencerId,
    // Poll every 10s when there are generating videos
    refetchInterval: (query) => {
      const items = query.state.data as NormalizedContentItem[] | undefined;
      const hasGenerating = items?.some(i => i.is_generating_video);
      return hasGenerating ? 10_000 : false;
    },
  });

  // Apply filters
  const filteredContent = useMemo(() => {
    if (!campaignContent) return [];
    
    const dateRange = getDateRangeFromPreset(datePreset, customDateRange);
    
    return campaignContent.filter(item => {
      if (!matchesFormatFilter(item._raw, selectedFormat)) return false;
      if (!matchesDateFilter(item.created_at, dateRange)) return false;
      return true;
    });
  }, [campaignContent, selectedFormat, datePreset, customDateRange]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-lg font-medium">Conteúdos de Campanhas</h3>
          <p className="text-sm text-muted-foreground">
            Artes e conteúdos gerados a partir de campanhas
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 px-3 py-1.5 bg-muted rounded-full text-sm">
            <Sparkles className="h-4 w-4 text-primary" />
            <span className="font-medium">{creditBalance.internal_asset}</span>
            <span className="text-muted-foreground">campanhas restantes</span>
          </div>
          <Button 
            onClick={() => navigate("/client/agency?mode=advanced")}
            disabled={isBlocked || creditBalance.internal_asset <= 0}
          >
            <Palette className="h-4 w-4 mr-2" />
            Nova Campanha
          </Button>
        </div>
      </div>

      {creditBalance.internal_asset <= 0 && (
        <Card className="border-muted bg-muted/30">
          <CardContent className="flex items-center gap-4 py-4">
            <AlertCircle className="h-5 w-5 text-muted-foreground" />
            <p className="text-sm">
              Todas as campanhas deste ciclo já foram utilizadas. 
              Entre em contato para adquirir mais.
            </p>
          </CardContent>
        </Card>
      )}

      {/* Filters */}
      <ContentFilters
        selectedFormat={selectedFormat}
        onFormatChange={setSelectedFormat}
        datePreset={datePreset}
        onDatePresetChange={setDatePreset}
        customDateRange={customDateRange}
        onCustomDateChange={setCustomDateRange}
      />

      {/* Content Grid */}
      <ContentCardGrid
        items={filteredContent}
        onCardClick={(item) => setSelectedContent(item)}
        isLoading={isLoading}
        emptyIcon={<Palette className="h-12 w-12 text-muted-foreground mb-4" />}
        emptyTitle="Nenhum conteúdo de campanha"
        emptyDescription="Crie uma campanha para gerar artes personalizadas"
      />

      {/* Detail Modal */}
      <ClientContentDetailModal
        content={selectedContent?._raw || null}
        onClose={() => setSelectedContent(null)}
        influencer={influencer}
        brandClient={brandClient}
      />
    </div>
  );
}
