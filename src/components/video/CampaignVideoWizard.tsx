import { useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Loader2, Film, Sparkles, AlertCircle, Clock, CheckCircle2, Volume2, Upload, Image as ImageIcon } from "lucide-react";
import { useGenerateVideoScript, useGenerateVideo } from "@/hooks/useVideoGeneration";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface CampaignVideoWizardProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  campaignId?: string;
  influencers: Array<{
    id: string;
    name: string;
    handle: string;
    profile_photo_url?: string | null;
    anchor_images?: any;
    identity_reference_url?: string | null;
  }>;
}

type Step = 1 | 2 | 3 | "generating" | "done" | "error";

export function CampaignVideoWizard({ open, onOpenChange, campaignId, influencers }: CampaignVideoWizardProps) {
  const [step, setStep] = useState<Step>(1);
  const [selectedInfluencerId, setSelectedInfluencerId] = useState("");
  const [targetSeconds, setTargetSeconds] = useState("30");
  const [objective, setObjective] = useState("awareness");

  // Step 2
  const [imageUrl, setImageUrl] = useState("");
  const [imagePrompt, setImagePrompt] = useState("");
  const [generatingImage, setGeneratingImage] = useState(false);

  // Step 3
  const [scriptText, setScriptText] = useState("");
  const [briefing, setBriefing] = useState("");
  const [estimatedDuration, setEstimatedDuration] = useState(0);

  const [videoResult, setVideoResult] = useState<{ videoUrl?: string; error?: string; errorCode?: string } | null>(null);

  const generateScript = useGenerateVideoScript();
  const generateVideo = useGenerateVideo();

  const selectedInfluencer = influencers.find(i => i.id === selectedInfluencerId);

  const getInfluencerAnchorUrl = () => {
    if (!selectedInfluencer) return null;
    if (selectedInfluencer.identity_reference_url) return selectedInfluencer.identity_reference_url;
    const anchors = selectedInfluencer.anchor_images as Record<string, string> | null;
    return anchors?.closeup || anchors?.medium || selectedInfluencer.profile_photo_url || null;
  };

  const handleGenerateImage = async () => {
    if (!imagePrompt.trim()) return;
    setGeneratingImage(true);
    try {
      const LOVABLE_API_KEY = (await supabase.functions.invoke("get-integration-credits", { body: { provider: "lovable" } }))?.data?.apiKey;

      // Use generate-anchor-photo or similar for image gen
      const { data, error } = await supabase.functions.invoke("generate-anchor-photo", {
        body: {
          influencer_id: selectedInfluencerId,
          custom_prompt: imagePrompt,
          save_as_anchor: false,
        },
      });
      if (error) throw error;
      if (data?.photo_url) {
        setImageUrl(data.photo_url);
        toast.success("Imagem gerada!");
      } else {
        throw new Error("Nenhuma imagem gerada");
      }
    } catch (err) {
      toast.error(`Erro ao gerar imagem: ${err instanceof Error ? err.message : "desconhecido"}`);
    } finally {
      setGeneratingImage(false);
    }
  };

  const handleUseAnchor = () => {
    const anchorUrl = getInfluencerAnchorUrl();
    if (anchorUrl) {
      setImageUrl(anchorUrl);
      toast.success("Foto âncora selecionada");
    } else {
      toast.error("Influencer sem foto âncora");
    }
  };

  const handleGenerateScript = async () => {
    try {
      const result = await generateScript.mutateAsync({
        target_seconds: parseInt(targetSeconds),
        objective,
        influencer_id: selectedInfluencerId,
        briefing: briefing || undefined,
        source_text: scriptText || undefined,
      });
      setScriptText(result.script_text);
      setEstimatedDuration(result.estimated_duration_seconds);
    } catch {
      // handled by hook
    }
  };

  const handleGenerateVideo = async () => {
    if (!imageUrl || !scriptText.trim() || !selectedInfluencerId) return;
    setStep("generating");
    try {
      const result = await generateVideo.mutateAsync({
        influencer_id: selectedInfluencerId,
        image_url: imageUrl,
        script_text: scriptText,
        source_flow: "CAMPAIGN_TO_VIDEO",
      });
      if (result.success) {
        setVideoResult({ videoUrl: result.videoUrl });
        setStep("done");
      } else {
        setVideoResult({ error: result.error, errorCode: result.errorCode });
        setStep("error");
      }
    } catch (error) {
      setVideoResult({ error: error instanceof Error ? error.message : "Erro" });
      setStep("error");
    }
  };

  const handleClose = () => {
    setStep(1);
    setScriptText("");
    setImageUrl("");
    setBriefing("");
    setVideoResult(null);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Film className="h-5 w-5 text-primary" />
            Criar Vídeo Talking Head
          </DialogTitle>
          <DialogDescription>
            Wizard para criar vídeo do zero — 3 passos
          </DialogDescription>
        </DialogHeader>

        {/* Progress */}
        {typeof step === "number" && (
          <div className="flex items-center gap-2 mb-2">
            {[1, 2, 3].map(s => (
              <div key={s} className="flex items-center gap-1">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium ${
                  s === step ? "bg-primary text-primary-foreground" :
                  s < step ? "bg-primary/20 text-primary" : "bg-muted text-muted-foreground"
                }`}>
                  {s}
                </div>
                {s < 3 && <div className={`w-8 h-0.5 ${s < step ? "bg-primary" : "bg-muted"}`} />}
              </div>
            ))}
            <span className="text-xs text-muted-foreground ml-2">
              {step === 1 ? "Definições" : step === 2 ? "Imagem" : "Script"}
            </span>
          </div>
        )}

        {/* Step 1: Definitions */}
        {step === 1 && (
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Influencer *</Label>
              <Select value={selectedInfluencerId} onValueChange={setSelectedInfluencerId}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecione o influencer" />
                </SelectTrigger>
                <SelectContent>
                  {influencers.map(inf => (
                    <SelectItem key={inf.id} value={inf.id}>
                      {inf.name} (@{inf.handle})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Duração</Label>
                <Select value={targetSeconds} onValueChange={setTargetSeconds}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="15">15s</SelectItem>
                    <SelectItem value="30">30s</SelectItem>
                    <SelectItem value="45">45s</SelectItem>
                    <SelectItem value="60">60s</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Objetivo</Label>
                <Select value={objective} onValueChange={setObjective}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="awareness">Awareness</SelectItem>
                    <SelectItem value="venda">Venda</SelectItem>
                    <SelectItem value="convite">Convite</SelectItem>
                    <SelectItem value="educacional">Educacional</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="p-3 bg-muted/50 rounded-lg text-xs text-muted-foreground">
              Formato: 1080×1920 (vertical 9:16)
            </div>

            <Button onClick={() => setStep(2)} disabled={!selectedInfluencerId} className="w-full">
              Continuar
            </Button>
          </div>
        )}

        {/* Step 2: Image */}
        {step === 2 && (
          <div className="space-y-4">
            <Label className="text-base font-medium">Imagem Âncora</Label>

            {imageUrl && (
              <div className="relative w-32 h-56 rounded-lg overflow-hidden bg-muted mx-auto">
                <img src={imageUrl} alt="Preview" className="w-full h-full object-cover" />
                <Badge className="absolute bottom-1 left-1 text-[10px] bg-black/70 border-0">Selecionada</Badge>
              </div>
            )}

            <div className="flex gap-2">
              <Button variant="outline" onClick={handleUseAnchor} className="flex-1" disabled={!getInfluencerAnchorUrl()}>
                <ImageIcon className="h-4 w-4 mr-2" />
                Usar foto âncora
              </Button>
            </div>

            <div className="space-y-2">
              <Label className="text-sm">Ou gerar por prompt</Label>
              <div className="flex gap-2">
                <Input
                  value={imagePrompt}
                  onChange={e => setImagePrompt(e.target.value)}
                  placeholder="Ex: cenário profissional, escritório moderno..."
                  className="flex-1"
                />
                <Button onClick={handleGenerateImage} disabled={generatingImage || !imagePrompt.trim()}>
                  {generatingImage ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                </Button>
              </div>
            </div>

            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setStep(1)} className="flex-1">Voltar</Button>
              <Button onClick={() => setStep(3)} disabled={!imageUrl} className="flex-1">Continuar</Button>
            </div>
          </div>
        )}

        {/* Step 3: Script */}
        {step === 3 && (
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Briefing (para geração IA)</Label>
              <Textarea
                value={briefing}
                onChange={e => setBriefing(e.target.value)}
                rows={3}
                placeholder="Descreva o que o influencer deve falar..."
              />
              <Button variant="outline" onClick={handleGenerateScript} disabled={generateScript.isPending || !briefing.trim()} className="w-full">
                {generateScript.isPending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Sparkles className="h-4 w-4 mr-2" />}
                Gerar Script por IA
              </Button>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Script do vídeo</Label>
                {scriptText && (
                  <div className="flex gap-1">
                    <Badge variant="outline" className="text-[10px]">
                      <Clock className="h-2.5 w-2.5 mr-0.5" />~{estimatedDuration || Math.ceil(scriptText.length / 15)}s
                    </Badge>
                    <Badge variant="outline" className="text-[10px]">{scriptText.length} chars</Badge>
                  </div>
                )}
              </div>
              <Textarea
                value={scriptText}
                onChange={e => {
                  setScriptText(e.target.value);
                  setEstimatedDuration(Math.ceil(e.target.value.length / 15));
                }}
                rows={6}
                placeholder="Cole ou gere o texto que o influencer vai falar..."
              />
            </div>

            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Volume2 className="h-3 w-3" />
              Voz do influencer será usada automaticamente
            </div>

            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setStep(2)} className="flex-1">Voltar</Button>
              <Button onClick={handleGenerateVideo} disabled={!scriptText.trim()} className="flex-1">
                <Film className="h-4 w-4 mr-2" />
                Gerar Vídeo
              </Button>
            </div>
          </div>
        )}

        {/* Generating */}
        {step === "generating" && (
          <div className="flex flex-col items-center justify-center py-12 gap-4">
            <Loader2 className="h-12 w-12 animate-spin text-primary" />
            <div className="text-center">
              <p className="font-medium">Gerando vídeo...</p>
              <p className="text-sm text-muted-foreground mt-1">Voz → Áudio → Vídeo</p>
              <p className="text-xs text-muted-foreground mt-2">2 a 10 minutos</p>
            </div>
          </div>
        )}

        {/* Done */}
        {step === "done" && (
          <div className="flex flex-col items-center justify-center py-8 gap-4">
            <CheckCircle2 className="h-12 w-12 text-green-500" />
            <p className="font-medium">Vídeo gerado com sucesso!</p>
            {videoResult?.videoUrl && (
              <div className="w-48 aspect-[9/16] rounded-lg overflow-hidden bg-muted">
                <video src={videoResult.videoUrl} controls className="w-full h-full object-cover" />
              </div>
            )}
            <Button onClick={handleClose}>Fechar</Button>
          </div>
        )}

        {/* Error */}
        {step === "error" && (
          <div className="flex flex-col items-center justify-center py-8 gap-4">
            <AlertCircle className="h-12 w-12 text-destructive" />
            <p className="font-medium">Erro na geração</p>
            <p className="text-sm text-muted-foreground text-center">
              {videoResult?.errorCode === "VOICE_NOT_CONFIGURED"
                ? "Influencer sem voz ativa. Configure uma voz primeiro."
                : videoResult?.error || "Erro inesperado"}
            </p>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setStep(3)}>Voltar</Button>
              <Button onClick={handleClose}>Fechar</Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
