import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Loader2, Film, Sparkles, Wand2 } from "lucide-react";
import { useGenerateCinematicVideo } from "@/hooks/useCinematicVideoGeneration";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface GenerateCinematicVideoModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  campaignId: string;
  campaignName?: string;
  influencerId?: string;
  referenceImageUrl?: string;
  sourceAssetId?: string;
}

export function GenerateCinematicVideoModal({
  open,
  onOpenChange,
  campaignId,
  campaignName,
  influencerId,
  referenceImageUrl,
  sourceAssetId,
}: GenerateCinematicVideoModalProps) {
  const [prompt, setPrompt] = useState("");
  const [duration, setDuration] = useState<"4" | "6" | "8">("8");
  const [aspectRatio, setAspectRatio] = useState<"9:16" | "16:9" | "1:1">("9:16");
  const [variations, setVariations] = useState<"1" | "2" | "3">("1");
  const [isSuggesting, setIsSuggesting] = useState(false);
  const [hasSuggested, setHasSuggested] = useState(false);

  const generateMutation = useGenerateCinematicVideo();

  // Auto-suggest prompt when modal opens with a reference image
  useEffect(() => {
    if (open && referenceImageUrl && !hasSuggested && !prompt) {
      suggestPrompt();
    }
    if (!open) {
      setHasSuggested(false);
      setPrompt("");
    }
  }, [open, referenceImageUrl]);

  const suggestPrompt = async () => {
    if (!referenceImageUrl) return;
    setIsSuggesting(true);
    try {
      const { data, error } = await supabase.functions.invoke("suggest-video-prompt", {
        body: { image_url: referenceImageUrl },
      });

      if (error) throw error;
      if (data?.prompt) {
        setPrompt(data.prompt);
        setHasSuggested(true);
      }
    } catch (err) {
      console.error("Erro ao sugerir prompt:", err);
      toast.error("Não foi possível sugerir o prompt automaticamente");
    } finally {
      setIsSuggesting(false);
    }
  };

  const handleGenerate = async () => {
    if (!prompt || prompt.trim().length < 10) return;

    await generateMutation.mutateAsync({
      campaign_id: campaignId,
      prompt: prompt.trim(),
      reference_image_url: referenceImageUrl || undefined,
      duration_seconds_target: parseInt(duration) as 4 | 6 | 8,
      aspect_ratio: aspectRatio,
      n_variations: parseInt(variations) as 1 | 2 | 3,
      influencer_id: influencerId,
      source_asset_id: sourceAssetId,
    });

    onOpenChange(false);
    setPrompt("");
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-primary" />
            Gerar Vídeo Cinematográfico
          </DialogTitle>
          <DialogDescription>
            Motor VEO3 — Gera vídeo a partir da arte da campanha
            {campaignName && (
              <Badge variant="outline" className="ml-2 text-xs">
                {campaignName}
              </Badge>
            )}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 mt-2">
          {/* Reference image preview */}
          {referenceImageUrl && (
            <div className="space-y-2">
              <Label>Imagem de referência</Label>
              <div className="rounded-lg overflow-hidden border bg-muted">
                <img 
                  src={referenceImageUrl} 
                  alt="Referência" 
                  className="w-full h-32 object-cover"
                />
              </div>
            </div>
          )}

          {/* Prompt */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="cinematic-prompt">Prompt cinematográfico *</Label>
              {referenceImageUrl && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={suggestPrompt}
                  disabled={isSuggesting}
                  className="h-7 text-xs gap-1 text-muted-foreground hover:text-primary"
                >
                  {isSuggesting ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <Wand2 className="h-3 w-3" />
                  )}
                  {isSuggesting ? "Analisando imagem..." : "Sugerir com IA"}
                </Button>
              )}
            </div>
            <div className="relative">
              <Textarea
                id="cinematic-prompt"
                placeholder={isSuggesting ? "A IA está analisando a imagem..." : "Ex: Cinematic shot with dramatic lighting, camera slowly zooming in..."}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                rows={4}
                className="resize-none"
                disabled={isSuggesting}
              />
              {isSuggesting && (
                <div className="absolute inset-0 flex items-center justify-center bg-background/50 rounded-md">
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Analisando imagem com IA...
                  </div>
                </div>
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              {hasSuggested 
                ? "✨ Prompt sugerido pela IA. Edite como quiser antes de gerar."
                : "Mínimo 10 caracteres. Descreva o movimento e estilo do vídeo."}
            </p>
          </div>

          {/* Duration + Aspect Ratio + Variations */}
          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-2">
              <Label>Duração</Label>
              <Select value={duration} onValueChange={(v) => setDuration(v as any)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="4">4 seg</SelectItem>
                  <SelectItem value="6">6 seg</SelectItem>
                  <SelectItem value="8">8 seg</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Formato</Label>
              <Select value={aspectRatio} onValueChange={(v) => setAspectRatio(v as any)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="9:16">9:16 (Vertical)</SelectItem>
                  <SelectItem value="16:9">16:9 (Horizontal)</SelectItem>
                  <SelectItem value="1:1">1:1 (Quadrado)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Variações</Label>
              <Select value={variations} onValueChange={(v) => setVariations(v as any)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="1">1 vídeo</SelectItem>
                  <SelectItem value="2">2 vídeos</SelectItem>
                  <SelectItem value="3">3 vídeos</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Engine badge */}
          <div className="flex items-center gap-2 p-3 bg-muted rounded-lg">
            <Film className="h-4 w-4 text-muted-foreground" />
            <span className="text-sm text-muted-foreground">Motor:</span>
            <Badge variant="secondary" className="text-xs">VEO3 — Cinematic Engine</Badge>
          </div>

          {/* Generate Button */}
          <Button
            onClick={handleGenerate}
            disabled={generateMutation.isPending || !prompt || prompt.trim().length < 10 || isSuggesting}
            className="w-full gap-2"
          >
            {generateMutation.isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Enviando para geração...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                Gerar Vídeo Cinematográfico
              </>
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
