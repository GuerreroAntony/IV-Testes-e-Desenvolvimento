import { useState, useRef, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Separator } from "@/components/ui/separator";
import { 
  Loader2, Volume2, Upload, Trash2, Mic, Play, 
  AlertTriangle, CheckCircle2, Sparkles 
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface ElevenLabsVoice {
  voice_id: string;
  name: string;
  category: string;
  labels: Record<string, string>;
  preview_url: string;
}

interface VoiceSelectionStepProps {
  influencerName: string;
  onVoiceConfigured: (voiceConfig: VoiceConfig | null) => void;
  initialConfig?: VoiceConfig | null;
}

export interface VoiceConfig {
  mode: "clone" | "existing" | "skip";
  voiceId?: string;
  voiceName?: string;
  language: string;
  sampleAudioUrls?: string[];
  consentConfirmed?: boolean;
}

export function VoiceSelectionStep({ 
  influencerName, 
  onVoiceConfigured,
  initialConfig 
}: VoiceSelectionStepProps) {
  const [mode, setMode] = useState<"clone" | "existing" | "skip" | null>(initialConfig?.mode || null);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [availableVoices, setAvailableVoices] = useState<ElevenLabsVoice[]>([]);
  const [loadingVoices, setLoadingVoices] = useState(false);
  
  // Clone voice state
  const [consentConfirmed, setConsentConfirmed] = useState(initialConfig?.consentConfirmed || false);
  const [sampleAudioUrls, setSampleAudioUrls] = useState<string[]>(initialConfig?.sampleAudioUrls || []);
  const [customVoiceName, setCustomVoiceName] = useState(initialConfig?.voiceName || influencerName || "");
  const [language, setLanguage] = useState(initialConfig?.language || "pt-BR");
  
  // Existing voice state
  const [selectedVoiceId, setSelectedVoiceId] = useState(initialConfig?.voiceId || "");
  const [selectedVoiceName, setSelectedVoiceName] = useState(initialConfig?.voiceName || "");
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Update parent whenever config changes
  useEffect(() => {
    if (mode === "skip") {
      onVoiceConfigured({ mode: "skip", language });
    } else if (mode === "existing" && selectedVoiceId) {
      onVoiceConfigured({
        mode: "existing",
        voiceId: selectedVoiceId,
        voiceName: selectedVoiceName,
        language,
      });
    } else if (mode === "clone" && consentConfirmed && sampleAudioUrls.length > 0 && customVoiceName.trim()) {
      onVoiceConfigured({
        mode: "clone",
        voiceName: customVoiceName,
        language,
        sampleAudioUrls,
        consentConfirmed: true,
      });
    } else {
      onVoiceConfigured(null);
    }
  }, [mode, selectedVoiceId, selectedVoiceName, language, consentConfirmed, sampleAudioUrls, customVoiceName, onVoiceConfigured]);

  // Load voices when selecting existing mode
  useEffect(() => {
    if (mode === "existing" && availableVoices.length === 0) {
      loadAvailableVoices();
    }
  }, [mode]);

  const loadAvailableVoices = async () => {
    setLoadingVoices(true);
    try {
      const { data, error } = await supabase.functions.invoke("elevenlabs-voices");
      if (error) throw error;
      if (data?.voices) {
        setAvailableVoices(data.voices);
      }
    } catch (error) {
      console.error("Error loading voices:", error);
    } finally {
      setLoadingVoices(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    
    if (sampleAudioUrls.length + files.length > 5) {
      toast.error("Máximo de 5 amostras de áudio permitidas");
      return;
    }

    setUploading(true);
    const newUrls: string[] = [];
    const tempId = `temp_${Date.now()}`;

    try {
      for (const file of Array.from(files)) {
        if (!file.type.startsWith("audio/")) {
          toast.error(`${file.name} não é um arquivo de áudio válido`);
          continue;
        }

        if (file.size > 10 * 1024 * 1024) {
          toast.error(`${file.name} é muito grande (máx 10MB)`);
          continue;
        }

        const fileName = `${tempId}/${Date.now()}_${file.name}`;
        
        const { error: uploadError } = await supabase.storage
          .from("voice-samples")
          .upload(fileName, file, {
            contentType: file.type,
            upsert: true,
          });

        if (uploadError) {
          console.error("Upload error:", uploadError);
          toast.error(`Erro ao enviar ${file.name}`);
          continue;
        }

        const { data: publicUrlData } = supabase.storage
          .from("voice-samples")
          .getPublicUrl(fileName);

        newUrls.push(publicUrlData.publicUrl);
      }

      if (newUrls.length > 0) {
        setSampleAudioUrls(prev => [...prev, ...newUrls]);
        toast.success(`${newUrls.length} amostra(s) enviada(s)`);
      }
    } catch (error) {
      console.error("Upload error:", error);
      toast.error("Erro ao enviar arquivos");
    } finally {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const handleRemoveSample = (urlToRemove: string) => {
    setSampleAudioUrls(prev => prev.filter(url => url !== urlToRemove));
  };

  const handleVoiceSelect = (voiceId: string) => {
    setSelectedVoiceId(voiceId);
    const voice = availableVoices.find(v => v.voice_id === voiceId);
    if (voice) {
      setSelectedVoiceName(voice.name);
    }
  };

  const playPreview = (url: string) => {
    const audio = new Audio(url);
    audio.play();
  };

  return (
    <div className="space-y-6 max-w-2xl mx-auto">
      <div className="text-center mb-8">
        <h2 className="text-2xl font-bold text-foreground">Configure a Voz</h2>
        <p className="text-muted-foreground mt-2">
          Escolha como será a voz do seu Influenciador Virtual nos vídeos
        </p>
      </div>

      {/* Mode Selection */}
      {mode === null && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card 
            className="cursor-pointer transition-all hover:border-primary border-2"
            onClick={() => setMode("clone")}
          >
            <CardContent className="p-6 text-center">
              <div className="w-12 h-12 mx-auto rounded-full bg-primary/10 flex items-center justify-center mb-3">
                <Mic className="h-6 w-6 text-primary" />
              </div>
              <h3 className="font-semibold text-foreground mb-1">Clonar Voz</h3>
              <p className="text-xs text-muted-foreground">
                Envie áudios para criar uma voz única
              </p>
            </CardContent>
          </Card>

          <Card 
            className="cursor-pointer transition-all hover:border-primary border-2"
            onClick={() => setMode("existing")}
          >
            <CardContent className="p-6 text-center">
              <div className="w-12 h-12 mx-auto rounded-full bg-amber-500/10 flex items-center justify-center mb-3">
                <Volume2 className="h-6 w-6 text-amber-500" />
              </div>
              <h3 className="font-semibold text-foreground mb-1">Usar Voz Existente</h3>
              <p className="text-xs text-muted-foreground">
                Escolha uma voz da biblioteca ElevenLabs
              </p>
            </CardContent>
          </Card>

          <Card 
            className="cursor-pointer transition-all hover:border-muted-foreground border-2 border-dashed"
            onClick={() => setMode("skip")}
          >
            <CardContent className="p-6 text-center">
              <div className="w-12 h-12 mx-auto rounded-full bg-muted flex items-center justify-center mb-3">
                <Sparkles className="h-6 w-6 text-muted-foreground" />
              </div>
              <h3 className="font-semibold text-foreground mb-1">Configurar Depois</h3>
              <p className="text-xs text-muted-foreground">
                Pular e configurar no painel do influenciador
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Clone Voice Mode */}
      {mode === "clone" && (
        <div className="space-y-6">
          <Button variant="ghost" size="sm" onClick={() => setMode(null)} className="mb-4">
            ← Voltar
          </Button>

          {/* Consent Card */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-yellow-500" />
                Consentimento e Direitos Autorais
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <Alert>
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription>
                  <strong>IMPORTANTE:</strong> A clonagem de voz só é permitida com autorização expressa. 
                  Você é responsável por garantir que possui os direitos legais para clonar esta voz.
                </AlertDescription>
              </Alert>
              
              <div className="flex items-start space-x-3">
                <Checkbox
                  id="consent"
                  checked={consentConfirmed}
                  onCheckedChange={(checked) => setConsentConfirmed(!!checked)}
                />
                <label htmlFor="consent" className="text-sm leading-relaxed cursor-pointer">
                  <strong>Confirmo que tenho autorização e direitos para usar/clonar esta voz.</strong>
                  <br />
                  <span className="text-muted-foreground">
                    Declaro que possuo permissão expressa do titular da voz ou sou o próprio titular.
                  </span>
                </label>
              </div>
            </CardContent>
          </Card>

          {/* Voice Details */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Mic className="h-4 w-4" />
                Detalhes da Voz
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Nome da Voz</Label>
                  <Input
                    placeholder="Ex: Maria - Voz Principal"
                    value={customVoiceName}
                    onChange={(e) => setCustomVoiceName(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Idioma</Label>
                  <Select value={language} onValueChange={setLanguage}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="pt-BR">Português (Brasil)</SelectItem>
                      <SelectItem value="en-US">English (US)</SelectItem>
                      <SelectItem value="es-ES">Español</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <Separator />

              {/* Sample Upload */}
              <div className="space-y-2">
                <Label>Amostras de Áudio ({sampleAudioUrls.length}/5)</Label>
                <div className="flex gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="audio/*"
                    multiple
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                  <Button
                    variant="outline"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploading || sampleAudioUrls.length >= 5 || !consentConfirmed}
                  >
                    {uploading ? (
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    ) : (
                      <Upload className="h-4 w-4 mr-2" />
                    )}
                    Enviar Áudio
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">
                  Formatos aceitos: MP3, WAV, M4A. Máximo 10MB por arquivo.
                </p>
              </div>

              {/* Sample List */}
              {sampleAudioUrls.length > 0 && (
                <div className="space-y-2">
                  <Label>Amostras Enviadas</Label>
                  <div className="space-y-2">
                    {sampleAudioUrls.map((url, index) => (
                      <div key={index} className="flex items-center gap-2 p-2 bg-muted rounded">
                        <audio controls src={url} className="flex-1 h-8" />
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleRemoveSample(url)}
                          className="h-8 w-8 text-destructive hover:text-destructive"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {!consentConfirmed && (
                <p className="text-xs text-destructive text-center">
                  Confirme o consentimento acima para enviar amostras
                </p>
              )}
            </CardContent>
          </Card>

          {/* Status */}
          {consentConfirmed && sampleAudioUrls.length > 0 && customVoiceName.trim() && (
            <div className="flex items-center gap-2 p-3 rounded-lg bg-green-500/10 border border-green-500/20 text-green-600">
              <CheckCircle2 className="h-5 w-5" />
              <span className="text-sm font-medium">
                Voz pronta para ser clonada após a criação do influenciador
              </span>
            </div>
          )}
        </div>
      )}

      {/* Existing Voice Mode */}
      {mode === "existing" && (
        <div className="space-y-6">
          <Button variant="ghost" size="sm" onClick={() => setMode(null)} className="mb-4">
            ← Voltar
          </Button>

          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Volume2 className="h-4 w-4" />
                Selecionar Voz da Biblioteca
              </CardTitle>
              <CardDescription>
                Escolha uma voz profissional do ElevenLabs
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>Idioma</Label>
                <Select value={language} onValueChange={setLanguage}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="pt-BR">Português (Brasil)</SelectItem>
                    <SelectItem value="en-US">English (US)</SelectItem>
                    <SelectItem value="es-ES">Español</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {loadingVoices ? (
                <div className="flex items-center gap-2 text-sm text-muted-foreground p-4">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Carregando vozes...
                </div>
              ) : availableVoices.length > 0 ? (
                <div className="space-y-2">
                  <Label>Voz</Label>
                  <Select value={selectedVoiceId} onValueChange={handleVoiceSelect}>
                    <SelectTrigger>
                      <SelectValue placeholder="Selecione uma voz" />
                    </SelectTrigger>
                    <SelectContent>
                      {availableVoices.map((voice) => (
                        <SelectItem key={voice.voice_id} value={voice.voice_id}>
                          <span className="flex items-center gap-2">
                            {voice.name}
                            <Badge variant="outline" className="text-xs">
                              {voice.category}
                            </Badge>
                          </span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              ) : (
                <div className="space-y-2">
                  <Label>Voice ID (Manual)</Label>
                  <Input
                    placeholder="Cole o Voice ID do ElevenLabs"
                    value={selectedVoiceId}
                    onChange={(e) => {
                      setSelectedVoiceId(e.target.value);
                      setSelectedVoiceName(e.target.value);
                    }}
                  />
                  <p className="text-xs text-muted-foreground">
                    Cole o Voice ID manualmente se a lista não carregar.
                  </p>
                </div>
              )}

              {/* Preview button */}
              {selectedVoiceId && availableVoices.find(v => v.voice_id === selectedVoiceId)?.preview_url && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const voice = availableVoices.find(v => v.voice_id === selectedVoiceId);
                    if (voice?.preview_url) playPreview(voice.preview_url);
                  }}
                >
                  <Play className="h-4 w-4 mr-2" />
                  Ouvir Preview
                </Button>
              )}
            </CardContent>
          </Card>

          {selectedVoiceId && (
            <div className="flex items-center gap-2 p-3 rounded-lg bg-green-500/10 border border-green-500/20 text-green-600">
              <CheckCircle2 className="h-5 w-5" />
              <span className="text-sm font-medium">
                Voz "{selectedVoiceName}" selecionada
              </span>
            </div>
          )}
        </div>
      )}

      {/* Skip Mode */}
      {mode === "skip" && (
        <div className="space-y-6">
          <Button variant="ghost" size="sm" onClick={() => setMode(null)} className="mb-4">
            ← Voltar
          </Button>

          <Card className="border-dashed">
            <CardContent className="p-8 text-center">
              <div className="w-16 h-16 mx-auto rounded-full bg-muted flex items-center justify-center mb-4">
                <Sparkles className="h-8 w-8 text-muted-foreground" />
              </div>
              <h3 className="font-semibold text-foreground mb-2">Configuração Adiada</h3>
              <p className="text-sm text-muted-foreground mb-4">
                Você poderá configurar a voz depois no painel de gerenciamento do influenciador.
              </p>
              <Badge variant="secondary">Configurar depois</Badge>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
