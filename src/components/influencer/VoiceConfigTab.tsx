import { useState, useEffect, useRef } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Separator } from "@/components/ui/separator";
import { Loader2, Play, Save, AlertTriangle, Volume2, Check, Upload, Trash2, Mic, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useLanguage } from "@/contexts/LanguageContext";
import { getAdminSessionToken } from "@/lib/adminSession";

interface VoiceProfile {
  id: string;
  influencer_id: string;
  voice_provider: string;
  voice_id: string | null;
  voice_name: string | null;
  language: string | null;
  sample_audio_url: string | null;
  is_active: boolean | null;
  status: string | null;
  consent_confirmed: boolean | null;
  consent_confirmed_at: string | null;
  consent_confirmed_by: string | null;
  sample_audio_urls: string[] | null;
  last_test_audio_url: string | null;
  error_message: string | null;
}

interface ElevenLabsVoice {
  voice_id: string;
  name: string;
  category: string;
  labels: Record<string, string>;
  preview_url: string;
}

interface VoiceConfigTabProps {
  influencerId: string;
  influencerName?: string;
  influencerLanguage?: string;
}

export function VoiceConfigTab({ influencerId, influencerName, influencerLanguage }: VoiceConfigTabProps) {
  const { t } = useLanguage();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [creating, setCreating] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [loadingVoices, setLoadingVoices] = useState(false);
  
  const [voiceProfile, setVoiceProfile] = useState<VoiceProfile | null>(null);
  const [provider, setProvider] = useState<string>("elevenlabs");
  const [voiceId, setVoiceId] = useState<string>("");
  const [voiceName, setVoiceName] = useState<string>("");
  const [language, setLanguage] = useState<string>(influencerLanguage || "pt-BR");
  const [consentConfirmed, setConsentConfirmed] = useState(false);
  const [sampleAudioUrls, setSampleAudioUrls] = useState<string[]>([]);
  const [customVoiceName, setCustomVoiceName] = useState<string>("");
  
  const [availableVoices, setAvailableVoices] = useState<ElevenLabsVoice[]>([]);
  const [testAudioUrl, setTestAudioUrl] = useState<string | null>(null);
  const [testText, setTestText] = useState<string>("");
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    loadVoiceProfile();
  }, [influencerId]);

  useEffect(() => {
    if (provider === "elevenlabs" && availableVoices.length === 0) {
      loadAvailableVoices();
    }
  }, [provider]);

  useEffect(() => {
    // Set default test text based on name
    if (influencerName) {
      setTestText(`Oi, eu sou ${influencerName}. Prazer em conhecer você!`);
    }
  }, [influencerName]);

  const loadVoiceProfile = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("influencer_voice_profiles")
        .select("*")
        .eq("influencer_id", influencerId)
        .maybeSingle();

      if (error) throw error;

      if (data) {
        setVoiceProfile(data as VoiceProfile);
        setProvider(data.voice_provider || "elevenlabs");
        setVoiceId(data.voice_id || "");
        setVoiceName(data.voice_name || "");
        setLanguage(data.language || influencerLanguage || "pt-BR");
        setConsentConfirmed(data.consent_confirmed || false);
        setSampleAudioUrls((data.sample_audio_urls as string[]) || []);
        setTestAudioUrl(data.last_test_audio_url);
        setCustomVoiceName(data.voice_name || influencerName || "");
      } else {
        setCustomVoiceName(influencerName || "");
      }
    } catch (error) {
      console.error("Error loading voice profile:", error);
      toast.error("Erro ao carregar perfil de voz");
    } finally {
      setLoading(false);
    }
  };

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

  const handleConsentChange = async (checked: boolean) => {
    setConsentConfirmed(checked);
    
    // Save consent to database via Edge Function
    try {
      const sessionToken = getAdminSessionToken();
      const { data, error } = await supabase.functions.invoke("admin-save-voice-profile", {
        body: {
          sessionToken,
          action: "updateConsent",
          influencerId,
          voiceProfileId: voiceProfile?.id,
          profileData: { consent_confirmed: checked },
        },
      });

      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      if (checked) {
        loadVoiceProfile();
      }
    } catch (error) {
      console.error("Error saving consent:", error);
      toast.error("Erro ao salvar consentimento");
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

    try {
      for (const file of Array.from(files)) {
        // Validate file type
        if (!file.type.startsWith("audio/")) {
          toast.error(`${file.name} não é um arquivo de áudio válido`);
          continue;
        }

        // Validate file size (max 10MB)
        if (file.size > 10 * 1024 * 1024) {
          toast.error(`${file.name} é muito grande (máx 10MB)`);
          continue;
        }

        const fileName = `${influencerId}/${Date.now()}_${file.name}`;
        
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
        const updatedUrls = [...sampleAudioUrls, ...newUrls];
        setSampleAudioUrls(updatedUrls);

        // Save to database via Edge Function
        const sessionToken = getAdminSessionToken();
        const { data, error } = await supabase.functions.invoke("admin-save-voice-profile", {
          body: {
            sessionToken,
            action: "updateSamples",
            influencerId,
            profileData: { sample_audio_urls: updatedUrls },
          },
        });

        if (error) throw error;
        if (data?.error) throw new Error(data.error);

        toast.success(`${newUrls.length} amostra(s) enviada(s)`);
        loadVoiceProfile();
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

  const handleRemoveSample = async (urlToRemove: string) => {
    const updatedUrls = sampleAudioUrls.filter(url => url !== urlToRemove);
    setSampleAudioUrls(updatedUrls);

    try {
      const sessionToken = getAdminSessionToken();
      const { data, error } = await supabase.functions.invoke("admin-save-voice-profile", {
        body: {
          sessionToken,
          action: "updateSamples",
          influencerId,
          profileData: { sample_audio_urls: updatedUrls },
        },
      });

      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      
      toast.success("Amostra removida");
    } catch (error) {
      console.error("Error removing sample:", error);
      toast.error("Erro ao remover amostra");
    }
  };

  const handleCreateVoice = async () => {
    if (!consentConfirmed) {
      toast.error("Confirme o consentimento antes de criar a voz");
      return;
    }

    if (sampleAudioUrls.length === 0) {
      toast.error("Envie pelo menos 1 amostra de áudio");
      return;
    }

    if (!customVoiceName.trim()) {
      toast.error("Informe um nome para a voz");
      return;
    }

    setCreating(true);

    try {
      const { data, error } = await supabase.functions.invoke("elevenlabs-create-voice", {
        body: {
          influencerId,
          voiceName: customVoiceName.trim(),
          sampleAudioUrls,
          adminUserId: "admin",
        },
      });

      if (error) throw error;

      if (data.success) {
        toast.success("Voz clonada com sucesso!");
        setVoiceId(data.voice_id);
        setVoiceName(data.voice_name);
        loadVoiceProfile();
      } else {
        throw new Error(data.error || "Erro ao criar voz");
      }
    } catch (error) {
      console.error("Error creating voice:", error);
      toast.error(error instanceof Error ? error.message : "Erro ao clonar voz");
    } finally {
      setCreating(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const profileData = {
        voice_provider: provider,
        voice_id: voiceId || null,
        voice_name: voiceName || customVoiceName || null,
        language: language,
        is_active: !!voiceId,
        status: voiceId ? "Ready" : "NotConfigured",
      };

      const sessionToken = getAdminSessionToken();
      const { data, error } = await supabase.functions.invoke("admin-save-voice-profile", {
        body: {
          sessionToken,
          action: "save",
          influencerId,
          voiceProfileId: voiceProfile?.id,
          profileData,
        },
      });

      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      toast.success("Configurações de voz salvas!");
      loadVoiceProfile();
    } catch (error) {
      console.error("Error saving voice profile:", error);
      toast.error("Erro ao salvar configurações de voz");
    } finally {
      setSaving(false);
    }
  };

  const handleTestVoice = async () => {
    if (!voiceId) {
      toast.error("Configure uma voz primeiro");
      return;
    }

    setTesting(true);
    setTestAudioUrl(null);

    try {
      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/elevenlabs-tts`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
          },
          body: JSON.stringify({
            text: testText || `Olá! Eu sou ${influencerName || "um influenciador"}. Prazer!`,
            voiceId: voiceId,
            isTest: true,
          }),
        }
      );

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Erro ao gerar áudio");
      }

      const audioBlob = await response.blob();
      const audioUrl = URL.createObjectURL(audioBlob);
      setTestAudioUrl(audioUrl);

      // Save last test audio URL
      await supabase
        .from("influencer_voice_profiles")
        .update({ 
          last_test_audio_url: audioUrl,
          updated_at: new Date().toISOString(),
        })
        .eq("influencer_id", influencerId);

      const audio = new Audio(audioUrl);
      audio.play();

      toast.success("Áudio de teste gerado!");
    } catch (error) {
      console.error("Error testing voice:", error);
      toast.error(error instanceof Error ? error.message : "Erro ao testar voz");
    } finally {
      setTesting(false);
    }
  };

  const handleVoiceSelect = (selectedVoiceId: string) => {
    setVoiceId(selectedVoiceId);
    const voice = availableVoices.find(v => v.voice_id === selectedVoiceId);
    if (voice) {
      setVoiceName(voice.name);
    }
  };

  const getStatusBadge = () => {
    const status = voiceProfile?.status || "NotConfigured";
    
    switch (status) {
      case "Ready":
        return <Badge className="bg-green-600"><Check className="h-3 w-3 mr-1" />Pronta</Badge>;
      case "Pending":
        return <Badge variant="secondary"><Loader2 className="h-3 w-3 mr-1 animate-spin" />Processando</Badge>;
      case "Failed":
        return <Badge variant="destructive"><X className="h-3 w-3 mr-1" />Falhou</Badge>;
      default:
        return <Badge variant="outline">Não configurada</Badge>;
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-8">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Status Card */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <span className="flex items-center gap-2">
              <Volume2 className="h-5 w-5" />
              Status da Voz
            </span>
            {getStatusBadge()}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-4 text-sm">
            <div>
              <span className="text-muted-foreground">Provedor:</span>{" "}
              <Badge variant="secondary">ElevenLabs</Badge>
            </div>
            <div>
              <span className="text-muted-foreground">Idioma:</span>{" "}
              <span>{language === "pt-BR" ? "Português" : language === "en-US" ? "Inglês" : language}</span>
            </div>
            {voiceName && (
              <div>
                <span className="text-muted-foreground">Voz:</span>{" "}
                <span className="font-medium">{voiceName}</span>
              </div>
            )}
          </div>
          {voiceProfile?.error_message && (
            <Alert variant="destructive" className="mt-4">
              <AlertDescription>{voiceProfile.error_message}</AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>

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
              Você é responsável por garantir que possui os direitos legais para usar/clonar esta voz.
            </AlertDescription>
          </Alert>
          
          <div className="flex items-start space-x-3">
            <Checkbox
              id="consent"
              checked={consentConfirmed}
              onCheckedChange={(checked) => handleConsentChange(!!checked)}
            />
            <label htmlFor="consent" className="text-sm leading-relaxed cursor-pointer">
              <strong>Confirmo que tenho autorização e direitos para usar/clonar esta voz.</strong>
              <br />
              <span className="text-muted-foreground">
                Declaro que possuo permissão expressa do titular da voz ou sou o próprio titular.
              </span>
            </label>
          </div>
          
          {voiceProfile?.consent_confirmed_at && (
            <p className="text-xs text-muted-foreground">
              Consentimento registrado em: {new Date(voiceProfile.consent_confirmed_at).toLocaleString("pt-BR")}
            </p>
          )}
        </CardContent>
      </Card>

      {/* Voice Cloning Card */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Mic className="h-4 w-4" />
            Clonar Voz (Upload de Amostras)
          </CardTitle>
          <CardDescription>
            Envie 1 a 5 amostras de áudio para criar uma voz única para este influenciador
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Voice Name */}
          <div className="space-y-2">
            <Label>Nome da Voz</Label>
            <Input
              placeholder="Ex: Maria - Voz Principal"
              value={customVoiceName}
              onChange={(e) => setCustomVoiceName(e.target.value)}
            />
          </div>

          {/* Language */}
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
                disabled={uploading || sampleAudioUrls.length >= 5}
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

          {/* Create Voice Button */}
          <Button
            onClick={handleCreateVoice}
            disabled={creating || !consentConfirmed || sampleAudioUrls.length === 0 || !customVoiceName.trim()}
            className="w-full"
          >
            {creating ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <Mic className="h-4 w-4 mr-2" />
            )}
            Criar Voz com ElevenLabs
          </Button>
          
          {!consentConfirmed && (
            <p className="text-xs text-destructive text-center">
              Confirme o consentimento acima para habilitar a clonagem
            </p>
          )}
        </CardContent>
      </Card>

      <Separator />

      {/* Use Existing Voice Card */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Ou Usar Voz Existente</CardTitle>
          <CardDescription>
            Selecione uma voz da biblioteca do ElevenLabs
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {loadingVoices ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              Carregando vozes...
            </div>
          ) : availableVoices.length > 0 ? (
            <Select value={voiceId} onValueChange={handleVoiceSelect}>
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
          ) : (
            <div className="space-y-2">
              <Input
                placeholder="Cole o Voice ID do ElevenLabs"
                value={voiceId}
                onChange={(e) => setVoiceId(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                Cole o Voice ID manualmente se a lista não carregar.
              </p>
            </div>
          )}

          <div className="flex justify-end">
            <Button onClick={handleSave} disabled={saving}>
              {saving ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Save className="h-4 w-4 mr-2" />
              )}
              Salvar
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Test Voice Card */}
      {voiceId && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Play className="h-4 w-4" />
              Testar Voz
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>Texto para teste</Label>
              <Input
                value={testText}
                onChange={(e) => setTestText(e.target.value)}
                placeholder={`Oi, eu sou ${influencerName || "o influenciador"}!`}
              />
            </div>

            <Button
              variant="outline"
              onClick={handleTestVoice}
              disabled={testing || !voiceId}
            >
              {testing ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Play className="h-4 w-4 mr-2" />
              )}
              Gerar Áudio de Teste
            </Button>

            {testAudioUrl && (
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-sm text-green-600">
                  <Check className="h-4 w-4" />
                  Áudio gerado com sucesso
                </div>
                <audio controls src={testAudioUrl} className="w-full" />
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
