import { useState, useEffect, useCallback, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useBrandClientAuth } from "@/contexts/BrandClientAuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useCampaignDraftPersistence, type InternalCampaignDraft } from "@/hooks/useCampaignDraftPersistence";
import { DraftRecoveryDialog } from "@/components/campaign/DraftRecoveryDialog";
import { AutoSaveIndicator } from "@/components/campaign/AutoSaveIndicator";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { LogoCompact } from "@/components/brand/Logo";
import { 
  ArrowLeft, 
  ArrowRight, 
  Check, 
  RefreshCw,
  Square,
  RectangleVertical,
  Download,
  Copy,
  Loader2,
  AlertCircle,
  Sparkles,
  Edit3,
  X,
  ZoomIn
} from "lucide-react";
import { toast } from "sonner";
import { InfluencerSelector } from "@/components/campaign/InfluencerSelector";
import { InternalCampaignAssetUpload } from "@/components/campaign/InternalCampaignAssetUpload";

const STEPS = [
  { id: 1, title: "Negócio", description: "Objetivo e assets" },
  { id: 2, title: "Formato", description: "Tipo e quantidade" },
  { id: 3, title: "Prévia", description: "Gerar e aprovar" },
  { id: 4, title: "Concluído", description: "Download" },
];

const FORMAT_OPTIONS = [
  { id: 'feed_1_1', label: 'Feed 1:1', icon: Square, aspect: '1:1', description: 'Quadrado 1080×1080' },
  { id: 'feed_4_5', label: 'Feed 4:5', icon: Square, aspect: '4:5', description: 'Vertical 1080×1350' },
  { id: 'story', label: 'Story', icon: RectangleVertical, aspect: '9:16', description: 'Vertical 1080×1920' },
];

interface ClientInternalCampaignProps {
  embedded?: boolean;
  onBack?: () => void;
  onNavigateGallery?: () => void;
}

export default function ClientInternalCampaign({ embedded = false, onBack, onNavigateGallery }: ClientInternalCampaignProps) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const influencerIdFromUrl = searchParams.get("influencerId");
  const queryClient = useQueryClient();
  const { brandClient, subscription, creditBalance, isLoading: authLoading } = useBrandClientAuth();
  
  const handleBack = onBack || (() => navigate("/client"));
  const handleToGallery = onNavigateGallery || (() => navigate("/client"));

  const [step, setStep] = useState(1);
  const [campaignId, setCampaignId] = useState<string | null>(null);
  
  // Form state
  const [campaignName, setCampaignName] = useState("");
  const [campaignPrompt, setCampaignPrompt] = useState("");
  const [callToAction, setCallToAction] = useState("");
  const [forbiddenWords, setForbiddenWords] = useState("");
  const [avoidCompetitors, setAvoidCompetitors] = useState(false);
  const [format, setFormat] = useState<string>('feed_4_5');
  const [quantity, setQuantity] = useState(1);
  
  // Influencer selection state - now supports multiple (collab)
  const [selectedInfluencerIds, setSelectedInfluencerIds] = useState<string[]>(
    influencerIdFromUrl ? [influencerIdFromUrl] : []
  );
  
  // Per-influencer commands for collab
  const [influencerCommands, setInfluencerCommands] = useState<Array<{
    influencer_id: string;
    action?: string;
    expression?: string;
  }>>([]);
  
  // Assets state - single unified array
  const [brandAssets, setBrandAssets] = useState<string[]>([]);
  
  // Preview state
  const [currentAssetIndex, setCurrentAssetIndex] = useState(0);
  const [assets, setAssets] = useState<any[]>([]);
  const [editingCaption, setEditingCaption] = useState(false);
  const [editedCaption, setEditedCaption] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [lightboxAsset, setLightboxAsset] = useState<any>(null);
  
  // Async polling state for generation
  const [isGenerating, setIsGenerating] = useState(false);
  const pollingRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const pollingStartRef = useRef<number>(0);

  // Draft persistence
  const { loadDraft, saveDraft, clearDraft, lastSavedAt } = useCampaignDraftPersistence(brandClient?.id);
  const [showDraftDialog, setShowDraftDialog] = useState(false);
  const [pendingDraft, setPendingDraft] = useState<InternalCampaignDraft | null>(null);
  const [draftInitialized, setDraftInitialized] = useState(false);

  // Check if blocked
  const isBlocked = subscription?.status === 'suspended' || subscription?.status === 'grace';
  
  // Fetch all influencers for this brand via N:N junction table
  const { data: influencers = [], isLoading: influencersLoading } = useQuery({
    queryKey: ["brand-client-influencers", brandClient?.id],
    queryFn: async () => {
      if (!brandClient?.id) return [];
      const { data: links } = await supabase
        .from("influencer_clients")
        .select("influencer_id")
        .eq("client_id", brandClient.id);
      const ids = (links || []).map((l: any) => l.influencer_id);
      if (ids.length === 0) return [];
      const { data, error } = await supabase
        .from("influencers")
        .select("id, name, handle, profile_photo_url, niche, language")
        .in("id", ids)
        .order("name");
      if (error) {
        console.error("Error fetching influencers:", error);
        return [];
      }
      return data || [];
    },
    enabled: !!brandClient?.id,
  });

  // Auto-select if only one influencer or URL param
  useEffect(() => {
    if (draftInitialized && selectedInfluencerIds.length > 0) return;
    if (influencers.length === 1 && selectedInfluencerIds.length === 0) {
      setSelectedInfluencerIds([influencers[0].id]);
      setInfluencerCommands([{ influencer_id: influencers[0].id }]);
    } else if (influencerIdFromUrl && influencers.find(i => i.id === influencerIdFromUrl) && selectedInfluencerIds.length === 0) {
      setSelectedInfluencerIds([influencerIdFromUrl]);
      setInfluencerCommands([{ influencer_id: influencerIdFromUrl }]);
    }
  }, [influencers, influencerIdFromUrl, selectedInfluencerIds.length, draftInitialized]);

  // === Draft recovery on mount ===
  useEffect(() => {
    if (!brandClient?.id || draftInitialized) return;
    const draft = loadDraft();
    if (draft) {
      setPendingDraft(draft);
      setShowDraftDialog(true);
    }
    setDraftInitialized(true);
  }, [brandClient?.id, draftInitialized, loadDraft]);

  const applyDraft = useCallback((draft: InternalCampaignDraft) => {
    setStep(draft.step);
    setCampaignName(draft.campaignName);
    setCampaignPrompt(draft.campaignPrompt);
    setCallToAction(draft.callToAction);
    setForbiddenWords(draft.forbiddenWords);
    setAvoidCompetitors(draft.avoidCompetitors);
    setFormat(draft.format);
    setQuantity(draft.quantity);
    setSelectedInfluencerIds(draft.selectedInfluencerIds);
    setInfluencerCommands(draft.influencerCommands);
    setBrandAssets(draft.brandAssets);
  }, []);

  // === Auto-save draft (steps 1-2 only, before campaign is created) ===
  useEffect(() => {
    // Only persist while user is filling the form (not after campaign creation)
    if (step > 2 || campaignId) return;
    // Don't save until initialization is done
    if (!draftInitialized) return;

    saveDraft({
      step,
      campaignName,
      campaignPrompt,
      callToAction,
      forbiddenWords,
      avoidCompetitors,
      format,
      quantity,
      selectedInfluencerIds,
      influencerCommands,
      brandAssets,
    });
  }, [
    step, campaignName, campaignPrompt, callToAction, forbiddenWords,
    avoidCompetitors, format, quantity, selectedInfluencerIds,
    influencerCommands, brandAssets, saveDraft, campaignId, draftInitialized,
  ]);

  // Get selected influencers data
  const selectedInfluencers = influencers.filter(i => selectedInfluencerIds.includes(i.id));
  const primaryInfluencerId = selectedInfluencerIds[0];

  // Fetch personas for all selected influencers
  const { data: personas } = useQuery({
    queryKey: ["influencer-personas", selectedInfluencerIds],
    queryFn: async () => {
      if (selectedInfluencerIds.length === 0) return [];
      
      const { data } = await supabase
        .from("personas")
        .select("influencer_id, voice_style, bio, personality, dont_list, forbidden_topics")
        .in("influencer_id", selectedInfluencerIds);
      
      return data || [];
    },
    enabled: selectedInfluencerIds.length > 0,
  });

  // Create campaign mutation
  const createCampaignMutation = useMutation({
    mutationFn: async () => {
      if (!brandClient?.id || selectedInfluencerIds.length === 0) throw new Error("Missing data");
      
      const { data, error } = await supabase
        .from("campaigns")
        .insert({
          name: campaignName,
          campaign_type: "internal",
          owner_brand_client_id: brandClient.id,
          campaign_prompt: campaignPrompt,
          cta: callToAction,
          brand_product_images: brandAssets.length > 0 ? brandAssets : null,
          status: "Draft"
        })
        .select()
        .single();
      
      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      setCampaignId(data.id);
      clearDraft(); // Campaign created → draft no longer needed
    }
  });

  // Generate preview mutation
  const generatePreviewMutation = useMutation({
    mutationFn: async (params: { 
      assetId?: string; 
      regenerateVisual?: boolean; 
      regenerateText?: boolean;
      overrideCampaignId?: string;
    }) => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error("Not authenticated");

      // Build full prompt with collab info
      let fullPrompt = campaignPrompt;
      
      // Add CTA
      if (callToAction.trim()) {
        fullPrompt += ` Call to action: ${callToAction}.`;
      }
      
      // Build influencer data array with personas and commands
      const influencerData = selectedInfluencers.map(inf => {
        const persona = personas?.find(p => p.influencer_id === inf.id);
        const command = influencerCommands.find(c => c.influencer_id === inf.id);
        return {
          id: inf.id,
          name: inf.name,
          handle: inf.handle,
          persona: persona || null,
          action: command?.action || null,
          expression: command?.expression || null,
        };
      });
      
      // Add user restrictions
      if (forbiddenWords.trim()) {
        fullPrompt += ` Não usar as palavras: ${forbiddenWords}.`;
      }
      if (avoidCompetitors) {
        fullPrompt += ` Não mencionar concorrentes.`;
      }

      // Track what we're expecting for polling
      const isRegeneration = !!params.assetId;
      const effectiveCampaignId = params.overrideCampaignId || campaignId;
      
      if (!effectiveCampaignId) {
        throw new Error("Campaign ID não disponível. Tente novamente.");
      }
      
      // FIRE-AND-FORGET: Don't await the response
      setIsGenerating(true);
      pollingStartRef.current = Date.now();

      // Fire the edge function without awaiting
      supabase.functions.invoke("generate-internal-campaign-preview", {
        body: {
          campaign_id: effectiveCampaignId,
          asset_id: params.assetId,
          format,
          campaign_prompt: fullPrompt,
          influencer_ids: selectedInfluencerIds,
          influencer_data: influencerData,
          brand_assets: brandAssets,
          regenerate_visual: params.regenerateVisual,
          regenerate_text: params.regenerateText
        }
      }).catch(err => {
        // Only log - we'll detect success/failure via polling
        console.warn("[campaign-preview] Edge function call error (may still complete):", err?.message);
      });

      // Start polling for the asset
      const POLL_INTERVAL = 3000; // 3 seconds
      const MAX_POLL_TIME = 180000; // 3 minutes

      // Clear any previous polling
      if (pollingRef.current) clearInterval(pollingRef.current);

      return new Promise<any>((resolve, reject) => {
        pollingRef.current = setInterval(async () => {
          const elapsed = Date.now() - pollingStartRef.current;
          
          if (elapsed > MAX_POLL_TIME) {
            if (pollingRef.current) clearInterval(pollingRef.current);
            pollingRef.current = null;
            setIsGenerating(false);
            reject(new Error("A geração excedeu o tempo limite. Tente novamente."));
            return;
          }

          try {
            if (isRegeneration && params.assetId) {
              // For regeneration, poll the existing asset for updated_at change
              const { data: asset } = await supabase
                .from("campaign_assets")
                .select("*")
                .eq("id", params.assetId)
                .maybeSingle();
              
              if (asset && new Date(asset.updated_at).getTime() > pollingStartRef.current - 1000) {
                if (pollingRef.current) clearInterval(pollingRef.current);
                pollingRef.current = null;
                setIsGenerating(false);
                resolve({ asset });
              }
            } else {
              // For new generation, poll for new assets in this campaign
              const { data: newAssets } = await supabase
                .from("campaign_assets")
                .select("*")
                .eq("campaign_id", effectiveCampaignId)
                .gte("created_at", new Date(pollingStartRef.current - 2000).toISOString())
                .order("created_at", { ascending: false })
                .limit(1);
              
              if (newAssets && newAssets.length > 0) {
                if (pollingRef.current) clearInterval(pollingRef.current);
                pollingRef.current = null;
                setIsGenerating(false);
                resolve({ asset: newAssets[0] });
              }
            }
          } catch (pollError) {
            console.warn("[campaign-preview] Poll error:", pollError);
          }
        }, POLL_INTERVAL);
      });
    },
    onSuccess: (data) => {
      if (data.asset) {
        setAssets(prev => {
          const existing = prev.findIndex(a => a.id === data.asset.id);
          if (existing >= 0) {
            const updated = [...prev];
            updated[existing] = data.asset;
            return updated;
          }
          return [...prev, data.asset];
        });
        setEditedCaption(data.asset.caption_text || "");
      }
    },
    onError: (error: any) => {
      setIsGenerating(false);
      toast.error(error.message || "Erro ao gerar prévia");
    }
  });

  // Cleanup polling on unmount
  useEffect(() => {
    return () => {
      if (pollingRef.current) clearInterval(pollingRef.current);
    };
  }, []);

  // Approve asset mutation
  const approveAssetMutation = useMutation({
    mutationFn: async (assetId: string) => {
      const response = await supabase.functions.invoke("approve-internal-campaign-asset", {
        body: {
          asset_id: assetId,
          edited_caption: editedCaption || undefined
        }
      });

      if (response.error) throw response.error;
      if (response.data?.error) throw new Error(response.data.error);
      
      return response.data;
    },
    onSuccess: (data, assetId) => {
      setAssets(prev => prev.map(a => 
        a.id === assetId ? { ...a, status: 'approved' } : a
      ));
      toast.success("Peça aprovada com sucesso!");
      
      // Check if all assets for quantity are approved
      const approvedCount = assets.filter(a => a.status === 'approved').length + 1;
      if (approvedCount >= quantity) {
        setStep(4);
      } else {
        // Generate next asset
        setCurrentAssetIndex(prev => prev + 1);
        generatePreviewMutation.mutate({});
      }
      
      queryClient.invalidateQueries({ queryKey: ["brand-client-contents"] });
    },
    onError: (error: any) => {
      toast.error(error.message || "Erro ao aprovar peça");
    }
  });

  const handleNext = async () => {
    if (step === 1) {
      if (selectedInfluencerIds.length === 0) {
        toast.error("Selecione pelo menos um influenciador");
        return;
      }
      if (!campaignName.trim() || !campaignPrompt.trim()) {
        toast.error("Preencha o nome e objetivo da campanha");
        return;
      }
      setStep(2);
    } else if (step === 2) {
      // Create campaign first
      try {
        const newCampaign = await createCampaignMutation.mutateAsync();
        setStep(3);
        // Generate first preview - pass campaignId explicitly to avoid stale closure
        setTimeout(() => generatePreviewMutation.mutate({ overrideCampaignId: newCampaign.id }), 500);
      } catch (error: any) {
        toast.error(error.message || "Erro ao criar campanha");
      }
    }
  };

  const handleStepBack = () => {
    if (step > 1 && step < 4) {
      setStep(step - 1);
    }
  };

  const handleCopyText = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    toast.success("Texto copiado!");
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleDownload = async (imageUrl: string, fileName: string) => {
    try {
      const response = await fetch(imageUrl);
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
      toast.success("Download iniciado!");
    } catch (error) {
      console.error("Download error:", error);
      toast.error("Erro ao fazer download");
    }
  };

  const currentAsset = assets[currentAssetIndex];
  const isLoading = authLoading || influencersLoading;
  const maxQuantity = creditBalance.internal_asset || 0;

  if (isLoading) {
    if (embedded) return <div className="py-8"><Skeleton className="h-12 w-48 mb-8" /><Skeleton className="h-64" /></div>;
    return (
      <div className="min-h-screen bg-background">
        <div className="container max-w-4xl mx-auto py-8 px-4">
          <Skeleton className="h-12 w-48 mb-8" />
          <Skeleton className="h-64" />
        </div>
      </div>
    );
  }

  if (influencers.length === 0) {
    const noInflContent = (
      <Card>
        <CardContent className="flex flex-col items-center justify-center py-12">
          <AlertCircle className="h-12 w-12 text-destructive mb-4" />
          <h3 className="text-lg font-medium mb-2">Nenhum influenciador encontrado</h3>
          <p className="text-muted-foreground text-center mb-4">
            Não há influenciadores vinculados à sua conta.
          </p>
          <Button onClick={handleBack}>Voltar</Button>
        </CardContent>
      </Card>
    );
    if (embedded) return <div className="py-8">{noInflContent}</div>;
    return (
      <div className="min-h-screen bg-background">
        <div className="container max-w-4xl mx-auto py-8 px-4">{noInflContent}</div>
      </div>
    );
  }

  if (isBlocked) {
    const blockedContent = (
      <Card className="border-destructive">
        <CardContent className="flex flex-col items-center justify-center py-12">
          <AlertCircle className="h-12 w-12 text-destructive mb-4" />
          <h3 className="text-lg font-medium mb-2">Geração bloqueada</h3>
          <p className="text-muted-foreground text-center mb-4">
            {subscription?.status === 'suspended' 
              ? "Sua assinatura está suspensa. Regularize o pagamento para continuar."
              : "Sua assinatura está em período de carência. Realize o pagamento para continuar."}
          </p>
          <Button onClick={handleBack}>Voltar ao Painel</Button>
        </CardContent>
      </Card>
    );
    if (embedded) return <div className="py-8">{blockedContent}</div>;
    return (
      <div className="min-h-screen bg-background">
        <div className="container max-w-4xl mx-auto py-8 px-4">{blockedContent}</div>
      </div>
    );
  }

  return (
    <div className={embedded ? "" : "min-h-screen bg-background"}>
      {/* Header - only when standalone */}
      {!embedded && (
        <header className="border-b bg-card">
          <div className="container max-w-4xl mx-auto px-4 py-4 flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Button variant="ghost" size="icon" onClick={handleBack}>
                <ArrowLeft className="h-5 w-5" />
              </Button>
              <LogoCompact size="md" />
            </div>
            <div className="flex items-center gap-3">
              <AutoSaveIndicator lastSavedAt={lastSavedAt} />
              <Badge variant="secondary" className="gap-2">
                <Sparkles className="h-3 w-3" />
                {creditBalance.internal_asset} créditos
              </Badge>
            </div>
          </div>
        </header>
      )}

      <div className={embedded ? "space-y-8" : "container max-w-4xl mx-auto py-8 px-4 space-y-8"}>
        {/* Progress Steps */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            {STEPS.map((s, i) => (
              <div 
                key={s.id} 
                className={`flex items-center gap-2 ${
                  s.id === step ? 'text-primary' : 
                  s.id < step ? 'text-primary/60' : 'text-muted-foreground'
                }`}
              >
                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium ${
                  s.id === step ? 'bg-primary text-primary-foreground' :
                  s.id < step ? 'bg-primary/20 text-primary' : 'bg-muted'
                }`}>
                  {s.id < step ? <Check className="h-4 w-4" /> : s.id}
                </div>
                <div className="hidden sm:block">
                  <p className="text-sm font-medium">{s.title}</p>
                  <p className="text-xs text-muted-foreground">{s.description}</p>
                </div>
                {i < STEPS.length - 1 && (
                  <div className="hidden sm:block w-12 h-0.5 bg-muted mx-2" />
                )}
              </div>
            ))}
          </div>
          <Progress value={(step / STEPS.length) * 100} className="h-2" />
        </div>

        {/* Step 1: Objectives */}
        {step === 1 && (
          <Card>
            <CardHeader>
              <CardTitle>Objetivos</CardTitle>
              <CardDescription>
                Defina o objetivo da sua campanha interna
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Campaign Name - First field */}
              <div className="space-y-2">
                <Label htmlFor="campaignName">Nome da Campanha *</Label>
                <Input
                  id="campaignName"
                  placeholder="Ex: Lançamento Verão 2026"
                  value={campaignName}
                  onChange={(e) => setCampaignName(e.target.value)}
                />
              </div>

              {/* Influencer Selector */}
              <InfluencerSelector
                influencers={influencers}
                selectedIds={selectedInfluencerIds}
                onSelectionChange={setSelectedInfluencerIds}
                influencerCommands={influencerCommands}
                onCommandsChange={setInfluencerCommands}
              />

              <div className="space-y-2">
                <Label htmlFor="campaignPrompt">Objetivo da Campanha *</Label>
                <Textarea
                  id="campaignPrompt"
                  placeholder="Descreva o que e como você quer comunicar: produto, mensagem principal, o que cada influenciador deve estar fazendo na cena (ação ou pose), público-alvo e detalhes visuais importantes."
                  value={campaignPrompt}
                  onChange={(e) => setCampaignPrompt(e.target.value)}
                  rows={5}
                />
                <p className="text-xs text-muted-foreground">
                  💡 Inclua ação/pose desejada dos influenciadores e detalhes visuais
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="cta">Call to Action</Label>
                <Input
                  id="cta"
                  placeholder="Ex: Compre agora, Saiba mais, Link na bio"
                  value={callToAction}
                  onChange={(e) => setCallToAction(e.target.value)}
                />
              </div>

              {/* Assets Upload */}
              <InternalCampaignAssetUpload
                assets={brandAssets}
                onAssetsChange={setBrandAssets}
                brandClientId={brandClient?.id}
              />

              {/* Restrictions */}
              <div className="space-y-4 p-4 border rounded-lg">
                <Label className="text-base">Restrições (opcional)</Label>
                
                <div className="space-y-2">
                  <Label htmlFor="forbiddenWords" className="text-sm font-normal">Palavras proibidas</Label>
                  <Input
                    id="forbiddenWords"
                    placeholder="Ex: barato, promoção, desconto (separar por vírgula)"
                    value={forbiddenWords}
                    onChange={(e) => setForbiddenWords(e.target.value)}
                  />
                </div>

                <div className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    id="avoidCompetitors"
                    checked={avoidCompetitors}
                    onChange={(e) => setAvoidCompetitors(e.target.checked)}
                    className="h-4 w-4 rounded border-input"
                  />
                  <Label htmlFor="avoidCompetitors" className="text-sm font-normal cursor-pointer">
                    Evitar mencionar concorrentes
                  </Label>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Step 2: Format & Quantity */}
        {step === 2 && (
          <Card>
            <CardHeader>
              <CardTitle>Formato e Quantidade</CardTitle>
              <CardDescription>
                Escolha o tipo de conteúdo e quantas peças deseja
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Credits Available Banner */}
              <div className="p-4 bg-primary/10 rounded-lg flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Sparkles className="h-5 w-5 text-primary" />
                  <div>
                    <p className="font-medium">Créditos disponíveis</p>
                    <p className="text-sm text-muted-foreground">Artes internas</p>
                  </div>
                </div>
                <p className="text-3xl font-bold text-primary">{maxQuantity}</p>
              </div>

              {/* Format Selection */}
              <div className="space-y-3">
                <Label>Formato e Dimensões</Label>
                <div className="grid grid-cols-3 gap-3">
                  {FORMAT_OPTIONS.map((option) => (
                    <button
                      key={option.id}
                      onClick={() => setFormat(option.id)}
                      className={`p-4 rounded-lg border-2 transition-all ${
                        format === option.id 
                          ? 'border-primary bg-primary/5' 
                          : 'border-muted hover:border-primary/50'
                      }`}
                    >
                      <option.icon className={`h-6 w-6 mx-auto mb-2 ${
                        format === option.id ? 'text-primary' : 'text-muted-foreground'
                      }`} />
                      <p className="font-medium text-sm">{option.label}</p>
                      <p className="text-xs text-muted-foreground">{option.description}</p>
                    </button>
                  ))}
                </div>
              </div>

              {/* Quantity */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <Label>Quantidade de Peças</Label>
                  <span className="text-sm text-muted-foreground">
                    Máximo: {maxQuantity}
                  </span>
                </div>
                <div className="flex items-center gap-4">
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={() => setQuantity(Math.max(1, quantity - 1))}
                    disabled={quantity <= 1}
                  >
                    -
                  </Button>
                  <span className="text-2xl font-bold w-12 text-center">{quantity}</span>
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={() => setQuantity(Math.min(maxQuantity, quantity + 1))}
                    disabled={quantity >= maxQuantity}
                  >
                    +
                  </Button>
                </div>
                <p className="text-sm text-muted-foreground">
                  Cada peça aprovada consome 1 crédito de arte interna
                </p>
              </div>

              {/* Credit Deduction Preview */}
              {quantity > 0 && maxQuantity > 0 && (
                <div className="p-4 border border-primary/20 bg-primary/5 rounded-lg">
                  <div className="flex items-center justify-between text-sm mb-2">
                    <span className="text-muted-foreground">Créditos atuais</span>
                    <span className="font-medium">{maxQuantity}</span>
                  </div>
                  <div className="flex items-center justify-between text-sm mb-2">
                    <span className="text-muted-foreground">Peças selecionadas</span>
                    <span className="font-medium text-destructive">-{quantity}</span>
                  </div>
                  <div className="border-t pt-2 mt-2">
                    <div className="flex items-center justify-between">
                      <span className="font-medium">Após aprovação</span>
                      <span className="text-lg font-bold text-primary">{maxQuantity - quantity}</span>
                    </div>
                  </div>
                </div>
              )}

              {maxQuantity <= 0 && (
                <div className="p-4 bg-destructive/10 rounded-lg flex items-center gap-3">
                  <AlertCircle className="h-5 w-5 text-destructive" />
                  <p className="text-sm">
                    Você não tem créditos disponíveis. Entre em contato para adquirir mais.
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Step 3: Preview & Approve */}
        {step === 3 && (
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle>Prévia da Peça {currentAssetIndex + 1} de {quantity}</CardTitle>
                    <CardDescription>
                      Prévia com marca d'água. A versão final libera no download após aprovação.
                    </CardDescription>
                  </div>
                  {currentAsset && (
                    <Badge variant={currentAsset.status === 'approved' ? 'default' : 'secondary'}>
                      {currentAsset.status === 'approved' ? 'Aprovado' : 'Prévia'}
                    </Badge>
                  )}
                </div>
              </CardHeader>
              <CardContent className="space-y-6">
                {(generatePreviewMutation.isPending || isGenerating) ? (
                  <div className={`bg-muted rounded-lg flex flex-col items-center justify-center ${
                    format === 'story' || format === 'reels' ? 'aspect-[9/16] max-w-xs mx-auto' : 
                    format === 'feed_1_1' ? 'aspect-square max-w-md mx-auto' :
                    'aspect-[4/5] max-w-md mx-auto'
                  }`}>
                    <Loader2 className="h-12 w-12 text-primary animate-spin mb-4" />
                    <p className="text-muted-foreground">Gerando a arte...</p>
                    <p className="text-sm text-muted-foreground">Isso pode levar até 2 minutos</p>
                  </div>
                ) : currentAsset ? (
                  <>
                    {/* Image Preview */}
                    <div className={`relative rounded-lg overflow-hidden mx-auto ${
                      format === 'story' || format === 'reels' ? 'aspect-[9/16] max-w-[280px]' : 
                      format === 'feed_1_1' ? 'aspect-square max-w-[360px]' :
                      'aspect-[4/5] max-w-[320px]'
                    }`}>
                      <img 
                        src={currentAsset.image_url} 
                        alt="Preview"
                        className="w-full h-full object-cover"
                      />
                      {/* Watermark overlay */}
                      {currentAsset.status === 'preview' && (
                        <div className="absolute inset-0 flex items-center justify-center pointer-events-none bg-black/10">
                          <p className="text-white/40 text-4xl font-bold rotate-[-30deg] select-none">
                            PRÉVIA
                          </p>
                        </div>
                      )}
                    </div>

                    {/* Caption */}
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <Label>Legenda</Label>
                        <div className="flex items-center gap-2">
                          {editingCaption && (
                            <span className="text-xs text-muted-foreground">
                              {editedCaption.length} caracteres
                            </span>
                          )}
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setEditingCaption(!editingCaption);
                              setEditedCaption(currentAsset.caption_text);
                            }}
                          >
                            <Edit3 className="h-4 w-4 mr-1" />
                            {editingCaption ? 'Cancelar' : 'Editar'}
                          </Button>
                        </div>
                      </div>
                      
                      {editingCaption ? (
                        <div className="space-y-2">
                          <Textarea
                            value={editedCaption}
                            onChange={(e) => setEditedCaption(e.target.value)}
                            rows={5}
                            className="resize-none"
                          />
                          <p className="text-xs text-muted-foreground">
                            💡 Editar o texto não consome tentativas de refazer.
                          </p>
                        </div>
                      ) : (
                        <div className="p-4 bg-muted rounded-lg relative">
                          <p className="text-sm whitespace-pre-wrap pr-8">
                            {editedCaption || currentAsset.caption_text}
                          </p>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="absolute top-2 right-2"
                            onClick={() => handleCopyText(
                              editedCaption || currentAsset.caption_text, 
                              currentAsset.id
                            )}
                          >
                            {copiedId === currentAsset.id ? (
                              <Check className="h-4 w-4 text-primary" />
                            ) : (
                              <Copy className="h-4 w-4" />
                            )}
                          </Button>
                        </div>
                      )}
                    </div>

                    {/* Retry Counters */}
                    {currentAsset.status === 'preview' && (
                      <div className="flex items-center gap-4 text-sm p-3 bg-muted/50 rounded-lg">
                        <span className={currentAsset.retries_visual >= 2 ? 'text-destructive' : ''}>
                          Refazer arte: {2 - (currentAsset.retries_visual || 0)}/2 restantes
                        </span>
                        <span className={currentAsset.retries_text >= 2 ? 'text-destructive' : ''}>
                          Refazer texto: {2 - (currentAsset.retries_text || 0)}/2 restantes
                        </span>
                      </div>
                    )}

                    {/* Actions */}
                    {currentAsset.status === 'preview' && (
                      <div className="flex flex-wrap gap-3">
                        <Button
                          variant="outline"
                          onClick={() => generatePreviewMutation.mutate({ 
                            assetId: currentAsset.id, 
                            regenerateVisual: true 
                          })}
                          disabled={(currentAsset.retries_visual || 0) >= 2 || generatePreviewMutation.isPending || isGenerating}
                        >
                          <RefreshCw className="h-4 w-4 mr-2" />
                          Refazer Arte ({2 - (currentAsset.retries_visual || 0)})
                        </Button>
                        <Button
                          variant="outline"
                          onClick={() => generatePreviewMutation.mutate({ 
                            assetId: currentAsset.id, 
                            regenerateText: true 
                          })}
                          disabled={(currentAsset.retries_text || 0) >= 2 || generatePreviewMutation.isPending || isGenerating}
                        >
                          <RefreshCw className="h-4 w-4 mr-2" />
                          Refazer Texto ({2 - (currentAsset.retries_text || 0)})
                        </Button>
                        <Button
                          onClick={() => approveAssetMutation.mutate(currentAsset.id)}
                          disabled={approveAssetMutation.isPending}
                          className="flex-1 sm:flex-none"
                        >
                          {approveAssetMutation.isPending ? (
                            <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                          ) : (
                            <Check className="h-4 w-4 mr-2" />
                          )}
                          {editingCaption ? 'Salvar Texto e Aprovar' : 'Aprovar Peça'}
                        </Button>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="aspect-[4/5] bg-muted rounded-lg flex flex-col items-center justify-center">
                    <AlertCircle className="h-12 w-12 text-muted-foreground mb-4" />
                    <p className="text-muted-foreground">Erro ao gerar prévia</p>
                    <Button 
                      variant="outline" 
                      className="mt-4"
                      onClick={() => generatePreviewMutation.mutate({})}
                    >
                      <RefreshCw className="h-4 w-4 mr-2" />
                      Tentar Novamente
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        )}

        {/* Step 4: Complete */}
        {step === 4 && (
          <Card>
            <CardHeader className="text-center">
              <div className="mx-auto w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mb-4">
                <Check className="h-8 w-8 text-primary" />
              </div>
              <CardTitle>Campanha Concluída!</CardTitle>
              <CardDescription>
                Suas {assets.filter(a => a.status === 'approved').length} peças foram aprovadas e estão disponíveis
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-2">
                {assets.filter(a => a.status === 'approved').map((asset, i) => (
                  <Card 
                    key={asset.id} 
                    className="overflow-hidden cursor-pointer hover:shadow-lg transition-shadow"
                    onClick={() => setLightboxAsset(asset)}
                  >
                    <div className={`${
                      asset.format === 'story' ? 'aspect-[9/16]' : 'aspect-[4/5]'
                    } bg-muted relative group`}>
                      <img 
                        src={asset.image_url} 
                        alt={`Peça ${i + 1}`}
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                        <div className="flex items-center gap-2 text-white">
                          <ZoomIn className="h-5 w-5" />
                          <span className="text-sm font-medium">Ampliar</span>
                        </div>
                      </div>
                    </div>
                    <CardContent className="p-4 space-y-3">
                      <p className="text-sm line-clamp-2">{asset.caption_text}</p>
                      <div className="flex gap-2">
                        <Button 
                          size="sm" 
                          variant="outline" 
                          className="flex-1"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDownload(asset.image_url, `campanha-${campaignName.replace(/\s+/g, '-')}-${i + 1}.jpg`);
                          }}
                        >
                          <Download className="h-4 w-4 mr-1" />
                          Download
                        </Button>
                        <Button 
                          size="sm" 
                          variant="outline"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleCopyText(asset.caption_text, asset.id);
                          }}
                        >
                          {copiedId === asset.id ? (
                            <Check className="h-4 w-4" />
                          ) : (
                            <Copy className="h-4 w-4" />
                          )}
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>

              <div className="flex justify-center gap-3">
              <Button variant="outline" onClick={handleToGallery}>
                  Ver na Galeria
                </Button>
                <Button onClick={() => {
                  // Reset state for new campaign
                  setCampaignId(null);
                  setCampaignName("");
                  setCampaignPrompt("");
                  setCallToAction("");
                  setForbiddenWords("");
                  setAvoidCompetitors(false);
                  setBrandAssets([]);
                  setSelectedInfluencerIds(influencers.length === 1 ? [influencers[0].id] : []);
                  setInfluencerCommands([]);
                  setAssets([]);
                  setCurrentAssetIndex(0);
                  setStep(1);
                }}>
                  Criar Outra Campanha
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Lightbox for full view */}
        {lightboxAsset && (
          <div 
            className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4"
            onClick={() => setLightboxAsset(null)}
          >
            <div 
              className="relative max-w-4xl w-full max-h-[90vh] flex flex-col bg-background rounded-lg overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Close button */}
              <Button
                size="icon"
                variant="ghost"
                className="absolute top-4 right-4 z-10"
                onClick={() => setLightboxAsset(null)}
              >
                <X className="h-5 w-5" />
              </Button>

              {/* Image */}
              <div className="flex-1 overflow-auto flex items-center justify-center bg-muted p-4">
                <img 
                  src={lightboxAsset.image_url} 
                  alt="Peça da campanha"
                  className="max-w-full max-h-[60vh] object-contain"
                />
              </div>

              {/* Caption and actions */}
              <div className="p-6 space-y-4 border-t">
                {lightboxAsset.caption_text && (
                  <div className="relative">
                    <p className="text-sm whitespace-pre-wrap pr-10">{lightboxAsset.caption_text}</p>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="absolute top-0 right-0 h-8 w-8"
                      onClick={() => handleCopyText(lightboxAsset.caption_text, lightboxAsset.id)}
                    >
                      {copiedId === lightboxAsset.id ? (
                        <Check className="h-4 w-4 text-primary" />
                      ) : (
                        <Copy className="h-4 w-4" />
                      )}
                    </Button>
                  </div>
                )}

                <div className="flex items-center justify-between">
                  <Badge variant="default">Aprovado</Badge>
                  <Button 
                    onClick={() => handleDownload(
                      lightboxAsset.image_url, 
                      `campanha-${campaignName.replace(/\s+/g, '-')}.jpg`
                    )}
                  >
                    <Download className="h-4 w-4 mr-2" />
                    Download
                  </Button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Navigation Buttons */}
        {step < 4 && (
          <div className="flex justify-between">
            <Button 
              variant="outline" 
              onClick={handleStepBack}
              disabled={step === 1 || step === 3}
            >
              <ArrowLeft className="h-4 w-4 mr-2" />
              Voltar
            </Button>
            
            {step < 3 && (
              <Button 
                onClick={handleNext}
                disabled={
                  (step === 1 && selectedInfluencerIds.length === 0) ||
                  (step === 2 && maxQuantity <= 0) ||
                  createCampaignMutation.isPending
                }
              >
                {createCampaignMutation.isPending ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <ArrowRight className="h-4 w-4 mr-2" />
                )}
                {step === 2 ? 'Gerar Prévia' : 'Próximo'}
              </Button>
            )}
          </div>
        )}
      </div>

      {/* Draft Recovery Dialog */}
      <DraftRecoveryDialog
        open={showDraftDialog}
        savedAt={pendingDraft?.savedAt ?? 0}
        onRecover={() => {
          if (pendingDraft) applyDraft(pendingDraft);
          setShowDraftDialog(false);
          setPendingDraft(null);
        }}
        onDiscard={() => {
          clearDraft();
          setShowDraftDialog(false);
          setPendingDraft(null);
        }}
      />
    </div>
  );
}
