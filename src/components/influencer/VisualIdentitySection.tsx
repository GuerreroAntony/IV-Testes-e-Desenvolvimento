import { useState, useRef, useEffect, useCallback } from "react";
import { AlertCircle, CheckCircle, Image as ImageIcon, Loader2, Sparkles, RefreshCw, Trash2, Download, ZoomIn, Upload, Wand2, XCircle } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { getAdminSessionToken } from "@/lib/adminSession";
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
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

// LEGACY BRUNO LOVES MODE: Exactly 6 variations + 1 anchor = 7 images
const TOTAL_VARIATIONS = 6; // Must match backend CONFIG.TOTAL_VARIATIONS
const MIN_IMAGES = 7; // anchor + 6 variations
const MAX_IMAGES = 7; // Fixed count for Bruno Loves mode
const GENERATION_TIMEOUT_MS = 180_000; // 3 minutes (increased for 6 variations)

// Identity image can be a string URL or an object with url and similarity_score
type IdentityImage = string | { url: string; similarity_score?: number };

interface VisualIdentitySectionProps {
  influencerId: string;
  influencerName: string;
  identityImages: IdentityImage[];
  identityPackStatus?: string;
  identityReferenceUrl?: string | null;
  onUpdate: () => void;
}

// Helper to extract URL from identity image
const getImageUrl = (img: IdentityImage): string => {
  return typeof img === 'string' ? img : img.url;
};

// Helper to extract similarity score from identity image
const getSimilarityScore = (img: IdentityImage): number | undefined => {
  return typeof img === 'string' ? undefined : img.similarity_score;
};

export function VisualIdentitySection({
  influencerId,
  influencerName,
  identityImages = [],
  identityPackStatus,
  identityReferenceUrl,
  onUpdate,
}: VisualIdentitySectionProps) {
  // === SEPARATE STATES (Task A) ===
  const [isUploadingAnchor, setIsUploadingAnchor] = useState(false);
  const [isGeneratingIdentity, setIsGeneratingIdentity] = useState(false);
  const [regenerateDialogOpen, setRegenerateDialogOpen] = useState(false);
  const [selectedImage, setSelectedImage] = useState<{ url: string; index: number; score?: number } | null>(null);
  const [generationProgress, setGenerationProgress] = useState<number>(0); // Track variations generated
  const [previousImageCount, setPreviousImageCount] = useState<number>(0);
  const [recoveryAttempted, setRecoveryAttempted] = useState(false); // Prevent duplicate recovery toasts
  const [initialImageCount] = useState(identityImages.length); // Capture initial count on mount
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const generationTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const generationStartTimeRef = useRef<number | null>(null);
  const progressPollingRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const imageCount = identityImages.length;
  const isComplete = imageCount >= MIN_IMAGES;
  
  // Backend status from DB - might be stuck
  const dbStatusIsGenerating = identityPackStatus === "Generating";
  
  // === PROGRESS TRACKING: Update progress when identity_images changes ===
  useEffect(() => {
    if ((isGeneratingIdentity || dbStatusIsGenerating) && imageCount > previousImageCount) {
      // New image was added - update progress
      setGenerationProgress(Math.max(0, imageCount - 1)); // -1 because first is anchor
      setPreviousImageCount(imageCount);
      console.log(`[VisualIdentity] Progress update: ${imageCount - 1}/${TOTAL_VARIATIONS} variations`);
    }
  }, [imageCount, isGeneratingIdentity, dbStatusIsGenerating, previousImageCount]);
  
  // === POLLING FOR PROGRESS during generation ===
  useEffect(() => {
    if (isGeneratingIdentity || dbStatusIsGenerating) {
      // Start polling for updates
      progressPollingRef.current = setInterval(() => {
        onUpdate(); // Refresh data to get latest identity_images
      }, 3000); // Poll every 3 seconds
      
      return () => {
        if (progressPollingRef.current) {
          clearInterval(progressPollingRef.current);
          progressPollingRef.current = null;
        }
      };
    } else {
      // Reset progress when not generating
      setGenerationProgress(0);
      setPreviousImageCount(0);
      if (progressPollingRef.current) {
        clearInterval(progressPollingRef.current);
        progressPollingRef.current = null;
      }
    }
  }, [isGeneratingIdentity, dbStatusIsGenerating, onUpdate]);

  // === SMART WATCHDOG: Preserve partial progress when resetting stuck state ===
  useEffect(() => {
    // If DB says "Generating" but we just mounted (no local generation in progress),
    // it MIGHT be a stuck state - but we need to verify it's actually stuck
    if (dbStatusIsGenerating && !isGeneratingIdentity && !recoveryAttempted) {
      console.warn('[VisualIdentity] Detected "Generating" status on mount - monitoring for activity...');
      
      // IMPORTANT: Don't reset immediately! Wait and check if progress is being made
      // If imageCount increases during wait period, generation is ACTIVE - don't interfere
      const STUCK_DETECTION_DELAY = 60_000; // Wait 60 seconds before assuming stuck
      
      const stuckTimeout = setTimeout(async () => {
        // Re-check: if imageCount changed, generation is active - don't reset!
        if (imageCount > initialImageCount) {
          console.log(`[VisualIdentity] Generation is ACTIVE (images: ${initialImageCount} → ${imageCount}). Not resetting.`);
          return;
        }
        
        // Also check if status already changed (completed successfully)
        if (!dbStatusIsGenerating) {
          console.log('[VisualIdentity] Status already changed. No reset needed.');
          return;
        }
        
        setRecoveryAttempted(true);
        
        // SMART RECOVERY: Check how many images exist and set appropriate status
        const MIN_USABLE_VARIATIONS = 3;
        const MIN_REQUIRED_VARIATIONS = 5;
        const variationsCount = Math.max(0, imageCount - 1); // Subtract anchor
        
        let targetStatus: string;
        let toastMessage: string;
        
        if (variationsCount >= MIN_REQUIRED_VARIATIONS) {
          targetStatus = "Ready";
          toastMessage = `Identity pack completo! ${variationsCount} variações disponíveis.`;
        } else if (variationsCount >= MIN_USABLE_VARIATIONS) {
          targetStatus = "Usable";
          toastMessage = `Progresso preservado: ${variationsCount} variações. Content Factory pode operar.`;
        } else {
          targetStatus = "Failed";
          toastMessage = variationsCount > 0 
            ? `Geração interrompida com ${variationsCount} variações. Tente novamente para completar.`
            : "Estado de geração resetado. Você pode tentar novamente.";
        }
        
        console.log(`[VisualIdentity] Smart recovery after 60s: ${variationsCount} variations → status="${targetStatus}"`);
        
        try {
          const sessionToken = getAdminSessionToken();
          await supabase.functions.invoke("admin-influencers", {
            body: { 
              action: "update",
              sessionToken,
              influencerId,
              updates: { identity_pack_status: targetStatus }
            },
          });
          
          if (targetStatus === "Ready" || targetStatus === "Usable") {
            toast.success(toastMessage);
          } else {
            toast.info(toastMessage);
          }
          onUpdate();
        } catch (e) {
          console.error('[VisualIdentity] Failed to reset stuck status:', e);
        }
      }, STUCK_DETECTION_DELAY);
      
      return () => clearTimeout(stuckTimeout);
    }
  }, [dbStatusIsGenerating, isGeneratingIdentity, influencerId, onUpdate, imageCount, initialImageCount, recoveryAttempted]);

  // === CLEANUP TIMEOUT ON UNMOUNT ===
  useEffect(() => {
    return () => {
      if (generationTimeoutRef.current) {
        clearTimeout(generationTimeoutRef.current);
      }
    };
  }, []);

  // === TIMEOUT WATCHDOG FUNCTION ===
  const startGenerationTimeout = useCallback(() => {
    // Clear any existing timeout
    if (generationTimeoutRef.current) {
      clearTimeout(generationTimeoutRef.current);
    }
    
    generationStartTimeRef.current = Date.now();
    
    generationTimeoutRef.current = setTimeout(() => {
      console.warn('[VisualIdentity] Generation timeout reached');
      setIsGeneratingIdentity(false);
      toast.warning("Geração demorou mais que o esperado. Você pode tentar novamente.");
      onUpdate();
    }, GENERATION_TIMEOUT_MS);
    
    console.log('[VisualIdentity] Watchdog started:', GENERATION_TIMEOUT_MS, 'ms');
  }, [onUpdate]);

  const clearGenerationTimeout = useCallback(() => {
    if (generationTimeoutRef.current) {
      clearTimeout(generationTimeoutRef.current);
      generationTimeoutRef.current = null;
    }
    generationStartTimeRef.current = null;
  }, []);

  // === DOWNLOAD HANDLER ===
  const handleDownload = async (url: string, index: number) => {
    const { downloadFile } = await import("@/lib/downloadUtils");
    await downloadFile(url, `${influencerName.replace(/\s+/g, '_')}_identity_${index + 1}.png`);
    toast.success("Download iniciado");
  };

  // === ANCHOR BUTTON CLICK - ALWAYS WORKS (Task D) ===
  const handleAnchorButtonClick = () => {
    console.log('[anchor] click');
    if (fileInputRef.current) {
      fileInputRef.current.click();
    } else {
      console.error('[anchor] fileInputRef is null');
    }
  };

  // === FILE SELECTION HANDLER ===
  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      console.log('[anchor] selected', file.name);
      if (!file.type.startsWith('image/')) {
        toast.error("Por favor, selecione uma imagem");
        return;
      }
      if (file.size > 10 * 1024 * 1024) {
        toast.error("Arquivo muito grande (máx 10MB)");
        return;
      }
      handleUploadAnchor(file);
    }
    // Reset input to allow selecting the same file again
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  // === UPLOAD ANCHOR PHOTO ===
  const handleUploadAnchor = async (file: File) => {
    // Only block if already uploading (NOT if generating identity)
    if (isUploadingAnchor) {
      console.warn('[anchor] Already uploading, ignoring');
      return;
    }
    
    setIsUploadingAnchor(true);
    console.log('[anchor] uploading');

    try {
      toast.info("Fazendo upload da foto âncora...");

      // Upload to storage
      const timestamp = Date.now();
      const ext = file.name.split('.').pop() || 'jpg';
      const fileName = `influencers/${influencerId}/anchor-${timestamp}.${ext}`;
      
      const { error: uploadError } = await supabase.storage
        .from("visual-assets")
        .upload(fileName, file, {
          contentType: file.type,
          upsert: true
        });

      if (uploadError) throw uploadError;

      const { data: publicUrlData } = supabase.storage
        .from("visual-assets")
        .getPublicUrl(fileName);

      const anchorUrl = publicUrlData.publicUrl;
      console.log('[anchor] uploaded', anchorUrl);

      // Immediately update the UI with new anchor
      onUpdate();
      
      toast.success("Foto âncora enviada! Iniciando geração de variações...");

      // Now trigger identity generation (separate state)
      setIsUploadingAnchor(false);
      await handleGenerateIdentityInternal(true, true, anchorUrl);
      
    } catch (error) {
      console.error("[anchor] Error:", error);
      toast.error(error instanceof Error ? error.message : "Erro ao fazer upload");
      setIsUploadingAnchor(false);
      onUpdate();
    }
  };

  // === INTERNAL GENERATION FUNCTION WITH TIMEOUT ===
  const handleGenerateIdentityInternal = async (
    regenerate: boolean, 
    useUploadedAnchor: boolean, 
    uploadedAnchorUrl?: string
  ) => {
    if (isGeneratingIdentity) {
      console.warn('[identity] Already generating, ignoring');
      return;
    }
    
    setIsGeneratingIdentity(true);
    setRegenerateDialogOpen(false);
    startGenerationTimeout();
    
    console.log('[identity] start job', { regenerate, useUploadedAnchor, uploadedAnchorUrl });

    try {
      toast.info(
        regenerate
          ? "Regenerando identidade visual... Isso pode levar alguns minutos."
          : "Gerando identidade visual... Isso pode levar alguns minutos."
      );

      const body: Record<string, unknown> = { 
        influencerId, 
        regenerate, 
        useUploadedAnchor 
      };
      
      if (uploadedAnchorUrl) {
        body.uploadedAnchorUrl = uploadedAnchorUrl;
      }

      const { data, error } = await supabase.functions.invoke("build-identity-pack", { body });

      // Clear timeout on completion
      clearGenerationTimeout();

      if (error) throw error;
      
      // Handle specific error codes from backend
      if (data?.code === 'NO_ANCHOR_DEFINED') {
        toast.error("Âncora não definida. Faça upload de uma foto âncora primeiro.");
        console.error('[identity] NO_ANCHOR_DEFINED - user must upload anchor');
        return;
      }
      
      if (data?.error) throw new Error(data.error);

      if (data?.existing && !regenerate) {
        toast.info("Identidade visual já existe");
      } else {
        const anchorInfo = data?.anchor_source === 'existing_protected' 
          ? '(âncora preservada)' 
          : data?.anchor_source === 'uploaded' 
            ? '(nova âncora)' 
            : '';
        toast.success(
          `Identidade visual ${regenerate ? "regenerada" : "gerada"} com sucesso! ${data?.total_images || 0} imagens criadas. ${anchorInfo}`
        );
      }

      console.log('[identity] complete', data);
      onUpdate();
    } catch (error) {
      console.error("[identity] Error:", error);
      const errorMessage = error instanceof Error ? error.message : "Erro ao gerar identidade visual";
      // Check for anchor-related errors
      if (errorMessage.includes('Âncora') || errorMessage.includes('anchor')) {
        toast.error("Falha na geração. Sua foto âncora foi mantida. Você pode tentar novamente.");
      } else {
        toast.error(errorMessage);
      }
      clearGenerationTimeout();
      onUpdate();
    } finally {
      setIsGeneratingIdentity(false);
    }
  };

  // === PUBLIC GENERATE HANDLER (for buttons) ===
  const handleGenerateIdentity = (regenerate = false) => {
    handleGenerateIdentityInternal(regenerate, false);
  };

  // === CANCEL GENERATION (manual reset) ===
  const handleCancelGeneration = async () => {
    console.log('[identity] Manual cancel requested');
    clearGenerationTimeout();
    setIsGeneratingIdentity(false);
    
    try {
      const sessionToken = getAdminSessionToken();
      await supabase.functions.invoke("admin-influencers", {
        body: { 
          action: "update",
          sessionToken,
          influencerId,
          updates: { identity_pack_status: "Cancelled" }
        },
      });
      toast.info("Geração cancelada. Você pode tentar novamente.");
      onUpdate();
    } catch (e) {
      console.error('[identity] Cancel failed:', e);
    }
  };

  // === CLEAR IMAGES HANDLER ===
  const handleClearImages = async () => {
    try {
      // Delete from storage
      for (const img of identityImages) {
        const url = getImageUrl(img);
        const visualAssetsMatch = url.split("/visual-assets/");
        if (visualAssetsMatch.length > 1) {
          await supabase.storage.from("visual-assets").remove([visualAssetsMatch[1]]);
        }
        const identityImagesMatch = url.split("/identity-images/");
        if (identityImagesMatch.length > 1) {
          await supabase.storage.from("identity-images").remove([identityImagesMatch[1]]);
        }
      }

      const sessionToken = getAdminSessionToken();
      const { error } = await supabase.functions.invoke("admin-influencers", {
        body: { 
          action: "update",
          sessionToken,
          influencerId,
          updates: {
            identity_images: [],
            identity_pack_status: "None",
            identity_reference_url: null,
            anchor_face_url: null
          }
        },
      });

      if (error) throw error;

      toast.success("Identidade visual removida");
      onUpdate();
    } catch (error) {
      console.error("Error clearing images:", error);
      toast.error("Erro ao limpar imagens");
    }
  };

  // === COMPUTED: Is anything loading? ===
  const isAnyLoading = isUploadingAnchor || isGeneratingIdentity || dbStatusIsGenerating;
  // Anchor button only blocked during upload, NOT during generation
  const isAnchorButtonDisabled = isUploadingAnchor;

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <ImageIcon className="h-5 w-5" />
              Identidade Visual
            </CardTitle>
            <CardDescription>
              Imagens de referência geradas por IA para manter consistência visual
            </CardDescription>
          </div>
          <div className="flex items-center gap-2">
            {(isGeneratingIdentity || dbStatusIsGenerating) ? (
              <div className="flex items-center gap-2">
                <Badge variant="outline" className="bg-yellow-500/10 text-yellow-600 border-yellow-500/30 min-w-[140px] justify-center">
                  <Loader2 className="h-3 w-3 mr-1.5 animate-spin" />
                  {generationProgress === 0 ? (
                    "Preparando..."
                  ) : (
                    `Variação ${generationProgress}/${TOTAL_VARIATIONS}`
                  )}
                </Badge>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleCancelGeneration}
                  className="h-6 px-2 text-xs text-muted-foreground hover:text-destructive"
                >
                  <XCircle className="h-3 w-3 mr-1" />
                  Cancelar
                </Button>
              </div>
            ) : isComplete ? (
              <Badge variant="outline" className="bg-green-500/10 text-green-600 border-green-500/30">
                <CheckCircle className="h-3 w-3 mr-1" />
                Completa ({imageCount}/{MAX_IMAGES})
              </Badge>
            ) : (
              <Badge variant="outline" className="bg-yellow-500/10 text-yellow-600 border-yellow-500/30">
                <AlertCircle className="h-3 w-3 mr-1" />
                Pendente
              </Badge>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4" style={{ position: 'relative', zIndex: 1 }}>
        {/* Hidden file input - ALWAYS ACCESSIBLE */}
        <input
          type="file"
          ref={fileInputRef}
          onChange={handleFileSelect}
          accept="image/*"
          style={{ display: 'none' }}
          tabIndex={-1}
          aria-hidden="true"
        />

        {/* Info about AI generation */}
        <Alert className="bg-primary/5 border-primary/20">
          <Sparkles className="h-4 w-4 text-primary" />
          <AlertDescription>
            <strong>Identidade visual consistente</strong> — Você pode fazer upload de uma foto real como âncora 
            ou deixar a IA criar uma pessoa digital do zero. A IA gera exatamente {TOTAL_VARIATIONS} variações 
            da mesma pessoa com diferentes ângulos e expressões (padrão Bruno Loves).
          </AlertDescription>
        </Alert>

        {/* Progress bar during generation */}
        {(isGeneratingIdentity || dbStatusIsGenerating) && (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">
                Gerando variações da identidade...
              </span>
              <span className="font-medium">
                {Math.max(0, imageCount - 1)}/{TOTAL_VARIATIONS}
              </span>
            </div>
            <div className="w-full h-2 bg-muted rounded-full overflow-hidden">
              <div 
                className="h-full bg-primary transition-all duration-500 ease-out"
                style={{ width: `${Math.min(100, ((imageCount - 1) / TOTAL_VARIATIONS) * 100)}%` }}
              />
            </div>
          </div>
        )}

        {/* Image Grid */}
        {imageCount > 0 ? (
          <div className="grid grid-cols-4 md:grid-cols-8 gap-3">
            {/* Show existing images */}
            {identityImages.map((img, index) => {
              const url = getImageUrl(img);
              const score = getSimilarityScore(img);
              const isNew = (isGeneratingIdentity || dbStatusIsGenerating) && index === imageCount - 1 && index > 0;
              
              return (
                <div 
                  key={index} 
                  className={cn(
                    "relative aspect-square rounded-lg overflow-hidden border-2 group cursor-pointer transition-all",
                    isNew ? "border-primary ring-2 ring-primary/30 animate-pulse" : "border-border"
                  )}
                  onClick={() => setSelectedImage({ url, index, score })}
                >
                  <img
                    src={url}
                    alt={`Identidade ${index + 1}`}
                    className="w-full h-full object-cover transition-transform group-hover:scale-105"
                  />
                  {/* Hover overlay with actions */}
                  <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2 pointer-events-none">
                    <Button
                      size="icon"
                      variant="secondary"
                      className="h-8 w-8 pointer-events-auto"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedImage({ url, index, score });
                      }}
                    >
                      <ZoomIn className="h-4 w-4" />
                    </Button>
                    <Button
                      size="icon"
                      variant="secondary"
                      className="h-8 w-8 pointer-events-auto"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDownload(url, index);
                      }}
                    >
                      <Download className="h-4 w-4" />
                    </Button>
                  </div>
                  {/* Index badge */}
                  <div className="absolute bottom-1 left-1 bg-background/80 rounded px-1.5 py-0.5 text-xs font-mono">
                    {index + 1}
                  </div>
                  {/* Anchor badge */}
                  {index === 0 && (
                    <div className="absolute top-1 right-1 bg-primary/90 text-primary-foreground rounded px-1.5 py-0.5 text-[10px] font-medium">
                      ÂNCORA
                    </div>
                  )}
                  {/* Similarity score badge */}
                  {index > 0 && score !== undefined && (
                    <div 
                      className={cn(
                        "absolute top-1 right-1 rounded px-1.5 py-0.5 text-[10px] font-mono font-medium",
                        score >= 0.85 ? "bg-green-500/90 text-white" :
                        score >= 0.75 ? "bg-yellow-500/90 text-white" :
                        "bg-red-500/90 text-white"
                      )}
                    >
                      {(score * 100).toFixed(0)}%
                    </div>
                  )}
                </div>
              );
            })}
            
            {/* Placeholder slots for pending variations during generation */}
            {(isGeneratingIdentity || dbStatusIsGenerating) && imageCount > 0 && imageCount < 8 && (
              <>
                {Array.from({ length: 8 - imageCount }).map((_, i) => (
                  <div 
                    key={`placeholder-${i}`}
                    className="relative aspect-square rounded-lg overflow-hidden border-2 border-dashed border-muted-foreground/30 bg-muted/20 flex items-center justify-center"
                  >
                    {i === 0 ? (
                      // First placeholder shows spinner (currently generating)
                      <div className="flex flex-col items-center gap-1">
                        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground/50" />
                        <span className="text-[10px] text-muted-foreground">Gerando...</span>
                      </div>
                    ) : (
                      // Other placeholders show pending state
                      <div className="text-muted-foreground/30 text-xs font-mono">
                        {imageCount + i + 1}
                      </div>
                    )}
                  </div>
                ))}
              </>
            )}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-12 px-4 border-2 border-dashed border-muted-foreground/30 rounded-lg bg-muted/30">
            <ImageIcon className="h-12 w-12 text-muted-foreground/50 mb-4" />
            <h3 className="text-lg font-semibold mb-2">
              Nenhuma identidade visual definida
            </h3>
            <p className="text-sm text-muted-foreground text-center max-w-md mb-6">
              Escolha como criar a identidade visual deste influenciador: 
              faça upload de uma foto real ou deixe a IA criar do zero.
            </p>
            <div className="flex gap-3" style={{ position: 'relative', zIndex: 20, pointerEvents: 'auto' }}>
              <Button
                type="button"
                variant="outline"
                onClick={handleAnchorButtonClick}
                disabled={isAnchorButtonDisabled}
                className="gap-2"
                size="lg"
                style={{ position: 'relative', zIndex: 21, pointerEvents: 'auto' }}
              >
                {isUploadingAnchor ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Enviando...
                  </>
                ) : (
                  <>
                    <Upload className="h-4 w-4" />
                    Upload de Foto Âncora
                  </>
                )}
              </Button>
              <Button
                type="button"
                onClick={() => handleGenerateIdentity(false)}
                disabled={isGeneratingIdentity || dbStatusIsGenerating}
                className="gap-2"
                size="lg"
              >
                {(isGeneratingIdentity || dbStatusIsGenerating) ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Gerando...
                  </>
                ) : (
                  <>
                    <Wand2 className="h-4 w-4" />
                    Gerar por IA
                  </>
                )}
              </Button>
            </div>
            <p className="text-xs text-muted-foreground mt-4 text-center max-w-sm">
              <strong>Upload:</strong> Use sua foto como âncora para as variações.<br/>
              <strong>IA:</strong> A IA cria uma pessoa digital única.
            </p>
          </div>
        )}

        {imageCount > 0 && (
          <div className="flex flex-wrap gap-2 pt-2 border-t" style={{ position: 'relative', zIndex: 20, pointerEvents: 'auto' }}>
            {/* ANCHOR BUTTON - NEVER BLOCKED BY GENERATION */}
            <Button
              type="button"
              variant="outline"
              className="gap-2"
              onClick={handleAnchorButtonClick}
              disabled={isAnchorButtonDisabled}
              style={{ position: 'relative', zIndex: 21, pointerEvents: 'auto' }}
            >
              {isUploadingAnchor ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Enviando...
                </>
              ) : (
                <>
                  <Upload className="h-4 w-4" />
                  Trocar Foto Âncora
                </>
              )}
            </Button>

            <AlertDialog open={regenerateDialogOpen} onOpenChange={setRegenerateDialogOpen}>
              <AlertDialogTrigger asChild>
                <Button 
                  type="button"
                  variant="outline" 
                  className="gap-2"
                  disabled={isGeneratingIdentity || dbStatusIsGenerating || isUploadingAnchor}
                >
                  <RefreshCw className="h-4 w-4" />
                  Regenerar Identidade
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Regenerar Identidade Visual?</AlertDialogTitle>
                  <AlertDialogDescription>
                    Isso substituirá completamente a identidade visual atual por uma nova pessoa digital.
                    <br /><br />
                    <strong className="text-destructive">Atenção:</strong> Todos os conteúdos futuros usarão 
                    a nova identidade. Conteúdos já publicados manterão a identidade anterior.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancelar</AlertDialogCancel>
                  <AlertDialogAction 
                    onClick={() => handleGenerateIdentity(true)}
                    className="bg-primary"
                  >
                    Sim, Regenerar
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>

            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button 
                  type="button"
                  variant="ghost" 
                  className="gap-2 text-destructive hover:text-destructive"
                  disabled={isAnyLoading}
                >
                  <Trash2 className="h-4 w-4" />
                  Limpar
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Remover Identidade Visual?</AlertDialogTitle>
                  <AlertDialogDescription>
                    Isso removerá todas as imagens de identidade. Você precisará gerar uma nova 
                    identidade antes de criar conteúdos visuais.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancelar</AlertDialogCancel>
                  <AlertDialogAction 
                    onClick={handleClearImages}
                    className="bg-destructive hover:bg-destructive/90"
                  >
                    Sim, Remover
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        )}

        {/* Status warning */}
        {!isComplete && imageCount === 0 && !isAnyLoading && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              <strong>Identidade visual não definida:</strong> A geração de artes visuais está 
              bloqueada. Clique em "Gerar por IA" ou faça upload de uma foto âncora.
            </AlertDescription>
          </Alert>
        )}

        {/* Image Lightbox Dialog */}
        <Dialog open={!!selectedImage} onOpenChange={(open) => !open && setSelectedImage(null)}>
          <DialogContent className="max-w-3xl">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                Imagem {selectedImage ? selectedImage.index + 1 : 0}
                {selectedImage?.index === 0 && (
                  <Badge variant="default">ÂNCORA</Badge>
                )}
                {selectedImage && selectedImage.index > 0 && selectedImage.score !== undefined && (
                  <Badge 
                    variant="outline"
                    className={cn(
                      selectedImage.score >= 0.85 ? "bg-green-500/10 text-green-600 border-green-500/30" :
                      selectedImage.score >= 0.75 ? "bg-yellow-500/10 text-yellow-600 border-yellow-500/30" :
                      "bg-red-500/10 text-red-600 border-red-500/30"
                    )}
                  >
                    Similaridade: {(selectedImage.score * 100).toFixed(0)}%
                  </Badge>
                )}
              </DialogTitle>
            </DialogHeader>
            {selectedImage && (
              <div className="space-y-4">
                <div className="relative rounded-lg overflow-hidden bg-muted">
                  <img
                    src={selectedImage.url}
                    alt={`Identidade ${selectedImage.index + 1}`}
                    className="w-full h-auto max-h-[70vh] object-contain"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <Button
                    variant="outline"
                    className="gap-2"
                    onClick={() => handleDownload(selectedImage.url, selectedImage.index)}
                  >
                    <Download className="h-4 w-4" />
                    Download
                  </Button>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
}
