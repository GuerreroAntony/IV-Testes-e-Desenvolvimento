import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Sparkles, RefreshCw, Save, Clock, Calendar, Image, Video, Layers, Camera, MessageSquare, Settings2, Info, ArrowRight, CheckCircle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";

interface ContentPlan {
  weekly_mix: {
    StaticPhoto: number;
    SelfiePhoto: number;
    Reel: number;
    Carousel: number;
    Story: number;
  };
  posts_per_week: number;
  stories_per_week: number;
  posting_days: number[];
  best_times: {
    feed: { start: string; end: string };
    story: { start: string; end: string };
    reel: { start: string; end: string };
  };
  pillars_rotation: string;
  format_variety: boolean;
  avoid_consecutive_same_format: boolean;
  reasoning?: string;
}

interface ContentPlanTabProps {
  influencer: {
    id: string;
    name: string;
    niche: string;
    owner_type?: string;
    content_plan?: ContentPlan | null;
    content_plan_source?: string;
    content_plan_generated_at?: string;
  };
  onRefetch: () => void;
}

const DEFAULT_PLAN: ContentPlan = {
  weekly_mix: { StaticPhoto: 2, SelfiePhoto: 1, Reel: 1, Carousel: 1, Story: 3 },
  posts_per_week: 5,
  stories_per_week: 3,
  posting_days: [0, 1, 2, 3, 4, 5, 6],
  best_times: {
    feed: { start: "08:30", end: "21:30" },
    story: { start: "07:00", end: "22:30" },
    reel: { start: "11:00", end: "20:00" },
  },
  pillars_rotation: "balanced",
  format_variety: true,
  avoid_consecutive_same_format: true,
};

const DAYS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

const FORMAT_ICONS: Record<string, React.ReactNode> = {
  StaticPhoto: <Image className="h-4 w-4" />,
  SelfiePhoto: <Camera className="h-4 w-4" />,
  Reel: <Video className="h-4 w-4" />,
  Carousel: <Layers className="h-4 w-4" />,
  Story: <MessageSquare className="h-4 w-4" />,
};

const FORMAT_LABELS: Record<string, string> = {
  StaticPhoto: "Foto Estática",
  SelfiePhoto: "Selfie/Retrato",
  Reel: "Reels",
  Carousel: "Carrossel",
  Story: "Stories",
};

export function ContentPlanTab({ influencer, onRefetch }: ContentPlanTabProps) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [isCustomizing, setIsCustomizing] = useState(false);
  const [showSuccessFeedback, setShowSuccessFeedback] = useState(false);
  
  const plan: ContentPlan = influencer.content_plan || DEFAULT_PLAN;
  const [editedPlan, setEditedPlan] = useState<ContentPlan>(plan);

  const isUserCreated = influencer.owner_type === "user" || influencer.owner_type === "user_created";

  const handleGeneratePlan = async (useAI: boolean) => {
    setGenerating(true);
    setShowSuccessFeedback(false);
    try {
      const { data, error } = await supabase.functions.invoke("generate-content-plan", {
        body: { influencerId: influencer.id, useAI },
      });
      
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      
      // Show success feedback with calendar link
      setShowSuccessFeedback(true);
      toast.success(useAI ? "Plano gerado com Nossa IA!" : "Plano atualizado com defaults do nicho!");
      
      onRefetch();
      queryClient.invalidateQueries({ queryKey: ["influencer", influencer.id] });
      queryClient.invalidateQueries({ queryKey: ["creator-calendar"] });
    } catch (error) {
      console.error("Error generating content plan:", error);
      toast.error("Erro ao gerar Content Plan");
    } finally {
      setGenerating(false);
    }
  };

  const handleSaveCustomPlan = async () => {
    setSaving(true);
    setShowSuccessFeedback(false);
    try {
      const { error } = await supabase
        .from("influencers")
        .update({
          content_plan: JSON.parse(JSON.stringify(editedPlan)),
          content_plan_source: "custom" as const,
          content_plan_generated_at: new Date().toISOString(),
        })
        .eq("id", influencer.id);

      if (error) throw error;
      
      // Show success feedback with calendar link
      setShowSuccessFeedback(true);
      toast.success("Regras do Content Plan salvas!");
      
      setIsCustomizing(false);
      onRefetch();
      queryClient.invalidateQueries({ queryKey: ["influencer", influencer.id] });
      queryClient.invalidateQueries({ queryKey: ["creator-calendar"] });
    } catch (error) {
      console.error("Error saving custom plan:", error);
      toast.error("Erro ao salvar Content Plan");
    } finally {
      setSaving(false);
    }
  };

  const updateMix = (format: keyof ContentPlan["weekly_mix"], value: number) => {
    setEditedPlan(prev => ({
      ...prev,
      weekly_mix: { ...prev.weekly_mix, [format]: value },
    }));
  };

  const toggleDay = (day: number) => {
    setEditedPlan(prev => ({
      ...prev,
      posting_days: prev.posting_days.includes(day)
        ? prev.posting_days.filter(d => d !== day)
        : [...prev.posting_days, day].sort(),
    }));
  };

  const totalWeeklyContent = Object.values(editedPlan.weekly_mix).reduce((a, b) => a + b, 0);

  return (
    <div className="space-y-6">
      {/* Strategic Explanation Banner */}
      <Alert className="bg-primary/5 border-primary/20">
        <Settings2 className="h-4 w-4 text-primary" />
        <AlertDescription className="text-sm">
          <strong className="text-foreground">Este plano define como a IA organiza o calendário, prioriza campanhas e gera conteúdo automaticamente.</strong>
          <br />
          <span className="text-muted-foreground">
            Alterações aqui impactam o calendário futuro. Conteúdos já agendados ou publicados não são afetados.
          </span>
        </AlertDescription>
      </Alert>

      {/* Success Feedback */}
      {showSuccessFeedback && (
        <Alert className="bg-green-500/10 border-green-500/30">
          <CheckCircle className="h-4 w-4 text-green-500" />
          <AlertDescription className="flex items-center justify-between w-full">
            <span className="text-green-700 dark:text-green-400">
              <strong>Plano salvo.</strong> O calendário será organizado automaticamente com base nessas regras.
            </span>
            {isUserCreated && (
              <Button 
                size="sm" 
                variant="outline"
                className="ml-4 border-green-500/50 text-green-600 hover:bg-green-500/10"
                onClick={() => navigate("/account")}
              >
                Ver calendário
                <ArrowRight className="h-4 w-4 ml-1" />
              </Button>
            )}
          </AlertDescription>
        </Alert>
      )}

      {/* Header with source info */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Settings2 className="h-5 w-5 text-muted-foreground" />
              Configuração Estratégica
              {influencer.content_plan_source === "ai_default" && (
                <Badge variant="secondary" className="gap-1">
                  <Sparkles className="h-3 w-3" />
                  AI Suggested
                </Badge>
              )}
              {influencer.content_plan_source === "custom" && (
                <Badge variant="outline">Customizado</Badge>
              )}
              {!influencer.content_plan && (
                <Badge variant="destructive">Não configurado</Badge>
              )}
            </CardTitle>
            <CardDescription>
              {influencer.content_plan_generated_at 
                ? `Regras atualizadas em ${new Date(influencer.content_plan_generated_at).toLocaleDateString("pt-BR")}`
                : "Define como a IA gera e organiza o conteúdo deste influencer"}
            </CardDescription>
          </div>
          <div className="flex gap-2">
            {!isCustomizing ? (
              <>
                <Button
                  variant="outline"
                  onClick={() => handleGeneratePlan(false)}
                  disabled={generating}
                  className="gap-2"
                >
                  <RefreshCw className={`h-4 w-4 ${generating ? "animate-spin" : ""}`} />
                  Usar Default do Nicho
                </Button>
                <Button
                  onClick={() => handleGeneratePlan(true)}
                  disabled={generating}
                  className="gap-2"
                >
                  <Sparkles className="h-4 w-4" />
                  Gerar com Nossa IA
                </Button>
                {influencer.content_plan && (
                  <Button
                    variant="secondary"
                    onClick={() => {
                      setEditedPlan(plan);
                      setIsCustomizing(true);
                      setShowSuccessFeedback(false);
                    }}
                  >
                    Customizar
                  </Button>
                )}
              </>
            ) : (
              <>
                <Button variant="outline" onClick={() => setIsCustomizing(false)}>
                  Cancelar
                </Button>
                <Button onClick={handleSaveCustomPlan} disabled={saving} className="gap-2">
                  <Save className="h-4 w-4" />
                  Salvar Regras
                </Button>
              </>
            )}
          </div>
        </CardHeader>
      </Card>

      {/* Content Plan Details */}
      {(influencer.content_plan || isCustomizing) && (
        <div className="grid gap-6 md:grid-cols-2">
          {/* Weekly Mix */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Calendar className="h-5 w-5" />
                Mix Semanal
              </CardTitle>
              <CardDescription>
                Define a distribuição de formatos: {totalWeeklyContent} conteúdos/semana
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {Object.entries(isCustomizing ? editedPlan.weekly_mix : plan.weekly_mix).map(([format, count]) => (
                <div key={format} className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label className="flex items-center gap-2">
                      {FORMAT_ICONS[format]}
                      {FORMAT_LABELS[format] || format}
                    </Label>
                    <span className="font-medium">{count}/semana</span>
                  </div>
                  {isCustomizing && (
                    <Slider
                      value={[count]}
                      onValueChange={([v]) => updateMix(format as keyof ContentPlan["weekly_mix"], v)}
                      min={0}
                      max={7}
                      step={1}
                      className="w-full"
                    />
                  )}
                </div>
              ))}
            </CardContent>
          </Card>

          {/* Posting Schedule */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Clock className="h-5 w-5" />
                Janelas de Horário
              </CardTitle>
              <CardDescription>
                A IA usará esses horários para agendar conteúdo
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Days of week */}
              <div className="space-y-2">
                <Label>Dias Permitidos para Postagem</Label>
                <div className="flex gap-1">
                  {DAYS.map((day, idx) => (
                    <Button
                      key={idx}
                      variant={(isCustomizing ? editedPlan : plan).posting_days.includes(idx) ? "default" : "outline"}
                      size="sm"
                      className="flex-1"
                      disabled={!isCustomizing}
                      onClick={() => isCustomizing && toggleDay(idx)}
                    >
                      {day}
                    </Button>
                  ))}
                </div>
              </div>

              {/* Time windows */}
              <div className="space-y-3">
                <Label>Horários por Tipo de Conteúdo</Label>
                {Object.entries((isCustomizing ? editedPlan : plan).best_times).map(([type, times]) => (
                  <div key={type} className="flex items-center gap-2">
                    <span className="text-sm text-muted-foreground w-12 capitalize">{type}:</span>
                    {isCustomizing ? (
                      <>
                        <Input
                          type="time"
                          value={times.start}
                          onChange={(e) => setEditedPlan(prev => ({
                            ...prev,
                            best_times: {
                              ...prev.best_times,
                              [type]: { ...prev.best_times[type as keyof typeof prev.best_times], start: e.target.value },
                            },
                          }))}
                          className="w-28"
                        />
                        <span>até</span>
                        <Input
                          type="time"
                          value={times.end}
                          onChange={(e) => setEditedPlan(prev => ({
                            ...prev,
                            best_times: {
                              ...prev.best_times,
                              [type]: { ...prev.best_times[type as keyof typeof prev.best_times], end: e.target.value },
                            },
                          }))}
                          className="w-28"
                        />
                      </>
                    ) : (
                      <span className="text-sm">{times.start} - {times.end}</span>
                    )}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Advanced Settings */}
          <Card className="md:col-span-2">
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Settings2 className="h-5 w-5" />
                Regras de Geração
              </CardTitle>
              <CardDescription>
                Controla como a IA decide a sequência e variedade de conteúdo
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4 md:grid-cols-2">
              <div className="flex items-center justify-between">
                <div>
                  <Label>Variedade de Formatos</Label>
                  <p className="text-sm text-muted-foreground">IA evita repetir o mesmo formato</p>
                </div>
                <Switch
                  checked={(isCustomizing ? editedPlan : plan).format_variety}
                  onCheckedChange={(v) => isCustomizing && setEditedPlan(prev => ({ ...prev, format_variety: v }))}
                  disabled={!isCustomizing}
                />
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <Label>Anti-Repetição Consecutiva</Label>
                  <p className="text-sm text-muted-foreground">Nunca 2 formatos iguais seguidos</p>
                </div>
                <Switch
                  checked={(isCustomizing ? editedPlan : plan).avoid_consecutive_same_format}
                  onCheckedChange={(v) => isCustomizing && setEditedPlan(prev => ({ ...prev, avoid_consecutive_same_format: v }))}
                  disabled={!isCustomizing}
                />
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <Label>Rotação de Pilares</Label>
                  <p className="text-sm text-muted-foreground">Como distribuir os temas</p>
                </div>
                <Badge variant="secondary">{(isCustomizing ? editedPlan : plan).pillars_rotation}</Badge>
              </div>
            </CardContent>
          </Card>

          {/* AI Reasoning */}
          {plan.reasoning && (
            <Card className="md:col-span-2">
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Sparkles className="h-5 w-5" />
                  Raciocínio da IA
                </CardTitle>
                <CardDescription>
                  Explicação de por que essas regras foram sugeridas
                </CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">{plan.reasoning}</p>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* Empty state */}
      {!influencer.content_plan && !isCustomizing && (
        <Card>
          <CardContent className="py-12 text-center">
            <Settings2 className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
            <h3 className="text-lg font-medium mb-2">Nenhuma configuração definida</h3>
            <p className="text-muted-foreground mb-4 max-w-md mx-auto">
              O Content Plan define as regras que a IA usa para organizar o calendário e gerar conteúdo.
              <br />
              Clique em "Gerar com Nossa IA" para criar regras personalizadas, 
              ou "Usar Default do Nicho" para aplicar as melhores práticas de {influencer.niche}.
            </p>
            <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
              <Info className="h-4 w-4" />
              <span>A execução do conteúdo acontece no Calendário, não aqui.</span>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Explanatory footer for platform admin */}
      {influencer.owner_type === "platform" && (
        <Alert className="bg-muted/50 border-border">
          <Info className="h-4 w-4" />
          <AlertDescription className="text-sm text-muted-foreground">
            <strong>Nota para Admin:</strong> Este Content Plan funciona como manual editorial da IA.
            Ele governa o comportamento de geração, mas não executa posts diretamente.
            A execução acontece via Scheduler → Calendário → Content Items.
          </AlertDescription>
        </Alert>
      )}
    </div>
  );
}
