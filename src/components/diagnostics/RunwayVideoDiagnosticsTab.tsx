import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Loader2, Play, Video, Volume2, Film, CheckCircle, XCircle, AlertTriangle, Settings } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useQuery } from "@tanstack/react-query";
import { useSettings } from "@/hooks/useSettings";

interface TestResult {
  success: boolean;
  correlation_id?: string;
  raw_video_url?: string;
  audio_url?: string;
  final_video_url?: string;
  voice_status?: string;
  video_mode?: 'narration' | 'talking_head';
  mode_reason?: string;
  video_prompt?: string;
  audio_script?: string;
  script_duration_estimated?: number;
  runway_task_id?: string;
  error?: string;
  message?: string;
}

export function RunwayVideoDiagnosticsTab() {
  const [selectedInfluencerId, setSelectedInfluencerId] = useState<string>("");
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<TestResult | null>(null);
  const [step, setStep] = useState<string>("");
  const [forceGenerate, setForceGenerate] = useState(true); // Default to true for testing

  // Fetch settings
  const { data: settings } = useSettings();

  // Fetch influencers with voice profiles
  const { data: influencers, isLoading: loadingInfluencers } = useQuery({
    queryKey: ["influencers-with-voice"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("influencers")
        .select(`
          id, 
          name, 
          handle, 
          language,
          profile_photo_url,
          influencer_voice_profiles(voice_id, voice_provider, is_active, status)
        `)
        .eq("status", "Active")
        .is("deleted_at", null)
        .order("name");

      if (error) throw error;
      return data || [];
    },
  });

  const handleRunTest = async () => {
    if (!selectedInfluencerId) {
      toast.error("Selecione um influenciador primeiro");
      return;
    }

    setRunning(true);
    setResult(null);
    setStep("Criando conteúdo de teste...");

    try {
      // Step 1: Create a test content item
      const { data: testContent, error: contentError } = await supabase
        .from("content_items")
        .insert([{
          influencer_id: selectedInfluencerId,
          type: "VideoShort" as const,
          format: "ReelVideo",
          status: "Draft" as const,
          topic: "Teste de pipeline de vídeo com voz",
          caption_v1: "Este é um teste do pipeline completo de geração de vídeo com narração. Vamos verificar se tudo está funcionando corretamente!",
          hook_a: "Olha só esse teste incrível!",
          language: "pt-BR",
          source_type: "DiagnosticsTest",
        }])
        .select()
        .single();

      if (contentError || !testContent) {
        throw new Error("Falha ao criar conteúdo de teste: " + contentError?.message);
      }

      toast.success("Conteúdo de teste criado");
      setStep("Gerando vídeo com Runway...");

      // Step 2: Call the pipeline with forceGenerate option
      const { data: pipelineResult, error: pipelineError } = await supabase.functions.invoke(
        "generate-reel-with-voice",
        {
          body: {
            contentItemId: testContent.id,
            generateVoice: true,
            isTest: true,
            forceGenerate: forceGenerate,
          },
        }
      );

      if (pipelineError) {
        throw new Error("Falha no pipeline: " + pipelineError.message);
      }

      setResult(pipelineResult);
      
      if (pipelineResult.success) {
        toast.success("Pipeline concluído com sucesso!");
      } else if (pipelineResult.error === "economy_mode_active") {
        toast.warning("Bloqueado por economy_mode. Ative 'Forçar geração' para testar.");
      } else if (pipelineResult.error === "daily_cap_reached") {
        toast.warning(pipelineResult.message || "Limite diário atingido");
      } else {
        toast.error("Pipeline falhou: " + (pipelineResult.error || "Erro desconhecido"));
      }

    } catch (error) {
      console.error("Test error:", error);
      setResult({
        success: false,
        error: error instanceof Error ? error.message : "Erro desconhecido",
      });
      toast.error(error instanceof Error ? error.message : "Erro no teste");
    } finally {
      setRunning(false);
      setStep("");
    }
  };

  const selectedInfluencer = influencers?.find(i => i.id === selectedInfluencerId);
  const voiceProfileData = selectedInfluencer?.influencer_voice_profiles as any;
  const hasVoiceProfile = voiceProfileData?.voice_id && voiceProfileData?.is_active;

  return (
    <div className="space-y-6">
      {/* Settings Status Card */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Settings className="h-4 w-4" />
            Configurações Atuais
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-3 text-sm">
            <Badge variant={settings?.runway_enabled ? "default" : "outline"}>
              Runway: {settings?.runway_enabled ? "Ativo" : "Inativo"}
            </Badge>
            <Badge variant={settings?.video_generation_enabled ? "default" : "outline"}>
              Vídeo: {settings?.video_generation_enabled ? "Ativo" : "Inativo"}
            </Badge>
            <Badge variant={settings?.elevenlabs_enabled ? "default" : "outline"}>
              ElevenLabs: {settings?.elevenlabs_enabled ? "Ativo" : "Inativo"}
            </Badge>
            <Badge variant={settings?.economy_mode ? "secondary" : "outline"}>
              Economy Mode: {settings?.economy_mode ? "ON" : "OFF"}
            </Badge>
            <Badge variant="outline">
              Cap diário: {settings?.video_daily_cap_per_influencer || 3}/influencer
            </Badge>
            <Badge 
              variant="outline" 
              className={
                settings?.video_execution_mode === 'mixed_auto' 
                  ? 'bg-purple-500/10 text-purple-600 border-purple-500/30'
                  : settings?.video_execution_mode === 'talking_head_only'
                    ? 'bg-blue-500/10 text-blue-600 border-blue-500/30'
                    : ''
              }
            >
              Modo: {settings?.video_execution_mode === 'mixed_auto' 
                ? 'Misto Auto' 
                : settings?.video_execution_mode === 'talking_head_only'
                  ? 'Talking Head'
                  : 'Narração'}
            </Badge>
          </div>
        </CardContent>
      </Card>

      {/* Test Runner Card */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Film className="h-5 w-5" />
            Teste de Pipeline: Runway + ElevenLabs
          </CardTitle>
          <CardDescription>
            Execute um teste completo do pipeline de geração de vídeo com voz em 3 cliques
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Step 1: Select Influencer */}
          <div className="space-y-2">
            <label className="text-sm font-medium">1. Selecione o Influenciador</label>
            <Select value={selectedInfluencerId} onValueChange={setSelectedInfluencerId}>
              <SelectTrigger>
                <SelectValue placeholder="Escolha um influenciador..." />
              </SelectTrigger>
              <SelectContent>
                {loadingInfluencers ? (
                  <div className="p-2 text-sm text-muted-foreground">Carregando...</div>
                ) : (
                  influencers?.map((inf) => {
                    const voiceProfiles = inf.influencer_voice_profiles as any;
                    const hasVoice = voiceProfiles?.voice_id && voiceProfiles?.is_active;
                    return (
                      <SelectItem key={inf.id} value={inf.id}>
                        <div className="flex items-center gap-2">
                          <span>{inf.name}</span>
                          <span className="text-muted-foreground">@{inf.handle}</span>
                          {hasVoice ? (
                            <Badge variant="secondary" className="text-xs bg-green-500/10 text-green-600">
                              <Volume2 className="h-3 w-3 mr-1" />
                              Voz
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="text-xs text-muted-foreground">
                              Sem voz
                            </Badge>
                          )}
                        </div>
                      </SelectItem>
                    );
                  })
                )}
              </SelectContent>
            </Select>
          </div>

          {/* Force Generate Toggle */}
          <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
            <div className="space-y-0.5">
              <Label htmlFor="force-generate" className="text-sm font-medium">
                Forçar Geração
              </Label>
              <p className="text-xs text-muted-foreground">
                Ignora economy_mode e limites diários para testes
              </p>
            </div>
            <Switch
              id="force-generate"
              checked={forceGenerate}
              onCheckedChange={setForceGenerate}
            />
          </div>

          {/* Voice Profile Warning */}
          {selectedInfluencerId && !hasVoiceProfile && (
            <Alert>
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription>
                Este influenciador não tem perfil de voz configurado. O teste gerará vídeo sem narração
                e o status será marcado como "NeedsVoiceSetup".
              </AlertDescription>
            </Alert>
          )}

          {/* Step 2: Run Test */}
          <div className="space-y-2">
            <label className="text-sm font-medium">2. Executar Teste</label>
            <Button
              onClick={handleRunTest}
              disabled={running || !selectedInfluencerId}
              className="w-full"
              size="lg"
            >
              {running ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  {step || "Processando..."}
                </>
              ) : (
                <>
                  <Play className="h-4 w-4 mr-2" />
                  Executar Pipeline Completo
                </>
              )}
            </Button>
          </div>

          {/* Results */}
          {result && (
            <div className="space-y-4 pt-4 border-t">
              <div className="flex items-center gap-2">
                {result.success ? (
                  <Badge className="bg-green-500">
                    <CheckCircle className="h-3 w-3 mr-1" />
                    Sucesso
                  </Badge>
                ) : (
                  <Badge variant="destructive">
                    <XCircle className="h-3 w-3 mr-1" />
                    Falhou
                  </Badge>
                )}
                {result.correlation_id && (
                  <Badge variant="outline" className="font-mono text-xs">
                    ID: {result.correlation_id}
                  </Badge>
                )}
                {result.video_mode && (
                  <Badge 
                    variant="outline"
                    className={result.video_mode === "talking_head" 
                      ? "bg-blue-500/10 text-blue-600 border-blue-500/30" 
                      : "bg-purple-500/10 text-purple-600 border-purple-500/30"}
                  >
                    <Film className="h-3 w-3 mr-1" />
                    {result.video_mode === "talking_head" ? "Talking Head" : "Narração"}
                  </Badge>
                )}
                {result.voice_status && (
                  <Badge 
                    variant={result.voice_status === "Ready" ? "default" : "secondary"}
                    className={result.voice_status === "NeedsVoiceSetup" ? "bg-yellow-500/10 text-yellow-600" : ""}
                  >
                    <Volume2 className="h-3 w-3 mr-1" />
                    {result.voice_status}
                  </Badge>
                )}
              </div>

              {/* Mode Reason */}
              {result.mode_reason && (
                <p className="text-xs text-muted-foreground bg-muted/50 p-2 rounded">
                  <strong>Modo:</strong> {result.mode_reason}
                </p>
              )}

              {/* Error */}
              {result.error && (
                <Alert variant="destructive">
                  <AlertDescription className="font-mono text-xs">
                    {result.error}
                  </AlertDescription>
                </Alert>
              )}

              {/* Video Preview */}
              {result.raw_video_url && (
                <div className="space-y-2">
                  <label className="text-sm font-medium flex items-center gap-2">
                    <Video className="h-4 w-4" />
                    Vídeo Gerado (raw_video_url)
                  </label>
                  <video
                    src={result.raw_video_url}
                    controls
                    className="w-full max-w-sm rounded-lg border"
                    autoPlay
                    muted
                  />
                  <a
                    href={result.raw_video_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs text-primary hover:underline block truncate"
                  >
                    {result.raw_video_url}
                  </a>
                </div>
              )}

              {/* Audio Preview */}
              {result.audio_url && (
                <div className="space-y-2">
                  <label className="text-sm font-medium flex items-center gap-2">
                    <Volume2 className="h-4 w-4" />
                    Áudio Gerado (audio_url)
                  </label>
                  <audio src={result.audio_url} controls className="w-full max-w-sm" />
                  <a
                    href={result.audio_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs text-primary hover:underline block truncate"
                  >
                    {result.audio_url}
                  </a>
                </div>
              )}

              {/* Prompts */}
              {result.video_prompt && (
                <div className="space-y-1">
                  <label className="text-sm font-medium">Prompt do Vídeo</label>
                  <p className="text-xs text-muted-foreground bg-muted p-2 rounded font-mono">
                    {result.video_prompt}
                  </p>
                </div>
              )}

              {result.audio_script && (
                <div className="space-y-1">
                  <label className="text-sm font-medium">Script do Áudio</label>
                  <p className="text-xs text-muted-foreground bg-muted p-2 rounded">
                    "{result.audio_script}"
                  </p>
                </div>
              )}

              {result.runway_task_id && (
                <div className="text-xs text-muted-foreground">
                  <strong>Runway Task ID:</strong> {result.runway_task_id}
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Info Card */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Pipeline de 3 Etapas</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-start gap-3">
            <Badge variant="outline" className="shrink-0">A</Badge>
            <div>
              <p className="text-sm font-medium">Gerar Vídeo (Runway Gen-3 Alpha)</p>
              <p className="text-xs text-muted-foreground">
                Usa a foto âncora do influenciador + prompt de qualidade com persona e assets de campanha
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Badge variant="outline" className="shrink-0">B</Badge>
            <div>
              <p className="text-sm font-medium">Gerar Áudio (ElevenLabs TTS)</p>
              <p className="text-xs text-muted-foreground">
                Transforma a legenda em script curto (6-9s) e gera narração com a voz configurada
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Badge variant="outline" className="shrink-0">C</Badge>
            <div>
              <p className="text-sm font-medium">Merge (Em desenvolvimento)</p>
              <p className="text-xs text-muted-foreground">
                Junta vídeo + áudio em arquivo final com ffmpeg (requer microserviço)
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
