import { useState, useRef, useEffect } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Loader2, Film, Sparkles, AlertCircle, Clock, CheckCircle2, Volume2, Upload, Mic, Music, XCircle, Globe } from "lucide-react";
import { useGenerateVideoScript, useGenerateVideo } from "@/hooks/useVideoGeneration";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface GenerateVideoModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  contentItem: {
    id: string;
    influencer_id: string;
    visual_asset_url?: string | null;
    caption_v1?: string | null;
    caption_v2?: string | null;
    topic?: string | null;
    hook_a?: string | null;
    type?: string;
  };
  influencer?: {
    name?: string;
    handle?: string;
    profile_photo_url?: string | null;
  };
}

type Step = "configure" | "script" | "generating" | "done" | "error";
type AudioSource = "elevenlabs" | "upload" | "heygen";

export function GenerateVideoModal({ open, onOpenChange, contentItem, influencer }: GenerateVideoModalProps) {
  const [step, setStep] = useState<Step>("configure");
  const [targetSeconds, setTargetSeconds] = useState("30");
  const [objective, setObjective] = useState("engajamento");
  const [scriptText, setScriptText] = useState("");
  const [estimatedDuration, setEstimatedDuration] = useState(0);
  const [videoResult, setVideoResult] = useState<{ videoUrl?: string; error?: string; errorCode?: string } | null>(null);

  // New options
  const [audioSource, setAudioSource] = useState<AudioSource>("elevenlabs");
  const [uploadedAudioUrl, setUploadedAudioUrl] = useState<string | null>(null);
  const [uploadedAudioName, setUploadedAudioName] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [useExpressiveMotion, setUseExpressiveMotion] = useState(true);
  const [resolution, setResolution] = useState<"720" | "1080">("1080");
  const fileInputRef = useRef<HTMLInputElement>(null);

  // HeyGen voices
  const [heygenVoices, setHeygenVoices] = useState<Array<{ voice_id: string; name: string; language: string; gender: string; preview_audio?: string }>>([]);
  const [selectedHeygenVoiceId, setSelectedHeygenVoiceId] = useState<string>("");
  const [isLoadingVoices, setIsLoadingVoices] = useState(false);
  const [heygenVoicesLoaded, setHeygenVoicesLoaded] = useState(false);

  // Voice profile check
  const [voiceProfile, setVoiceProfile] = useState<{
    hasVoice: boolean;
    voiceName: string | null;
    isLoading: boolean;
  }>({ hasVoice: false, voiceName: null, isLoading: true });

  useEffect(() => {
    if (!open || !contentItem.influencer_id) return;
    setVoiceProfile(prev => ({ ...prev, isLoading: true }));
    
    supabase
      .from("influencer_voice_profiles")
      .select("voice_id, voice_name, is_active, status")
      .eq("influencer_id", contentItem.influencer_id)
      .maybeSingle()
      .then(({ data }) => {
        const hasVoice = !!(data?.voice_id && data?.is_active);
        setVoiceProfile({
          hasVoice,
          voiceName: data?.voice_name || null,
          isLoading: false,
        });
        // If no voice, default to upload
        if (!hasVoice) {
          setAudioSource("upload");
        }
      });
  }, [open, contentItem.influencer_id]);

  // Load HeyGen voices on demand
  const loadHeygenVoices = async () => {
    if (heygenVoicesLoaded) return;
    setIsLoadingVoices(true);
    try {
      const { data, error } = await supabase.functions.invoke("heygen-list-voices");
      if (error) throw error;
      if (data?.voices) {
        // Sort: Portuguese first, then by name
        const sorted = (data.voices as typeof heygenVoices).sort((a, b) => {
          const aIsPt = a.language?.toLowerCase().includes("portugu");
          const bIsPt = b.language?.toLowerCase().includes("portugu");
          if (aIsPt && !bIsPt) return -1;
          if (!aIsPt && bIsPt) return 1;
          return a.name.localeCompare(b.name);
        });
        setHeygenVoices(sorted);
        setHeygenVoicesLoaded(true);
      }
    } catch (err) {
      toast.error("Erro ao carregar vozes HeyGen");
    } finally {
      setIsLoadingVoices(false);
    }
  };

  const generateScript = useGenerateVideoScript();
  const generateVideo = useGenerateVideo();

  const imageUrl = contentItem.visual_asset_url;
  const sourceText = contentItem.caption_v1 || contentItem.caption_v2 || "";

  const handleAudioUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const validTypes = ["audio/mpeg", "audio/wav", "audio/mp3", "audio/x-wav", "audio/ogg", "audio/mp4", "audio/m4a"];
    if (!validTypes.some(t => file.type.startsWith(t.split("/")[0]))) {
      toast.error("Formato inválido. Use MP3, WAV ou M4A.");
      return;
    }

    if (file.size > 20 * 1024 * 1024) {
      toast.error("Arquivo muito grande. Máximo 20MB.");
      return;
    }

    setIsUploading(true);
    try {
      const ext = file.name.split(".").pop() || "mp3";
      const path = `custom-audio/${contentItem.influencer_id}/${Date.now()}.${ext}`;
      
      const { error: uploadError } = await supabase.storage
        .from("voice-audio")
        .upload(path, file, { contentType: file.type, upsert: true });

      if (uploadError) throw uploadError;

      const { data: urlData } = supabase.storage
        .from("voice-audio")
        .getPublicUrl(path);

      setUploadedAudioUrl(urlData.publicUrl);
      setUploadedAudioName(file.name);
      toast.success("Áudio enviado com sucesso!");
    } catch (err) {
      toast.error(`Erro ao enviar áudio: ${err instanceof Error ? err.message : "Erro desconhecido"}`);
    } finally {
      setIsUploading(false);
    }
  };

  const handleGenerateScript = async () => {
    try {
      const result = await generateScript.mutateAsync({
        content_item_id: contentItem.id,
        source_text: sourceText,
        target_seconds: parseInt(targetSeconds),
        objective,
        influencer_id: contentItem.influencer_id,
      });
      setScriptText(result.script_text);
      setEstimatedDuration(result.estimated_duration_seconds);
      setStep("script");
    } catch {
      // Error handled by hook
    }
  };

  const handleGenerateVideo = async () => {
    if (!imageUrl) return;
    setStep("generating");
    try {
      const isCustomAudio = audioSource === "upload" && uploadedAudioUrl;
      const isHeygenTTS = audioSource === "heygen" && selectedHeygenVoiceId;

      const result = await generateVideo.mutateAsync({
        content_item_id: contentItem.id,
        influencer_id: contentItem.influencer_id,
        image_url: imageUrl,
        script_text: isCustomAudio ? undefined : scriptText,
        audio_url: isCustomAudio ? uploadedAudioUrl : undefined,
        source_flow: "CONTENT_TO_VIDEO",
        use_expressive_motion: useExpressiveMotion,
        resolution,
        heygen_voice_id: isHeygenTTS ? selectedHeygenVoiceId : undefined,
      });
      if (result.success) {
        setVideoResult({ videoUrl: result.videoUrl });
        setStep("done");
      } else {
        setVideoResult({ error: result.error, errorCode: result.errorCode });
        setStep("error");
      }
    } catch (error) {
      setVideoResult({ error: error instanceof Error ? error.message : "Erro desconhecido" });
      setStep("error");
    }
  };

  const handleClose = () => {
    setStep("configure");
    setScriptText("");
    setVideoResult(null);
    setUploadedAudioUrl(null);
    setUploadedAudioName(null);
    onOpenChange(false);
  };

  const needsScript = audioSource === "elevenlabs" || audioSource === "heygen";

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Film className="h-5 w-5 text-primary" />
            Gerar Vídeo Talking Head
          </DialogTitle>
          <DialogDescription>
            {influencer?.name && `Para ${influencer.name}`} — Converter conteúdo em vídeo curto
          </DialogDescription>
        </DialogHeader>

        {/* Step: Configure */}
        {step === "configure" && (
          <div className="space-y-4">
            {/* Image preview */}
            {imageUrl && (
              <div className="relative w-32 h-56 rounded-lg overflow-hidden bg-muted mx-auto">
                <img src={imageUrl} alt="Âncora" className="w-full h-full object-cover" />
                <Badge className="absolute bottom-1 left-1 text-[10px] bg-black/70 border-0">Âncora</Badge>
              </div>
            )}
            {!imageUrl && (
              <div className="p-4 bg-destructive/10 rounded-lg flex items-center gap-2 text-destructive text-sm">
                <AlertCircle className="h-4 w-4 shrink-0" />
                Este conteúdo não possui imagem. Gere o visual primeiro.
              </div>
            )}

            {/* Source text preview */}
            {sourceText && (
              <div className="p-3 bg-muted/50 rounded-lg text-sm text-muted-foreground line-clamp-3">
                <Label className="text-xs font-medium mb-1 block text-foreground">Texto original</Label>
                {sourceText.substring(0, 200)}...
              </div>
            )}

            {/* Audio source toggle */}
            <div className="space-y-3 p-4 border rounded-lg">
              <Label className="text-sm font-medium">Fonte do Áudio</Label>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (voiceProfile.hasVoice) setAudioSource("elevenlabs");
                  }}
                  disabled={!voiceProfile.hasVoice}
                  className={`flex items-center gap-2 p-3 rounded-lg border text-sm transition-colors ${
                    audioSource === "elevenlabs"
                      ? "border-primary bg-primary/10 text-primary"
                      : !voiceProfile.hasVoice
                        ? "border-border opacity-60 cursor-not-allowed"
                        : "border-border hover:bg-muted"
                  }`}
                >
                  <Mic className="h-4 w-4 shrink-0" />
                  <div className="text-left flex-1">
                    <div className="font-medium text-xs">Voz do Influencer</div>
                    {voiceProfile.isLoading ? (
                      <div className="text-[10px] text-muted-foreground flex items-center gap-1">
                        <Loader2 className="h-3 w-3 animate-spin" /> Verificando...
                      </div>
                    ) : voiceProfile.hasVoice ? (
                      <div className="text-[10px] text-green-600 flex items-center gap-1">
                        <CheckCircle2 className="h-3 w-3" /> {voiceProfile.voiceName || "Configurada"}
                      </div>
                    ) : (
                      <div className="text-[10px] text-destructive flex items-center gap-1">
                        <XCircle className="h-3 w-3" /> Não configurada
                      </div>
                    )}
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAudioSource("heygen");
                    loadHeygenVoices();
                  }}
                  className={`flex items-center gap-2 p-3 rounded-lg border text-sm transition-colors ${
                    audioSource === "heygen"
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border hover:bg-muted"
                  }`}
                >
                  <Globe className="h-4 w-4 shrink-0" />
                  <div className="text-left">
                    <div className="font-medium text-xs">Banco de Voz</div>
                    <div className="text-[10px] text-muted-foreground">Catálogo IA</div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setAudioSource("upload")}
                  className={`flex items-center gap-2 p-3 rounded-lg border text-sm transition-colors ${
                    audioSource === "upload"
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border hover:bg-muted"
                  }`}
                >
                  <Music className="h-4 w-4 shrink-0" />
                  <div className="text-left">
                    <div className="font-medium text-xs">Áudio Upload</div>
                    <div className="text-[10px] text-muted-foreground">MP3/WAV</div>
                  </div>
                </button>
              </div>

              {/* Warning when ElevenLabs selected but no voice */}
              {!voiceProfile.isLoading && !voiceProfile.hasVoice && audioSource === "elevenlabs" && (
                <div className="p-3 bg-amber-500/10 rounded-lg flex items-start gap-2 text-sm">
                  <AlertCircle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-medium text-amber-700">Voz não configurada</p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Configure a voz na aba de Voz, ou use Banco de Voz / Áudio Upload.
                    </p>
                  </div>
                </div>
              )}

              {/* HeyGen voice selector */}
              {audioSource === "heygen" && (
                <div className="space-y-2">
                  <Label className="text-xs">Selecione uma voz</Label>
                  {isLoadingVoices ? (
                    <div className="flex items-center gap-2 text-sm text-muted-foreground p-2">
                      <Loader2 className="h-4 w-4 animate-spin" /> Carregando vozes...
                    </div>
                  ) : (
                    <Select value={selectedHeygenVoiceId} onValueChange={setSelectedHeygenVoiceId}>
                      <SelectTrigger>
                        <SelectValue placeholder="Escolha uma voz..." />
                      </SelectTrigger>
                      <SelectContent className="max-h-60">
                        {heygenVoices.map((v) => (
                          <SelectItem key={v.voice_id} value={v.voice_id}>
                            {v.name} ({v.language} · {v.gender})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                  {selectedHeygenVoiceId && heygenVoices.find(v => v.voice_id === selectedHeygenVoiceId)?.preview_audio && (
                    <audio
                      src={heygenVoices.find(v => v.voice_id === selectedHeygenVoiceId)?.preview_audio}
                      controls
                      className="w-full h-8"
                    />
                  )}
                </div>
              )}

              {/* Upload area */}
              {audioSource === "upload" && (
                <div className="space-y-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="audio/*"
                    className="hidden"
                    onChange={handleAudioUpload}
                  />
                  {uploadedAudioUrl ? (
                    <div className="flex items-center gap-2 p-2 bg-muted rounded-lg">
                      <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0" />
                      <span className="text-sm truncate flex-1">{uploadedAudioName}</span>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setUploadedAudioUrl(null);
                          setUploadedAudioName(null);
                        }}
                      >
                        Remover
                      </Button>
                    </div>
                  ) : (
                    <Button
                      variant="outline"
                      className="w-full"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={isUploading}
                    >
                      {isUploading ? (
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      ) : (
                        <Upload className="h-4 w-4 mr-2" />
                      )}
                      {isUploading ? "Enviando..." : "Selecionar Arquivo de Áudio"}
                    </Button>
                  )}
                </div>
              )}
            </div>

            {/* Config options */}
            <div className="grid grid-cols-2 gap-4">
              {needsScript && (
                <>
                  <div className="space-y-2">
                    <Label>Duração</Label>
                    <Select value={targetSeconds} onValueChange={setTargetSeconds}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="15">15 segundos</SelectItem>
                        <SelectItem value="30">30 segundos</SelectItem>
                        <SelectItem value="45">45 segundos</SelectItem>
                        <SelectItem value="60">60 segundos</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Objetivo</Label>
                    <Select value={objective} onValueChange={setObjective}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="engajamento">Engajamento</SelectItem>
                        <SelectItem value="venda">Venda</SelectItem>
                        <SelectItem value="autoridade">Autoridade</SelectItem>
                        <SelectItem value="convite">Convite</SelectItem>
                        <SelectItem value="educacional">Educacional</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </>
              )}
              <div className="space-y-2">
                <Label>Resolução</Label>
                <Select value={resolution} onValueChange={(v) => setResolution(v as "720" | "1080")}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="1080">1080p (Full HD)</SelectItem>
                    <SelectItem value="720">720p (HD)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Advanced settings */}
            <div className="flex items-center justify-between p-3 border rounded-lg">
              <div>
                <Label className="text-sm font-medium">Expressive Motion</Label>
                <p className="text-xs text-muted-foreground">Movimentos naturais de cabeça, expressões faciais e micro-expressões</p>
              </div>
              <Switch
                checked={useExpressiveMotion}
                onCheckedChange={setUseExpressiveMotion}
              />
            </div>

            {needsScript ? (
              <Button
                onClick={handleGenerateScript}
                disabled={generateScript.isPending || !imageUrl || (audioSource === "heygen" && !selectedHeygenVoiceId)}
                className="w-full"
              >
                {generateScript.isPending ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <Sparkles className="h-4 w-4 mr-2" />
                )}
                Gerar Script
              </Button>
            ) : (
              <Button
                onClick={handleGenerateVideo}
                disabled={!imageUrl || !uploadedAudioUrl}
                className="w-full"
              >
                <Film className="h-4 w-4 mr-2" />
                Gerar Vídeo com Áudio Customizado
              </Button>
            )}
          </div>
        )}

        {/* Step: Script review */}
        {step === "script" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <Label>Script do Vídeo</Label>
              <div className="flex items-center gap-2">
                <Badge variant="outline" className="text-xs">
                  <Clock className="h-3 w-3 mr-1" />
                  ~{estimatedDuration}s
                </Badge>
                <Badge variant="outline" className="text-xs">
                  {scriptText.length} chars
                </Badge>
              </div>
            </div>
            <Textarea
              value={scriptText}
              onChange={(e) => {
                setScriptText(e.target.value);
                setEstimatedDuration(Math.ceil(e.target.value.length / 15));
              }}
              rows={8}
              className="resize-none"
              placeholder="Script do vídeo..."
            />

            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Volume2 className="h-3 w-3" />
              Voz do influencer será usada automaticamente
            </div>

            <div className="flex items-center justify-between p-2 bg-muted/50 rounded-lg text-xs text-muted-foreground">
              <span>Resolução: {resolution}p | Expressive Motion: {useExpressiveMotion ? "Sim" : "Não"}</span>
            </div>

            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setStep("configure")} className="flex-1">
                Voltar
              </Button>
              <Button variant="outline" onClick={handleGenerateScript} disabled={generateScript.isPending}>
                {generateScript.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                Regenerar
              </Button>
              <Button
                onClick={handleGenerateVideo}
                disabled={!scriptText.trim()}
                className="flex-1"
              >
                <Film className="h-4 w-4 mr-2" />
                Gerar Vídeo
              </Button>
            </div>
          </div>
        )}

        {/* Step: Generating */}
        {step === "generating" && (
          <div className="flex flex-col items-center justify-center py-12 gap-4">
            <Loader2 className="h-12 w-12 animate-spin text-primary" />
            <div className="text-center">
              <p className="font-medium">Gerando vídeo...</p>
              <p className="text-sm text-muted-foreground mt-1">
                {audioSource === "upload" 
                  ? "Processando áudio → Criando vídeo"
                  : "Resolvendo voz → Gerando áudio → Criando vídeo"
                }
              </p>
              <p className="text-xs text-muted-foreground mt-2">
                Isso pode levar de 2 a 10 minutos
              </p>
            </div>
          </div>
        )}

        {/* Step: Done */}
        {step === "done" && (
          <div className="flex flex-col items-center justify-center py-8 gap-4">
            <CheckCircle2 className="h-12 w-12 text-green-500" />
            <div className="text-center">
              <p className="font-medium">Vídeo gerado com sucesso!</p>
              <p className="text-sm text-muted-foreground mt-1">
                O vídeo foi salvo no conteúdo.
              </p>
            </div>
            {videoResult?.videoUrl && (
              <div className="w-48 aspect-[9/16] rounded-lg overflow-hidden bg-muted">
                <video
                  src={videoResult.videoUrl}
                  controls
                  className="w-full h-full object-cover"
                />
              </div>
            )}
            <Button onClick={handleClose}>Fechar</Button>
          </div>
        )}

        {/* Step: Error */}
        {step === "error" && (
          <div className="flex flex-col items-center justify-center py-8 gap-4">
            <AlertCircle className="h-12 w-12 text-destructive" />
            <div className="text-center">
              <p className="font-medium">Erro na geração</p>
              <p className="text-sm text-muted-foreground mt-1">
                {videoResult?.errorCode === "VOICE_NOT_CONFIGURED"
                  ? "Influencer sem voz ativa. Configure uma voz para gerar vídeos."
                  : videoResult?.error || "Ocorreu um erro inesperado"}
              </p>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setStep(needsScript ? "script" : "configure")}>
                Voltar
              </Button>
              <Button onClick={handleClose}>Fechar</Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
