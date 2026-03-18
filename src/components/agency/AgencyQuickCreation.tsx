import { useState, useMemo } from "react";
import { useBrandClientAuth } from "@/contexts/BrandClientAuthContext";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useBrandGuides } from "@/hooks/useBrandGuides";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CreativeAssistantSidebar } from "./CreativeAssistantSidebar";
import { MobileAssistantDrawer } from "./MobileAssistantDrawer";
import { FormatPreviewPlaceholder } from "./FormatPreviewPlaceholder";
import { InternalCampaignAssetUpload } from "@/components/campaign/InternalCampaignAssetUpload";
import { displayHandle } from "@/lib/handleUtils";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import {
  type Objective,
  type FormatOption,
  OBJECTIVE_LABELS,
  FORMAT_MAP,
  getAspectCss,
  getPreviewMaxWidth,
} from "./quickCreationFormats";
import {
  Sparkles,
  Loader2,
  Download,
  ImageIcon,
  AlertCircle,
  BookOpen,
  Copy,
  Check,
  User,
  Users,
  Printer,
  Monitor,
  ExternalLink,
} from "lucide-react";

interface AgencyQuickCreationProps {
  onBack: () => void;
  onNavigateGallery?: () => void;
}

export function AgencyQuickCreation({ onBack, onNavigateGallery }: AgencyQuickCreationProps) {
  const { brandClient, creditBalance } = useBrandClientAuth();

  // Form state
  const [objective, setObjective] = useState<Objective | "">("");
  const [selectedFormatId, setSelectedFormatId] = useState<string>("");
  const [description, setDescription] = useState("");
  const [productOffer, setProductOffer] = useState("");
  const [brandAssets, setBrandAssets] = useState<string[]>([]);
  const [influencerMode, setInfluencerMode] = useState<string>("none");
  const [collabSelectedIds, setCollabSelectedIds] = useState<string[]>([]);

  // Result state
  const [isGenerating, setIsGenerating] = useState(false);
  const [isApproving, setIsApproving] = useState(false);
  const [showResult, setShowResult] = useState(false);
  const [result, setResult] = useState<{
    asset_id: string;
    file_url: string;
    caption: string;
    credits_remaining: number;
    status: string;
  } | null>(null);
  const [captionCopied, setCaptionCopied] = useState(false);

  // Data - fetch influencers via N:N junction table
  const { data: influencers } = useQuery({
    queryKey: ["agency-influencers", brandClient?.id],
    queryFn: async () => {
      if (!brandClient?.id) return [];
      const { data: links } = await supabase
        .from("influencer_clients")
        .select("influencer_id")
        .eq("client_id", brandClient.id);
      const ids = (links || []).map((l: any) => l.influencer_id);
      if (ids.length === 0) return [];
      const { data } = await supabase
        .from("influencers")
        .select("id, name, handle, profile_photo_url, niche")
        .in("id", ids)
        .order("name");
      return data || [];
    },
    enabled: !!brandClient?.id,
  });

  const { data: guides } = useBrandGuides(brandClient?.id);
  const activeGuide = guides?.find((g) => g.status === "active");
  const currentCredits = creditBalance.internal_asset;

  // Derived
  const availableFormats = useMemo(
    () => (objective ? FORMAT_MAP[objective] || [] : []),
    [objective],
  );
  const selectedFormat = useMemo(
    () => availableFormats.find((f) => f.id === selectedFormatId) || null,
    [availableFormats, selectedFormatId],
  );
  const digitalFormats = useMemo(
    () => availableFormats.filter((f) => f.category === "digital"),
    [availableFormats],
  );
  const printFormats = useMemo(
    () => availableFormats.filter((f) => f.category === "impresso"),
    [availableFormats],
  );

  // Reset format when objective changes
  const handleObjectiveChange = (v: string) => {
    setObjective(v as Objective);
    setSelectedFormatId("");
  };

  // Validation
  const collabValid = influencerMode !== "collab" || collabSelectedIds.length >= 2;
  const canGenerate =
    !!objective &&
    !!selectedFormatId &&
    description.trim().length > 5 &&
    currentCredits > 0 &&
    collabValid;

  // Generate
  const handleGenerate = async () => {
    if (!canGenerate) {
      if (!objective) toast.error("Selecione um objetivo.");
      else if (!selectedFormatId) toast.error("Selecione um formato.");
      else if (description.trim().length <= 5) toast.error("Descreva melhor o criativo.");
      else if (currentCredits <= 0) toast.error("Sem conteúdos disponíveis.");
      else if (!collabValid) toast.error("Selecione pelo menos 2 influenciadores para collab.");
      return;
    }

    setShowResult(true);
    setIsGenerating(true);
    setResult(null);

    try {
      const { data, error } = await supabase.functions.invoke("generate-agency-creative", {
        body: {
          brand_client_id: brandClient?.id,
          objective,
          channel_format: selectedFormatId,
          description: description.trim(),
          product_offer: productOffer.trim() || null,
          influencer_id: influencerMode !== "none" && influencerMode !== "collab" ? influencerMode : null,
          collab_mode: influencerMode === "collab",
          collab_influencer_ids: influencerMode === "collab" ? collabSelectedIds : null,
          brand_assets: brandAssets.length > 0 ? brandAssets : null,
          format_metadata: selectedFormat
            ? {
                aspect: selectedFormat.aspect,
                dimensions: selectedFormat.dimensions,
                category: selectedFormat.category,
              }
            : null,
        },
      });

      if (error) throw error;
      if (data?.error === "INSUFFICIENT_CREDITS") {
        toast.error("Sem conteúdos disponíveis para gerar criativo.");
        setShowResult(false);
        return;
      }
      if (data?.error) throw new Error(data.error);

      setResult({
        asset_id: data.asset_id,
        file_url: data.file_url,
        caption: data.caption,
        credits_remaining: data.credits_remaining,
        status: data.status || "preview",
      });
      toast.success("Criativo gerado! Aprove para consumir o crédito.");
    } catch (e: any) {
      console.error("Generation error:", e);
      toast.error(`Erro ao gerar: ${e.message || "Tente novamente"}`);
      setShowResult(false);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDownload = async () => {
    if (!result?.file_url) return;
    const { downloadFile } = await import("@/lib/downloadUtils");
    await downloadFile(result.file_url, `criativo-${objective}-${selectedFormatId}.png`);
  };

  const handleCopyCaption = () => {
    if (!result?.caption) return;
    navigator.clipboard.writeText(result.caption);
    setCaptionCopied(true);
    toast.success("Legenda copiada!");
    setTimeout(() => setCaptionCopied(false), 2000);
  };

  const handleApprove = async () => {
    if (!result?.asset_id) return;
    setIsApproving(true);
    try {
      const { data, error } = await supabase.functions.invoke("approve-agency-creative", {
        body: { asset_id: result.asset_id },
      });
      if (error) throw error;
      if (data?.error === "INSUFFICIENT_CREDITS") {
        toast.error("Sem créditos disponíveis para aprovar.");
        return;
      }
      if (data?.error) throw new Error(data.error);
      setResult((prev) => prev ? { ...prev, status: "approved", credits_remaining: data.credits_remaining } : null);
      toast.success("Criativo aprovado! 1 crédito consumido.");
    } catch (e: any) {
      console.error("Approve error:", e);
      toast.error(`Erro ao aprovar: ${e.message || "Tente novamente"}`);
    } finally {
      setIsApproving(false);
    }
  };

  const handleStartOver = () => {
    setResult(null);
    setShowResult(false);
    setSelectedFormatId("");
    setDescription("");
    setProductOffer("");
    setBrandAssets([]);
    setInfluencerMode("none");
    setCollabSelectedIds([]);
  };

  // Assistant props
  const assistantProps = {
    description,
    productOffer,
    objective: objective || "social",
    brandGuideActive: !!activeGuide,
    brandGuideRules: activeGuide?.raw_text,
    selectedFormat,
  };

  return (
    <div className="grid gap-8 lg:grid-cols-3">
      {/* Main form area */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="lg:col-span-2 space-y-6"
      >
        {/* Brand Guide Banner */}
        {activeGuide && (
          <div className="flex items-center gap-2 p-3 rounded-lg border border-primary/20 bg-primary/5">
            <BookOpen className="h-4 w-4 text-primary flex-shrink-0" />
            <span className="text-sm text-primary font-medium">
              Brand Guide detectado: regras aplicadas (v{activeGuide.version})
            </span>
          </div>
        )}

        {/* Result view */}
        <AnimatePresence mode="wait">
          {showResult ? (
            <ResultSection
              key="result"
              isGenerating={isGenerating}
              isApproving={isApproving}
              result={result}
              selectedFormat={selectedFormat}
              captionCopied={captionCopied}
              onDownload={handleDownload}
              onCopyCaption={handleCopyCaption}
              onApprove={handleApprove}
              onNavigateGallery={onNavigateGallery}
              onStartOver={handleStartOver}
            />
          ) : (
            <motion.div
              key="form"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-6"
            >
              {/* ── Section 1: Objetivo ── */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Sparkles className="h-5 w-5 text-primary" />
                    Criativo Rápido
                  </CardTitle>
                  <CardDescription>
                    Escolha o objetivo e o formato — a IA gera a peça automaticamente.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-5">
                  {/* Objective */}
                  <div className="space-y-2">
                    <Label>Objetivo *</Label>
                    <Select value={objective} onValueChange={handleObjectiveChange}>
                      <SelectTrigger>
                        <SelectValue placeholder="Selecione o objetivo" />
                      </SelectTrigger>
                      <SelectContent>
                        {(Object.entries(OBJECTIVE_LABELS) as [Objective, string][]).map(
                          ([key, label]) => (
                            <SelectItem key={key} value={key}>
                              {label}
                            </SelectItem>
                          ),
                        )}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* ── Dynamic Format Cards ── */}
                  <AnimatePresence mode="wait">
                    {objective && availableFormats.length > 0 && (
                      <motion.div
                        key={`formats-${objective}`}
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.25 }}
                        className="space-y-4 overflow-hidden"
                      >
                        <Label>Canal / Formato *</Label>

                        {/* Digital */}
                        {digitalFormats.length > 0 && (
                          <div className="space-y-2">
                            <div className="flex items-center gap-2">
                              <Monitor className="h-3.5 w-3.5 text-muted-foreground" />
                              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                                Digital
                              </span>
                            </div>
                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                              {digitalFormats.map((fmt) => (
                                <FormatCard
                                  key={fmt.id}
                                  format={fmt}
                                  selected={selectedFormatId === fmt.id}
                                  onClick={() => setSelectedFormatId(fmt.id)}
                                />
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Print */}
                        {printFormats.length > 0 && (
                          <div className="space-y-2">
                            <div className="flex items-center gap-2">
                              <Printer className="h-3.5 w-3.5 text-muted-foreground" />
                              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                                Impresso
                              </span>
                            </div>
                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                              {printFormats.map((fmt) => (
                                <FormatCard
                                  key={fmt.id}
                                  format={fmt}
                                  selected={selectedFormatId === fmt.id}
                                  onClick={() => setSelectedFormatId(fmt.id)}
                                />
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Format Preview inline */}
                        {selectedFormat && (
                          <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            className="pt-2"
                          >
                            <FormatPreviewPlaceholder format={selectedFormat} />
                          </motion.div>
                        )}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </CardContent>
              </Card>

              {/* ── Section 2: Detalhes (only after objective + format) ── */}
              <AnimatePresence>
                {objective && selectedFormatId && (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 10 }}
                    transition={{ duration: 0.2 }}
                  >
                    <Card>
                      <CardHeader className="pb-3">
                        <CardTitle className="text-base">Detalhes do Criativo</CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-5">
                        {/* Description */}
                        <div className="space-y-2">
                          <Label>Descrição *</Label>
                          <Textarea
                            placeholder="Ex: Imagem de verão com o produto em destaque, cores vibrantes, fundo de praia..."
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                            rows={4}
                            className="resize-none"
                          />
                        </div>

                        {/* Product / Offer */}
                        <div className="space-y-2">
                          <Label>Produto ou Oferta</Label>
                          <Input
                            placeholder="Ex: Promoção 30% off, Novo lançamento XYZ..."
                            value={productOffer}
                            onChange={(e) => setProductOffer(e.target.value)}
                          />
                        </div>

                        {/* Brand Assets Upload */}
                        <InternalCampaignAssetUpload
                          assets={brandAssets}
                          onAssetsChange={setBrandAssets}
                          brandClientId={brandClient?.id}
                        />

                        {/* Influencer Selector */}
                        {influencers && influencers.length > 0 && (
                          <div className="space-y-3">
                            <div className="flex items-center gap-2">
                              <User className="h-4 w-4 text-primary" />
                              <Label className="font-semibold">
                                Personalizar com influenciador
                              </Label>
                            </div>

                            <div className="space-y-1.5">
                              {/* None option */}
                              <button
                                type="button"
                                onClick={() => {
                                  setInfluencerMode("none");
                                  setCollabSelectedIds([]);
                                }}
                                className={`w-full flex items-center gap-3 p-2.5 rounded-lg border text-left transition-all ${
                                  influencerMode === "none"
                                    ? "border-primary bg-primary/5"
                                    : "border-muted hover:border-primary/40"
                                }`}
                              >
                                <div className="h-8 w-8 rounded-full bg-muted flex items-center justify-center flex-shrink-0">
                                  <User className="h-4 w-4 text-muted-foreground" />
                                </div>
                                <div className="min-w-0">
                                  <p className="text-sm font-medium">Nenhum</p>
                                  <p className="text-xs text-muted-foreground">Criativo genérico da marca</p>
                                </div>
                              </button>

                              {/* Individual influencers */}
                              {influencers.map((inf) => (
                                <button
                                  key={inf.id}
                                  type="button"
                                  onClick={() => {
                                    setInfluencerMode(inf.id);
                                    setCollabSelectedIds([]);
                                  }}
                                  className={`w-full flex items-center gap-3 p-2.5 rounded-lg border text-left transition-all ${
                                    influencerMode === inf.id
                                      ? "border-primary bg-primary/5"
                                      : "border-muted hover:border-primary/40"
                                  }`}
                                >
                                  {inf.profile_photo_url ? (
                                    <img
                                      src={inf.profile_photo_url}
                                      alt={inf.name}
                                      className="h-8 w-8 rounded-full object-cover flex-shrink-0"
                                    />
                                  ) : (
                                    <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                                      <span className="text-xs font-bold text-primary">
                                        {inf.name?.charAt(0)?.toUpperCase()}
                                      </span>
                                    </div>
                                  )}
                                  <div className="min-w-0">
                                    <p className="text-sm font-medium truncate">{inf.name}</p>
                                    {inf.handle && (
                                      <p className="text-xs text-muted-foreground truncate">
                                        {displayHandle(inf.handle)}
                                      </p>
                                    )}
                                  </div>
                                </button>
                              ))}

                              {/* Collab option */}
                              {influencers.length >= 2 && (
                                <button
                                  type="button"
                                  onClick={() => setInfluencerMode("collab")}
                                  className={`w-full flex items-center gap-3 p-2.5 rounded-lg border text-left transition-all ${
                                    influencerMode === "collab"
                                      ? "border-primary bg-primary/5"
                                      : "border-muted hover:border-primary/40"
                                  }`}
                                >
                                  <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                                    <Users className="h-4 w-4 text-primary" />
                                  </div>
                                  <div className="min-w-0">
                                    <p className="text-sm font-medium">Collab</p>
                                    <p className="text-xs text-muted-foreground">Selecionar influenciadores</p>
                                  </div>
                                </button>
                              )}
                            </div>

                            {/* Collab multi-select */}
                            {influencerMode === "collab" && (
                              <motion.div
                                initial={{ opacity: 0, height: 0 }}
                                animate={{ opacity: 1, height: "auto" }}
                                className="overflow-hidden space-y-2 pt-1 pl-4 border-l-2 border-primary/20"
                              >
                                <p className="text-xs text-muted-foreground">
                                  Selecione os influenciadores que aparecerão juntos:
                                </p>
                                <div className="space-y-1.5">
                                  {influencers.map((inf) => {
                                    const isSelected = collabSelectedIds.includes(inf.id);
                                    return (
                                      <button
                                        key={inf.id}
                                        type="button"
                                        onClick={() =>
                                          setCollabSelectedIds((prev) =>
                                            isSelected
                                              ? prev.filter((id) => id !== inf.id)
                                              : [...prev, inf.id],
                                          )
                                        }
                                        className={`w-full flex items-center gap-3 p-2.5 rounded-lg border text-left transition-all ${
                                          isSelected
                                            ? "border-primary bg-primary/5"
                                            : "border-muted hover:border-primary/40"
                                        }`}
                                      >
                                        <div
                                          className={`w-5 h-5 rounded flex items-center justify-center flex-shrink-0 border-2 transition-colors ${
                                            isSelected
                                              ? "bg-primary border-primary"
                                              : "border-muted-foreground/30"
                                          }`}
                                        >
                                          {isSelected && (
                                            <Check className="h-3 w-3 text-primary-foreground" />
                                          )}
                                        </div>
                                        {inf.profile_photo_url ? (
                                          <img
                                            src={inf.profile_photo_url}
                                            alt={inf.name}
                                            className="h-7 w-7 rounded-full object-cover flex-shrink-0"
                                          />
                                        ) : (
                                          <div className="h-7 w-7 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                                            <span className="text-[10px] font-bold text-primary">
                                              {inf.name?.charAt(0)?.toUpperCase()}
                                            </span>
                                          </div>
                                        )}
                                        <div className="min-w-0">
                                          <p className="text-sm font-medium truncate">
                                            {inf.name}
                                          </p>
                                          {inf.handle && (
                                            <p className="text-xs text-muted-foreground truncate">
                                              {displayHandle(inf.handle)}
                                            </p>
                                          )}
                                        </div>
                                      </button>
                                    );
                                  })}
                                </div>
                                {collabSelectedIds.length < 2 && (
                                  <p className="text-xs text-amber-600">
                                    Selecione pelo menos 2 influenciadores para collab.
                                  </p>
                                )}
                              </motion.div>
                            )}

                            {influencerMode !== "collab" && (
                              <p className="text-xs text-muted-foreground">
                                {influencerMode === "none"
                                  ? "O criativo seguirá apenas a identidade da marca."
                                  : "O criativo terá a identidade visual e tom de voz do influenciador."}
                              </p>
                            )}
                          </div>
                        )}

                        {/* Credit warning */}
                        {currentCredits <= 0 && (
                          <div className="flex items-center gap-2 text-sm text-destructive p-3 bg-destructive/10 rounded-lg">
                            <AlertCircle className="h-4 w-4 flex-shrink-0" />
                            Sem conteúdos disponíveis. Contate o suporte para recarregar.
                          </div>
                        )}

                        {/* Generate */}
                        <Button
                          className="w-full"
                          size="lg"
                          onClick={handleGenerate}
                          disabled={!canGenerate || isGenerating}
                        >
                          <Sparkles className="h-4 w-4 mr-2" />
                          Gerar Pré-visualização
                        </Button>
                      </CardContent>
                    </Card>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>

      {/* Desktop Sidebar */}
      <div className="hidden lg:block">
        <CreativeAssistantSidebar {...assistantProps} />
      </div>

      {/* Mobile Floating Button + Drawer */}
      <MobileAssistantDrawer {...assistantProps} />
    </div>
  );
}

/* ── Result Section ── */
function ResultSection({
  isGenerating,
  isApproving,
  result,
  selectedFormat,
  captionCopied,
  onDownload,
  onCopyCaption,
  onApprove,
  onNavigateGallery,
  onStartOver,
}: {
  isGenerating: boolean;
  isApproving: boolean;
  result: { asset_id: string; file_url: string; caption: string; credits_remaining: number; status: string } | null;
  selectedFormat: FormatOption | null;
  captionCopied: boolean;
  onDownload: () => void;
  onCopyCaption: () => void;
  onApprove: () => void;
  onNavigateGallery?: () => void;
  onStartOver: () => void;
}) {
  const isPreview = result?.status === "preview";

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
    >
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ImageIcon className="h-5 w-5" />
            {isPreview ? "Pré-visualização" : "Aprovado ✓"}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isGenerating ? (
            <div className="flex flex-col items-center justify-center py-16 gap-4">
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ repeat: Infinity, duration: 2, ease: "linear" }}
              >
                <Sparkles className="h-12 w-12 text-primary" />
              </motion.div>
              <div className="text-center">
                <p className="text-sm font-medium">Criando seu material...</p>
                <p className="text-xs text-muted-foreground mt-1">
                  Isso pode levar alguns segundos.
                </p>
              </div>
            </div>
          ) : result ? (
            <div className="space-y-4">
              {/* Image preview — always visible */}
              <div
                className="rounded-xl overflow-hidden border bg-muted mx-auto"
                style={{
                  maxWidth: selectedFormat ? getPreviewMaxWidth(selectedFormat.aspect) : "400px",
                }}
              >
                <img
                  src={result.file_url}
                  alt="Criativo gerado"
                  className="w-full h-auto object-contain"
                  style={{
                    aspectRatio: selectedFormat ? getAspectCss(selectedFormat.aspect) : undefined,
                    objectFit: "cover",
                  }}
                />
              </div>

              {/* Caption — only visible AFTER approval */}
              {!isPreview && result.caption && (
                <div className="p-3 bg-muted/50 rounded-lg">
                  <p className="text-xs font-medium text-muted-foreground mb-1">
                    Legenda sugerida
                  </p>
                  <p className="text-sm whitespace-pre-wrap">{result.caption}</p>
                </div>
              )}

              {/* Approve button (only for preview) */}
              {isPreview && (
                <>
                  <Button
                    className="w-full"
                    size="lg"
                    onClick={onApprove}
                    disabled={isApproving}
                  >
                    {isApproving ? (
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    ) : (
                      <Check className="h-4 w-4 mr-2" />
                    )}
                    Aprovar (consume 1 crédito)
                  </Button>
                  <p className="text-xs text-muted-foreground text-center">
                    Aprove para consumir o crédito e liberar o download.
                  </p>
                </>
              )}

              {/* Download + Copy — only AFTER approval */}
              {!isPreview && (
                <>
                  <div className="flex gap-2">
                    <Button variant="outline" className="flex-1" onClick={onDownload}>
                      <Download className="h-4 w-4 mr-2" />
                      Baixar Imagem
                    </Button>
                    {result.caption && (
                      <Button variant="outline" className="flex-1" onClick={onCopyCaption}>
                        {captionCopied ? (
                          <Check className="h-4 w-4 mr-2" />
                        ) : (
                          <Copy className="h-4 w-4 mr-2" />
                        )}
                        Copiar Legenda
                      </Button>
                    )}
                  </div>

                  {onNavigateGallery && (
                    <Button
                      variant="ghost"
                      className="w-full text-primary"
                      onClick={onNavigateGallery}
                    >
                      <ExternalLink className="h-4 w-4 mr-2" />
                      Ver na Galeria
                    </Button>
                  )}

                  <p className="text-xs text-muted-foreground text-center">
                    {`Salvo na Galeria • ${result.credits_remaining} conteúdo${result.credits_remaining !== 1 ? "s" : ""} restante${result.credits_remaining !== 1 ? "s" : ""}`}
                  </p>
                </>
              )}

              <Button variant="outline" className="w-full" onClick={onStartOver}>
                Criar Novo Criativo
              </Button>
            </div>
          ) : null}
        </CardContent>
      </Card>
    </motion.div>
  );
}

/* ── Format Card ── */
function FormatCard({
  format,
  selected,
  onClick,
}: {
  format: FormatOption;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={`p-3 rounded-lg border-2 text-left transition-all hover:shadow-sm ${
        selected
          ? "border-primary bg-primary/5 shadow-sm"
          : "border-muted hover:border-primary/40"
      }`}
    >
      <p className="font-medium text-sm">{format.label}</p>
      <p className="text-xs text-muted-foreground mt-0.5">{format.dimensions}</p>
      <div className="flex items-center gap-1.5 mt-1.5">
        <Badge variant="outline" className="text-[10px] px-1.5 py-0">
          {format.aspect}
        </Badge>
        {format.category === "impresso" && (
          <Badge variant="secondary" className="text-[10px] px-1.5 py-0 gap-0.5">
            <Printer className="h-2.5 w-2.5" />
            Print
          </Badge>
        )}
      </div>
    </button>
  );
}
