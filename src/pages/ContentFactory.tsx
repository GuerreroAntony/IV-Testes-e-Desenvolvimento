import { useState, useMemo, useCallback } from "react";
import { useIsReadOnly } from "@/components/auth/ProtectedRoute";
import { Factory, Loader2, Sparkles, Users, Filter, X, RefreshCw, Trash2, Film, Upload, ExternalLink } from "lucide-react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useInfluencers } from "@/hooks/useInfluencers";
import { useContentItemsWithPolling } from "@/hooks/useContentItems";
import { useSettings } from "@/hooks/useSettings";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ContentCardVisual } from "@/components/content/ContentCardVisual";
import { ContentDetailDrawer } from "@/components/content/ContentDetailDrawer";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { displayHandle } from "@/lib/handleUtils";
import { getTodayKey } from "@/lib/dateUtils";
import { Badge } from "@/components/ui/badge";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { useLanguage } from "@/contexts/LanguageContext";
import { VideoImportModal } from "@/components/video/VideoImportModal";
import { useCampaigns } from "@/hooks/useCampaigns";
import { useORAContent } from "@/hooks/useORAContent";
import { ORAContentCard } from "@/components/content/ORAContentCard";
import { BacklogPanel } from "@/components/content/BacklogPanel";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "@/components/ui/carousel";

const ContentFactory = () => {
  const readOnly = useIsReadOnly();
  const { data: influencers } = useInfluencers();
  const { data: settings } = useSettings();
  const { data: campaigns } = useCampaigns();
  const { data: oraContent, refetch: refetchORA } = useORAContent(5);
  const { t } = useLanguage();

  // DEFAULT: No filters applied — declared BEFORE useContentItemsWithPolling so it can be passed as param
  const [selectedInfluencer, setSelectedInfluencer] = useState<string>("all");
  const [generateInfluencer, setGenerateInfluencer] = useState<string>(""); // Separate state for generation dropdown
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [showTodayOnly, setShowTodayOnly] = useState(false); // OFF by default
  const [showPostedOnly, setShowPostedOnly] = useState(false);
  const [generating, setGenerating] = useState<{ type: string; influencerId: string } | null>(null);
  const [generatingAll, setGeneratingAll] = useState(false);
  const [generatingVideoShort, setGeneratingVideoShort] = useState<string | null>(null);
  const [previewItem, setPreviewItem] = useState<any>(null);
  const [displayLimit, setDisplayLimit] = useState(24); // Start with fewer items for performance
  const [videoImportOpen, setVideoImportOpen] = useState(false);
  const [showORASection, setShowORASection] = useState(true);
  const [regeneratingORA, setRegeneratingORA] = useState(false);

  // Pass influencer filter directly to hook so the DB query fetches all items for that influencer
  const { data: allContent, refetch, newContentLoaded, dismissNewContentBadge } = useContentItemsWithPolling(
    selectedInfluencer !== "all" ? selectedInfluencer : undefined
  );
  // Use unified timezone-aware today key
  const today = getTodayKey();

  // Check if any filters are applied
  const hasAnyFilters = selectedInfluencer !== "all" || 
                        typeFilter !== "all" || 
                        statusFilter !== "all" || 
                        showPostedOnly || 
                        showTodayOnly;

  // Clear all filters
  const clearFilters = useCallback(() => {
    setSelectedInfluencer("all");
    setTypeFilter("all");
    setStatusFilter("all");
    setShowTodayOnly(false);
    setShowPostedOnly(false);
    setDisplayLimit(24);
  }, []);
  // Filter content based on all filters
  const filteredContent = useMemo(() => {
    const baseContent = allContent || [];
    
    let result = baseContent.filter((c) => {
      // Posted filter
      if (showPostedOnly && !["ReadyToSend", "Scheduled", "Published"].includes(c.status)) {
        return false;
      }
      
      // Today only filter
      if (showTodayOnly) {
        const itemDate = c.day_key || c.created_at?.split("T")[0];
        if (itemDate !== today) return false;
      }
      
      // Influencer filter
      if (selectedInfluencer !== "all" && c.influencer_id !== selectedInfluencer) {
        return false;
      }
      
      // Type filter - special handling for "imported" source_type
      if (typeFilter === "imported") {
        if (c.source_type !== "imported") return false;
      } else if (typeFilter !== "all" && c.type !== typeFilter) {
        return false;
      }
      
      // Status filter
      if (statusFilter !== "all" && c.status !== statusFilter) {
        return false;
      }
      
      return true;
    });

    // For imported filter, show all results without limit
    if (typeFilter === "imported") {
      return result;
    }

    return result.slice(0, displayLimit);
  }, [allContent, today, showTodayOnly, showPostedOnly, selectedInfluencer, typeFilter, statusFilter, displayLimit]);

  // Total count for "load more" - must include ALL active filters including influencer
  const totalFiltered = useMemo(() => {
    const baseContent = allContent || [];
    return baseContent.filter((c) => {
      if (showPostedOnly && !["ReadyToSend", "Scheduled", "Published"].includes(c.status)) return false;
      if (showTodayOnly) {
        const itemDate = c.day_key || c.created_at?.split("T")[0];
        if (itemDate !== today) return false;
      }
      if (selectedInfluencer !== "all" && c.influencer_id !== selectedInfluencer) return false;
      if (typeFilter === "imported") {
        if (c.source_type !== "imported") return false;
      } else if (typeFilter !== "all" && c.type !== typeFilter) return false;
      if (statusFilter !== "all" && c.status !== statusFilter) return false;
      return true;
    }).length;
  }, [allContent, today, showTodayOnly, showPostedOnly, selectedInfluencer, typeFilter, statusFilter]);

  const hasMore = totalFiltered > displayLimit;

  // Today's content for generation checks
  const todayContent = useMemo(() => {
    return allContent?.filter((c) => {
      const itemDate = c.day_key || c.created_at?.split("T")[0];
      return itemDate === today;
    }) || [];
  }, [allContent, today]);

  // Check if content factory is paused
  const isContentFactoryPaused = settings && (!settings.automation_enabled || !settings.content_factory_enabled);

  const handleGenerateContent = async (
    influencerId: string,
    contentType: "FeedPost" | "Story"
  ) => {
    // Manual generation is always allowed - test mode only blocks automatic generation

    const influencer = influencers?.find((i) => i.id === influencerId);
    if (!influencer) return;

    setGenerating({ type: contentType, influencerId });

    try {
      const { data, error } = await supabase.functions.invoke("generate-content", {
        body: {
          influencerId,
          name: influencer.name,
          niche: influencer.niche,
          tone: influencer.tone,
          contentType,
          skipAutomationCheck: true, // Manual action, skip backend check
        },
      });

      if (error) throw error;

      if (data?.error) {
        if (data.code === "MISSING_PERSONA") {
          toast.error(`${influencer.name}: Persona não encontrada. Gere a persona primeiro.`);
        } else if (data.code === "AUTOMATION_PAUSED") {
          toast.error("Content Factory is paused");
        } else {
          throw new Error(data.error);
        }
        return;
      }

      // Immediate refetch after creation
      await refetch();
      toast.success(`${contentType} gerado para ${influencer.name}`);
    } catch (error) {
      console.error("Error generating content:", error);
      toast.error(
        error instanceof Error ? error.message : "Falha ao gerar conteúdo"
      );
    } finally {
      setGenerating(null);
    }
  };

  const handleGenerateTodayForInfluencer = async (influencerId: string) => {
    const influencer = influencers?.find((i) => i.id === influencerId);
    if (!influencer) return;

    // Generate both FeedPost and Story (no skip logic - admin can generate multiple times)
    await handleGenerateContent(influencerId, "FeedPost");
    await handleGenerateContent(influencerId, "Story");

    // If this is Angélica, also trigger ORA content generation
    // Wait for the visual to be generated first
    if (influencer.handle === "angelica.ora") {
      try {
        toast.info("Aguardando imagem do Instagram ficar pronta...");
        
        // Poll for the visual to be ready (max 90 seconds)
        const today = new Date().toISOString().split('T')[0];
        let visualReady = false;
        let attempts = 0;
        const maxAttempts = 30; // 30 * 3s = 90s
        
        while (!visualReady && attempts < maxAttempts) {
          const { data: contentItem } = await supabase
            .from('content_items')
            .select('visual_status, visual_asset_url')
            .eq('influencer_id', influencerId)
            .eq('day_key', today)
            .eq('type', 'FeedPost')
            .neq('status', 'Failed')
            .order('created_at', { ascending: false })
            .limit(1)
            .maybeSingle();
          
          if (contentItem?.visual_status === 'VisualGenerated' && contentItem?.visual_asset_url) {
            visualReady = true;
            break;
          }
          
          attempts++;
          await new Promise(resolve => setTimeout(resolve, 3000)); // Wait 3s
        }
        
        if (!visualReady) {
          console.warn("Visual não ficou pronto a tempo, gerando ORA do zero");
          toast.warning("Imagem Instagram não ficou pronta, gerando conteúdo ORA independente");
        } else {
          toast.info("Imagem pronta! Gerando conteúdo para ORA...");
        }
        
        const { data, error } = await supabase.functions.invoke("angelica-daily-job", {
          body: { triggered_by: "content_factory", force: true },
        });
        
        if (error) {
          console.error("ORA sync error:", error);
          toast.error("Falha ao enviar conteúdo para ORA");
        } else if (data?.error) {
          console.error("ORA sync error:", data.error);
          toast.error(`ORA: ${data.error}`);
        } else {
          toast.success("Conteúdo enviado para ORA com sucesso!");
          refetchORA();
        }
      } catch (err) {
        console.error("ORA sync exception:", err);
        toast.error("Erro ao sincronizar com ORA");
      }
    }
  };

  // Regenerate ORA content
  const handleRegenerateORA = async () => {
    setRegeneratingORA(true);
    try {
      toast.info("Regenerando conteúdo ORA...");
      const { data, error } = await supabase.functions.invoke("angelica-daily-job", {
        body: { triggered_by: "content_factory_regenerate", force: true },
      });
      
      if (error) {
        console.error("ORA regenerate error:", error);
        toast.error("Falha ao regenerar conteúdo ORA");
      } else if (data?.error) {
        console.error("ORA regenerate error:", data.error);
        toast.error(`ORA: ${data.error}`);
      } else {
        toast.success("Conteúdo ORA regenerado com sucesso!");
        refetchORA();
      }
    } catch (err) {
      console.error("ORA regenerate exception:", err);
      toast.error("Erro ao regenerar conteúdo ORA");
    } finally {
      setRegeneratingORA(false);
    }
  };

  // Generate VideoShort for a specific content item - creates a NEW VideoShort content
  const handleGenerateVideoForContent = async (contentItemId: string, influencerName: string) => {
    try {
      toast.info(`Criando VideoShort para ${influencerName}...`);
      
      const { data, error } = await supabase.functions.invoke("generate-reel-with-voice", {
        body: {
          contentItemId,
          generateVoice: true,
          isTest: false,
          forceGenerate: true, // Manual action, force generation
        },
      });

      if (error) throw error;

      if (data?.error) {
        if (data.error === "economy_mode_active") {
          toast.error("Economia ativa. Use forceGenerate ou desative economy_mode.");
        } else if (data.error === "no_content_image") {
          toast.error("Conteúdo sem imagem. Gere a imagem primeiro antes de criar o vídeo.");
        } else if (data.error === "no_voice_configured") {
          toast.error("Voz não configurada. Configure a voz do influenciador primeiro.");
        } else if (data.error === "content_not_approved" || data.error === "campaign_not_approved") {
          toast.error(data.message || "Conteúdo ou campanha não aprovados.");
        } else {
          throw new Error(data.message || data.error);
        }
        return;
      }

      await refetch();
      toast.success(`VideoShort criado para ${influencerName}`, {
        description: `Novo conteúdo criado | Modo: ${data.video_mode || 'narration'}`,
      });
    } catch (error) {
      console.error("Error generating VideoShort:", error);
      toast.error(
        error instanceof Error ? error.message : "Falha ao criar VideoShort"
      );
    }
  };

  const handleGenerateVideoShort = async (influencerId: string) => {
    // Manual generation is always allowed - test mode only blocks automatic generation

    const influencer = influencers?.find((i) => i.id === influencerId);
    if (!influencer) return;

    setGeneratingVideoShort(influencerId);

    try {
      // First, find the most recent FeedPost content from today for this influencer
      // CRITICAL: Use getTodayKey() for timezone-aware date matching (America/Sao_Paulo)
      const todayKey = getTodayKey();
      console.log(`[VideoShort] Looking for FeedPost with day_key: ${todayKey} for influencer: ${influencerId}`);
      
      const { data: todayContent, error: fetchError } = await supabase
        .from('content_items')
        .select('id, topic, caption_v1, day_key, type, visual_asset_url')
        .eq('influencer_id', influencerId)
        .eq('day_key', todayKey)
        .in('type', ['FeedPost', 'Story']) // Accept FeedPost or Story for video generation
        .neq('status', 'Failed')
        .not('visual_asset_url', 'is', null) // Must have image
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      
      console.log(`[VideoShort] Query result:`, todayContent ? `Found: ${todayContent.id}` : 'No content found');

      if (fetchError) throw fetchError;

      if (todayContent?.id) {
        // Use the new contextual pipeline with the content item
        toast.info(`Gerando vídeo baseado no conteúdo de hoje...`);
        
        const { data, error } = await supabase.functions.invoke("generate-reel-with-voice", {
          body: {
            contentItemId: todayContent.id,
            generateVoice: true,
            isTest: false,
            forceGenerate: true,
          },
        });

        if (error) throw error;

        if (data?.error) {
          if (data.error === "economy_mode_active") {
            toast.error("Economia ativa. Vídeo não gerado automaticamente.");
          } else if (data.code === "MISSING_VOICE") {
            toast.warning(`${influencer.name}: Voz não configurada. Configure na aba Voz do influenciador.`);
          } else {
            throw new Error(data.error);
          }
          return;
        }

        await refetch();
        toast.success(`Vídeo gerado para ${influencer.name}`, {
          description: `Baseado no conteúdo: "${todayContent.topic?.substring(0, 30) || 'hoje'}..." | Modo: ${data.video_mode || 'narration'}`,
        });
      } else {
        // No content today, fallback to legacy standalone generation
        toast.warning("Nenhum conteúdo de hoje encontrado. Gerando vídeo independente...");
        
        const { data, error } = await supabase.functions.invoke("generate-video-short", {
          body: {
            influencerId,
            objective: "inspirar e engajar",
            duration: "short",
            platformTargets: ["Instagram Reels", "TikTok", "YouTube Shorts"],
            skipAutomationCheck: true,
          },
        });

        if (error) throw error;

        if (data?.error) {
          if (data.code === "IDENTITY_PACK_INVALID") {
            toast.error(`${influencer.name}: Identity Pack não está pronto. Configure primeiro.`);
          } else if (data.code === "MISSING_PERSONA") {
            toast.error(`${influencer.name}: Persona não encontrada. Gere a persona primeiro.`);
          } else {
            throw new Error(data.error);
          }
          return;
        }

        await refetch();
        toast.success(`VideoShort independente gerado para ${influencer.name}`, {
          description: `${data.duration}s - ${data.scenes} cenas`,
        });
      }
    } catch (error) {
      console.error("Error generating VideoShort:", error);
      toast.error(
        error instanceof Error ? error.message : "Falha ao gerar VideoShort"
      );
    } finally {
      setGeneratingVideoShort(null);
    }
  };

  const handleGenerateAllActive = async () => {
    // Manual generation is always allowed - test mode only blocks automatic generation

    const activeInfluencers =
      influencers?.filter((i) => i.status === "Active" || i.status === "Paused") || [];

    if (activeInfluencers.length === 0) {
      toast.warning("Nenhum influenciador encontrado");
      return;
    }

    setGeneratingAll(true);

    let successCount = 0;
    let errorCount = 0;

    // Generate content for ALL active influencers (no skip logic - admin can generate multiple times)
    for (const influencer of activeInfluencers) {
      try {
        // Generate FeedPost
        setGenerating({ type: "FeedPost", influencerId: influencer.id });
        const { data: feedData, error: feedError } = await supabase.functions.invoke("generate-content", {
          body: {
            influencerId: influencer.id,
            name: influencer.name,
            niche: influencer.niche,
            tone: influencer.tone,
            contentType: "FeedPost",
            skipAutomationCheck: true,
          },
        });
        if (feedError || feedData?.error) {
          errorCount++;
        } else {
          successCount++;
        }
        await new Promise((r) => setTimeout(r, 1500));

        // Generate Story
        setGenerating({ type: "Story", influencerId: influencer.id });
        const { data: storyData, error: storyError } = await supabase.functions.invoke("generate-content", {
          body: {
            influencerId: influencer.id,
            name: influencer.name,
            niche: influencer.niche,
            tone: influencer.tone,
            contentType: "Story",
            skipAutomationCheck: true,
          },
        });
        if (storyError || storyData?.error) {
          errorCount++;
        } else {
          successCount++;
        }
        await new Promise((r) => setTimeout(r, 1500));
      } catch (error) {
        errorCount++;
        console.error(`Error for ${influencer.name}:`, error);
      }
    }

    setGenerating(null);
    setGeneratingAll(false);
    await refetch();

    if (errorCount === 0) {
      toast.success(`${successCount} itens gerados com sucesso!`);
    } else {
      toast.warning(`${successCount} gerados, ${errorCount} erros`);
    }
  };

  const handleApprove = async (id: string) => {
    try {
      await supabase.from("content_items").update({ status: "Approved" }).eq("id", id);
      await supabase.from("activity_logs").insert({
        influencer_id: previewItem?.influencer_id,
        event_type: "ContentGenerated",
        message: "Content approved",
        payload: { content_id: id },
      });
      await refetch();
      setPreviewItem(null);
      toast.success("Conteúdo aprovado!");
    } catch (error) {
      toast.error("Erro ao aprovar");
    }
  };

  // REGENERATE TEXT ONLY - preserves existing visual
  const handleRegenerate = async (item: any) => {
    const influencer = influencers?.find((i) => i.id === item.influencer_id);
    if (!influencer) return;

    // If visual already exists, regenerate TEXT ONLY (caption, CTA, hashtags)
    const hasExistingVisual = item.visual_status === "VisualGenerated" && item.visual_asset_url;
    
    try {
      if (hasExistingVisual) {
        // TEXT-ONLY regeneration - call edge function with preserveVisual flag
        const { data, error } = await supabase.functions.invoke("generate-content", {
          body: {
            influencerId: item.influencer_id,
            name: influencer.name,
            niche: influencer.niche,
            tone: influencer.tone,
            contentType: item.type,
            skipAutomationCheck: true,
            preserveVisual: true, // NEW FLAG: Keep existing image
            existingContentId: item.id, // Update this item instead of creating new
          },
        });

        if (error) throw error;

        await supabase.from("activity_logs").insert({
          influencer_id: item.influencer_id,
          event_type: "ContentGenerated",
          message: "Content text regenerated (visual preserved)",
          payload: { content_id: item.id, preservedVisual: true },
        });
        
        toast.success(t("msg.text_regenerated"));
      } else {
        // No visual exists - do full regeneration
        await supabase.from("content_items").update({ status: "Failed" }).eq("id", item.id);
        await handleGenerateContent(item.influencer_id, item.type);
        
        await supabase.from("activity_logs").insert({
          influencer_id: item.influencer_id,
          event_type: "ContentGenerated",
          message: "Content fully regenerated",
          payload: { old_id: item.id },
        });
      }
      
      setPreviewItem(null);
      await refetch();
    } catch (error) {
      console.error("Regeneration failed:", error);
      toast.error(t("msg.regenerate_error"));
    }
  };

  const handleDelete = async (id: string, influencerId: string) => {
    try {
      await supabase.from("content_items").update({ status: "Failed" }).eq("id", id);
      await supabase.from("activity_logs").insert({
        influencer_id: influencerId,
        event_type: "Error",
        message: "Content deleted/archived by user",
        payload: { content_id: id },
      });
      await refetch();
      setPreviewItem(null);
      toast.success("Conteúdo removido");
    } catch (error) {
      toast.error("Erro ao remover");
    }
  };

  const loadMore = () => {
    setDisplayLimit((prev) => prev + 24);
  };

  // Delete individual content item
  const handleDeleteContent = async (contentId: string, influencerId: string) => {
    try {
      // Delete visual job first if exists
      await supabase.from("visual_jobs").delete().eq("content_item_id", contentId);
      
      // Delete content item
      await supabase.from("content_items").delete().eq("id", contentId);
      
      // Log the action
      await supabase.from("activity_logs").insert({
        influencer_id: influencerId,
        event_type: "ContentGenerated",
        message: "Content item deleted by admin",
        payload: { deleted_id: contentId },
      });

      toast.success("Conteúdo deletado");
      await refetch();
      setPreviewItem(null);
    } catch (error) {
      console.error("Delete failed:", error);
      toast.error("Erro ao deletar conteúdo");
    }
  };

  const activeCount =
    influencers?.filter((i) => i.status === "Active" || i.status === "Paused").length || 0;

  // Active filter chips for display
  const activeFilters = [];
  if (showTodayOnly) activeFilters.push({ label: `${t("label.today")} (${today})`, key: 'today' });
  if (showPostedOnly) activeFilters.push({ label: t("content.posted_ready"), key: 'posted' });
  if (selectedInfluencer !== 'all') {
    const inf = influencers?.find(i => i.id === selectedInfluencer);
    if (inf) activeFilters.push({ label: displayHandle(inf.handle), key: 'influencer' });
  }
  if (typeFilter !== 'all') activeFilters.push({ label: typeFilter, key: 'type' });
  if (statusFilter !== 'all') activeFilters.push({ label: statusFilter, key: 'status' });

  return (
    <DashboardLayout>
      <div className="space-y-6 animate-fade-in">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
              <Factory className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h1 className="text-2xl font-semibold tracking-tight">{t("content.title")}</h1>
              <p className="text-muted-foreground text-sm">
                {t("content.description")}
              </p>
            </div>
          </div>
          <Button
            onClick={handleGenerateAllActive}
            disabled={generatingAll || activeCount === 0}
            className="gap-2"
            size="lg"
          >
            {generatingAll ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                {t("msg.generating")}
              </>
            ) : (
              <>
                <Users className="h-4 w-4" />
                {t("content.generate_today")} ({activeCount})
              </>
            )}
          </Button>
        </div>

        {/* Per-Influencer Generation */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">{t("content.generate_today")}</CardTitle>
            <CardDescription>{t("content.select_influencer")}</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col sm:flex-row gap-4">
              <Select
                value={generateInfluencer}
                onValueChange={setGenerateInfluencer}
              >
                <SelectTrigger className="w-full sm:w-64">
                  <SelectValue placeholder={t("content.select_influencer")} />
                </SelectTrigger>
                <SelectContent>
                  {influencers
                    ?.filter((i) => i.status === "Active" || i.status === "Paused")
                    .map((inf) => (
                      <SelectItem key={inf.id} value={inf.id}>
                        {inf.name} ({inf.niche})
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
              <Button
                onClick={() => generateInfluencer && handleGenerateTodayForInfluencer(generateInfluencer)}
                disabled={!generateInfluencer || !!generating}
                className="gap-2"
              >
                {generating && generating.influencerId === generateInfluencer ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    {t("msg.generating")}
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    {t("action.generate")}
                  </>
                )}
              </Button>
              
              {/* VideoShort generation button */}
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      onClick={() => generateInfluencer && handleGenerateVideoShort(generateInfluencer)}
                      disabled={!generateInfluencer || !!generatingVideoShort}
                      variant="outline"
                      className="gap-2"
                    >
                      {generatingVideoShort === generateInfluencer ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Gerando vídeo...
                        </>
                      ) : (
                        <>
                          <Film className="h-4 w-4" />
                          Gerar Video Short
                        </>
                      )}
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>
                    <p className="text-xs">Gerar vídeo curto profissional (Reels, TikTok, Shorts)</p>
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>

              {/* Video Import Button */}
              <Button
                onClick={() => setVideoImportOpen(true)}
                variant="outline"
                className="gap-2"
              >
                <Upload className="h-4 w-4" />
                Import Video
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* ORA Content Section - Only visible when there's ORA content */}
        {oraContent && oraContent.length > 0 && (
          <Card className="border-purple-500/30">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-lg flex items-center gap-2">
                  <ExternalLink className="h-4 w-4 text-purple-400" />
                  <span className="text-purple-400">Conteúdo ORA</span>
                  <Badge variant="outline" className="ml-2 text-xs">
                    Angélica
                  </Badge>
                </CardTitle>
                <Button 
                  variant="ghost" 
                  size="sm"
                  onClick={() => setShowORASection(!showORASection)}
                >
                  {showORASection ? "Ocultar" : "Mostrar"}
                </Button>
              </div>
              <CardDescription>
                Conteúdo gerado exclusivamente para a plataforma ORA (não aparece na página pública)
              </CardDescription>
            </CardHeader>
            {showORASection && (
              <CardContent className="px-2 md:px-6">
                <Carousel
                  opts={{
                    align: "start",
                    loop: false,
                  }}
                  className="w-full"
                >
                  <CarouselContent className="-ml-2 md:-ml-4">
                    {oraContent.map((item) => (
                      <CarouselItem key={item.id} className="pl-2 md:pl-4 basis-[280px] md:basis-[320px]">
                        <ORAContentCard 
                          item={item} 
                          onRegenerate={handleRegenerateORA}
                          isRegenerating={regeneratingORA}
                          compact
                        />
                      </CarouselItem>
                    ))}
                  </CarouselContent>
                  {oraContent.length > 3 && (
                    <>
                      <CarouselPrevious className="left-0 -translate-x-1/2" />
                      <CarouselNext className="right-0 translate-x-1/2" />
                    </>
                  )}
                </Carousel>
              </CardContent>
            )}
          </Card>
        )}

        {/* Backlog Panel - shows when a specific influencer is selected */}
        {selectedInfluencer !== "all" && (() => {
          const inf = influencers?.find(i => i.id === selectedInfluencer);
          return inf ? <BacklogPanel influencerId={inf.id} influencerName={inf.name} /> : null;
        })()}

        {/* Content Library */}
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <CardTitle className="text-lg flex items-center gap-2">
                <Filter className="h-4 w-4" />
                {t("content.library")} ({filteredContent.length}{totalFiltered > displayLimit ? `/${totalFiltered}` : ''})
              </CardTitle>
              
              <div className="flex items-center gap-2">
                {/* New content badge */}
                {newContentLoaded && (
                  <Badge 
                    variant="outline" 
                    className="bg-primary/10 text-primary border-primary/30 animate-fade-in cursor-pointer"
                    onClick={dismissNewContentBadge}
                  >
                    <RefreshCw className="h-3 w-3 mr-1" />
                    {t("content.new_loaded")}
                  </Badge>
                )}
                
                {/* Filter status indicator */}
                <span className="text-sm text-muted-foreground">
                  {hasAnyFilters ? t("content.filters_applied") : t("content.showing_all")}
                </span>
                
                {hasAnyFilters && (
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    className="text-muted-foreground gap-1 h-7"
                    onClick={clearFilters}
                  >
                    <X className="h-3 w-3" />
                    {t("action.clear_filters")}
                  </Button>
                )}
              </div>
            </div>
            
            {/* Active filter chips */}
            {activeFilters.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-2">
                {activeFilters.map((f) => (
                  <Badge key={f.key} variant="secondary" className="text-xs">
                    {f.label}
                  </Badge>
                ))}
              </div>
            )}
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-3 mb-4 items-center">
              <Select value={selectedInfluencer} onValueChange={(v) => { setSelectedInfluencer(v); setDisplayLimit(24); }}>
                <SelectTrigger className="w-40">
                  <SelectValue placeholder={t("filter.influencer")} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t("filter.all_influencers")}</SelectItem>
                  {influencers?.map((inf) => (
                    <SelectItem key={inf.id} value={inf.id}>{displayHandle(inf.handle)}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={typeFilter} onValueChange={setTypeFilter}>
                <SelectTrigger className="w-36">
                  <SelectValue placeholder={t("filter.type")} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t("filter.all_types")}</SelectItem>
                  <SelectItem value="FeedPost">{t("content_type.feed_post") || "Feed Post"}</SelectItem>
                  <SelectItem value="Story">{t("content_type.story") || "Story"}</SelectItem>
                  <SelectItem value="VideoShort">Video Short</SelectItem>
                  <SelectItem value="Birthday">{t("content_type.reel") || "Reel"}</SelectItem>
                  <SelectItem value="imported">Imported Video</SelectItem>
                </SelectContent>
              </Select>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-36">
                  <SelectValue placeholder={t("filter.status")} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t("filter.all_status")}</SelectItem>
                  <SelectItem value="Draft">{t("status.draft")}</SelectItem>
                  <SelectItem value="Approved">{t("status.approved")}</SelectItem>
                  <SelectItem value="Scheduled">{t("status.scheduled")}</SelectItem>
                  <SelectItem value="Published">{t("status.published")}</SelectItem>
                </SelectContent>
              </Select>
              
              <div className="flex items-center gap-4 ml-auto">
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <div className="flex items-center gap-2">
                        <Checkbox 
                          id="today-only" 
                          checked={showTodayOnly}
                          onCheckedChange={(checked) => setShowTodayOnly(checked as boolean)}
                        />
                        <Label htmlFor="today-only" className="text-sm text-muted-foreground cursor-pointer">
                          {t("content.today_only")}
                        </Label>
                      </div>
                    </TooltipTrigger>
                    <TooltipContent>
                      <p>day_key = {today}</p>
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
                <div className="flex items-center gap-2">
                  <Checkbox 
                    id="posted-only" 
                    checked={showPostedOnly}
                    onCheckedChange={(checked) => setShowPostedOnly(checked as boolean)}
                  />
                  <Label htmlFor="posted-only" className="text-sm text-muted-foreground cursor-pointer">
                    {t("content.posted_ready")}
                  </Label>
                </div>
              </div>
            </div>

            {/* Content Grid */}
            {filteredContent.length === 0 ? (
              <div className="text-center py-12">
                <Factory className="h-12 w-12 mx-auto text-muted-foreground/30 mb-4" />
                <p className="text-muted-foreground">{t("content.no_content")}</p>
                <p className="text-sm text-muted-foreground/70">
                  {t("content.try_generate")}
                </p>
              </div>
            ) : (
              <>
                {/* Masonry grid - allows varying card heights based on content format */}
                <div className="columns-1 sm:columns-2 lg:columns-3 xl:columns-4 gap-4 space-y-4">
                  {filteredContent.map((item) => {
                    const influencer = influencers?.find((i) => i.id === item.influencer_id);
                    return (
                      <div key={item.id} className="break-inside-avoid">
                        <ContentCardVisual
                          item={item}
                          influencer={influencer}
                          onClick={() => setPreviewItem(item)}
                          onRefresh={refetch}
                          onDelete={handleDeleteContent}
                        />
                      </div>
                    );
                  })}
                </div>
                
                {/* Load More */}
                {hasMore && (
                  <div className="flex justify-center mt-6">
                    <Button variant="outline" onClick={loadMore}>
                      {t("action.load_more")} ({totalFiltered - displayLimit} {t("content.remaining")})
                    </Button>
                  </div>
                )}
              </>
            )}
          </CardContent>
        </Card>

        {/* Detail Drawer */}
        <ContentDetailDrawer
          item={previewItem}
          influencer={influencers?.find((i) => i.id === previewItem?.influencer_id)}
          onClose={() => setPreviewItem(null)}
          onApprove={readOnly ? undefined : handleApprove}
          onRegenerate={readOnly ? undefined : handleRegenerate}
          onDelete={readOnly ? undefined : handleDelete}
          onGenerateVideo={readOnly ? undefined : handleGenerateVideoForContent}
          readOnly={readOnly}
        />

        {/* Video Import Modal */}
        <VideoImportModal
          open={videoImportOpen}
          onOpenChange={setVideoImportOpen}
          influencers={influencers || []}
          campaigns={campaigns}
          onSuccess={() => refetch()}
        />
      </div>
    </DashboardLayout>
  );
};

export default ContentFactory;