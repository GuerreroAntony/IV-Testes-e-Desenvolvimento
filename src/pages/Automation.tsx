import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { 
  Power, 
  Pause, 
  Play, 
  Factory, 
  Image, 
  Calendar,
  AlertTriangle,
  Clock,
  CheckCircle2,
  FlaskConical,
  Rocket
} from "lucide-react";
import { useSettings, useUpdateSettings } from "@/hooks/useSettings";
import { useLanguage } from "@/contexts/LanguageContext";
import { useState, useEffect } from "react";
import { toast } from "sonner";
import { formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";

export default function Automation() {
  const { data: settings, isLoading } = useSettings();
  const updateSettings = useUpdateSettings();
  const { t, language } = useLanguage();
  const [pauseReason, setPauseReason] = useState("");

  useEffect(() => {
    if (settings?.pause_reason) {
      setPauseReason(settings.pause_reason);
    }
  }, [settings?.pause_reason]);

  if (isLoading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center py-20">
          <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full" />
        </div>
      </DashboardLayout>
    );
  }

  if (!settings) return null;

  const isPaused = !settings.automation_enabled;
  const isTestMode = !settings.auto_generate_content;
  const dateLocale = language === "pt-BR" ? ptBR : undefined;

  const handleToggle = async (field: keyof typeof settings, value: boolean) => {
    await updateSettings.mutateAsync({ [field]: value } as any);
  };

  const handleEnableTestMode = async () => {
    await updateSettings.mutateAsync({
      auto_generate_content: false,
      automation_enabled: true,
      content_factory_enabled: true,
      visual_factory_enabled: true,
      scheduler_enabled: true,
    } as any);
    toast.success("🧪 Modo Teste ativado! Geração automática pausada, campanhas continuam funcionando.");
  };

  const handleEnableProductionMode = async () => {
    await updateSettings.mutateAsync({
      auto_generate_content: true,
      automation_enabled: true,
      content_factory_enabled: true,
      visual_factory_enabled: true,
      scheduler_enabled: true,
    } as any);
    toast.success("🚀 Modo Produção ativado! Geração automática diária retomada.");
  };

  const handlePauseAll = async () => {
    await updateSettings.mutateAsync({
      automation_enabled: false,
      content_factory_enabled: false,
      visual_factory_enabled: false,
      scheduler_enabled: false,
      pause_reason: pauseReason || (language === "pt-BR" ? "Pausa manual" : "Manual pause"),
      paused_at: new Date().toISOString(),
    } as any);
    toast.warning(t("msg.automation_paused"));
  };

  const handleResumeAll = async () => {
    await updateSettings.mutateAsync({
      automation_enabled: true,
      content_factory_enabled: true,
      visual_factory_enabled: true,
      scheduler_enabled: true,
      pause_reason: null,
      paused_at: null,
    } as any);
    toast.success(t("automation.resume_all"));
  };

  const pausedDuration = settings.paused_at 
    ? formatDistanceToNow(new Date(settings.paused_at), { addSuffix: false, locale: dateLocale })
    : null;

  return (
    <DashboardLayout>
      <div className="space-y-6 animate-fade-in">
        {/* Header */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-3">
            <div className={`h-12 w-12 rounded-xl flex items-center justify-center ${isPaused ? 'bg-destructive/10' : 'bg-primary/10'}`}>
              <Power className={`h-6 w-6 ${isPaused ? 'text-destructive' : 'text-primary'}`} />
            </div>
            <div>
              <h1 className="text-2xl font-semibold tracking-tight flex items-center gap-3">
                {t("automation.controls")}
                {isPaused && (
                  <Badge variant="destructive" className="animate-pulse text-sm">
                    {t("msg.automation_paused").toUpperCase()}
                  </Badge>
                )}
              </h1>
              <p className="text-muted-foreground">
                {t("automation.control_desc")}
              </p>
            </div>
          </div>
        </div>

        {/* Test Mode / Production Mode Toggle */}
        <Card className={`border-2 ${isTestMode ? 'border-amber-500/50 bg-amber-500/5' : 'border-green-500/50 bg-green-500/5'}`}>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className={`h-12 w-12 rounded-xl flex items-center justify-center ${isTestMode ? 'bg-amber-500/20' : 'bg-green-500/20'}`}>
                  {isTestMode ? (
                    <FlaskConical className="h-6 w-6 text-amber-500" />
                  ) : (
                    <Rocket className="h-6 w-6 text-green-500" />
                  )}
                </div>
                <div>
                  <CardTitle className="text-lg flex items-center gap-2">
                    {isTestMode ? "Modo Teste" : "Modo Produção"}
                    <Badge className={isTestMode ? "bg-amber-500/20 text-amber-600 border-amber-500/30" : "bg-green-500/20 text-green-600 border-green-500/30"}>
                      {isTestMode ? "ATIVO" : "ATIVO"}
                    </Badge>
                  </CardTitle>
                  <CardDescription>
                    {isTestMode 
                      ? "Geração automática pausada. Campanhas e ações manuais continuam funcionando."
                      : "Geração automática diária ativa para todos os influenciadores."}
                  </CardDescription>
                </div>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col sm:flex-row gap-3">
              {isTestMode ? (
                <>
                  <div className="flex-1 p-3 rounded-lg bg-amber-500/10 border border-amber-500/20">
                    <p className="text-sm text-amber-700 dark:text-amber-400">
                      <strong>✓ Economia de créditos:</strong> Sem geração diária automática
                      <br />
                      <strong>✓ Campanhas:</strong> Funcionando normalmente via página pública
                      <br />
                      <strong>✓ Ações manuais:</strong> Botões de gerar conteúdo funcionam
                    </p>
                  </div>
                  <Button 
                    onClick={handleEnableProductionMode}
                    disabled={updateSettings.isPending}
                    className="gap-2 bg-green-600 hover:bg-green-700"
                  >
                    <Rocket className="h-4 w-4" />
                    Ativar Produção
                  </Button>
                </>
              ) : (
                <>
                  <div className="flex-1 p-3 rounded-lg bg-green-500/10 border border-green-500/20">
                    <p className="text-sm text-green-700 dark:text-green-400">
                      <strong>✓ Geração diária:</strong> Conteúdo criado automaticamente
                      <br />
                      <strong>✓ Campanhas:</strong> Funcionando normalmente
                      <br />
                      <strong>✓ Consumo de créditos:</strong> Normal (diário)
                    </p>
                  </div>
                  <Button 
                    onClick={handleEnableTestMode}
                    disabled={updateSettings.isPending}
                    variant="outline"
                    className="gap-2 border-amber-500 text-amber-600 hover:bg-amber-500/10"
                  >
                    <FlaskConical className="h-4 w-4" />
                    Ativar Modo Teste
                  </Button>
                </>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Paused Status Banner */}
        {isPaused && settings.paused_at && (
          <Card className="border-destructive/50 bg-destructive/5">
            <CardContent className="p-4">
              <div className="flex items-center gap-4">
                <AlertTriangle className="h-8 w-8 text-destructive" />
                <div className="flex-1">
                  <p className="font-semibold text-destructive">{t("automation.paused_banner")}</p>
                  <p className="text-sm text-muted-foreground">
                    {t("automation.paused_ago")} {pausedDuration}
                    {settings.pause_reason && ` • ${t("automation.reason")}: ${settings.pause_reason}`}
                  </p>
                </div>
                <Button onClick={handleResumeAll} disabled={updateSettings.isPending} className="gap-2">
                  <Play className="h-4 w-4" />
                  {t("automation.resume_all")}
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Quick Actions */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">{t("automation.quick_actions")}</CardTitle>
            <CardDescription>
              {t("automation.quick_actions_desc")}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-col sm:flex-row gap-4">
              <div className="flex-1">
                <Label htmlFor="pause-reason" className="text-sm text-muted-foreground">
                  {t("automation.pause_reason_label")}
                </Label>
                <Input
                  id="pause-reason"
                  placeholder={t("automation.pause_reason_placeholder")}
                  value={pauseReason}
                  onChange={(e) => setPauseReason(e.target.value)}
                  className="mt-1"
                />
              </div>
              <div className="flex items-end gap-2">
                {isPaused ? (
                  <Button 
                    onClick={handleResumeAll} 
                    size="lg"
                    className="gap-2"
                    disabled={updateSettings.isPending}
                  >
                    <Play className="h-4 w-4" />
                    {t("automation.resume_all")}
                  </Button>
                ) : (
                  <Button 
                    onClick={handlePauseAll} 
                    size="lg"
                    variant="destructive"
                    className="gap-2"
                    disabled={updateSettings.isPending}
                  >
                    <Pause className="h-4 w-4" />
                    {t("automation.pause_all")}
                  </Button>
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Module Toggles */}
        <div className="grid gap-4 md:grid-cols-2">
          {/* Global Automation */}
          <Card className={!settings.automation_enabled ? "border-destructive/30" : ""}>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className={`h-10 w-10 rounded-lg flex items-center justify-center ${settings.automation_enabled ? 'bg-primary/10' : 'bg-destructive/10'}`}>
                    <Power className={`h-5 w-5 ${settings.automation_enabled ? 'text-primary' : 'text-destructive'}`} />
                  </div>
                  <div>
                    <CardTitle className="text-base">{t("automation.global_automation")}</CardTitle>
                    <CardDescription className="text-xs">
                      {t("automation.master_switch_desc")}
                    </CardDescription>
                  </div>
                </div>
                <Switch
                  checked={settings.automation_enabled}
                  onCheckedChange={(v) => handleToggle("automation_enabled", v)}
                  disabled={updateSettings.isPending}
                />
              </div>
            </CardHeader>
            <CardContent className="pt-0">
              <div className="flex items-center gap-2 text-sm">
                {settings.automation_enabled ? (
                  <>
                    <CheckCircle2 className="h-4 w-4 text-green-500" />
                    <span className="text-green-600">{t("automation.active_all_can_run")}</span>
                  </>
                ) : (
                  <>
                    <AlertTriangle className="h-4 w-4 text-destructive" />
                    <span className="text-destructive">{t("automation.disabled_all_blocked")}</span>
                  </>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Content Factory */}
          <Card className={!settings.content_factory_enabled ? "opacity-60" : ""}>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-lg bg-blue-500/10 flex items-center justify-center">
                    <Factory className="h-5 w-5 text-blue-500" />
                  </div>
                  <div>
                    <CardTitle className="text-base">{t("automation.content_factory")}</CardTitle>
                    <CardDescription className="text-xs">
                      {t("automation.auto_content")}
                    </CardDescription>
                  </div>
                </div>
                <Switch
                  checked={settings.content_factory_enabled}
                  onCheckedChange={(v) => handleToggle("content_factory_enabled", v)}
                  disabled={updateSettings.isPending || !settings.automation_enabled}
                />
              </div>
            </CardHeader>
            <CardContent className="pt-0">
              <p className="text-xs text-muted-foreground">
                {!settings.automation_enabled 
                  ? t("automation.requires_global")
                  : settings.content_factory_enabled 
                    ? t("automation.will_generate_daily")
                    : t("automation.content_paused")}
              </p>
            </CardContent>
          </Card>

          {/* Visual Factory */}
          <Card className={!settings.visual_factory_enabled ? "opacity-60" : ""}>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-lg bg-purple-500/10 flex items-center justify-center">
                    <Image className="h-5 w-5 text-purple-500" />
                  </div>
                  <div>
                    <CardTitle className="text-base">{t("automation.visual_factory")}</CardTitle>
                    <CardDescription className="text-xs">
                      {t("automation.auto_visual")}
                    </CardDescription>
                  </div>
                </div>
                <Switch
                  checked={settings.visual_factory_enabled}
                  onCheckedChange={(v) => handleToggle("visual_factory_enabled", v)}
                  disabled={updateSettings.isPending || !settings.automation_enabled}
                />
              </div>
            </CardHeader>
            <CardContent className="pt-0">
              <p className="text-xs text-muted-foreground">
                {!settings.automation_enabled 
                  ? t("automation.requires_global")
                  : settings.visual_factory_enabled 
                    ? t("automation.will_process_queue")
                    : t("automation.visual_paused")}
              </p>
            </CardContent>
          </Card>

          {/* Scheduler */}
          <Card className={!settings.scheduler_enabled ? "opacity-60" : ""}>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-lg bg-green-500/10 flex items-center justify-center">
                    <Calendar className="h-5 w-5 text-green-500" />
                  </div>
                  <div>
                    <CardTitle className="text-base">{t("automation.scheduler")}</CardTitle>
                    <CardDescription className="text-xs">
                      {t("automation.auto_schedule")}
                    </CardDescription>
                  </div>
                </div>
                <Switch
                  checked={settings.scheduler_enabled}
                  onCheckedChange={(v) => handleToggle("scheduler_enabled", v)}
                  disabled={updateSettings.isPending || !settings.automation_enabled}
                />
              </div>
            </CardHeader>
            <CardContent className="pt-0">
              <p className="text-xs text-muted-foreground">
                {!settings.automation_enabled 
                  ? t("automation.requires_global")
                  : settings.scheduler_enabled 
                    ? t("automation.will_auto_schedule")
                    : t("automation.scheduling_paused")}
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Info Card */}
        <Card className="bg-muted/50 border-muted">
          <CardContent className="p-4">
            <div className="flex items-start gap-3">
              <Clock className="h-5 w-5 text-muted-foreground mt-0.5" />
              <div className="space-y-1">
                <p className="text-sm font-medium">{t("automation.how_it_works")}</p>
                <ul className="text-xs text-muted-foreground space-y-1">
                  <li>• {t("automation.info_1")}</li>
                  <li>• {t("automation.info_2")}</li>
                  <li>• {t("automation.info_3")}</li>
                  <li>• {t("automation.info_4")}</li>
                  <li>• {t("automation.info_5")}</li>
                </ul>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}