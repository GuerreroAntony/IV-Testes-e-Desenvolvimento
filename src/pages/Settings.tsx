import { useState, useEffect } from "react";
import { Settings as SettingsIcon, Shield, FileText, Globe, Zap, Image, Link2, Building2, FlaskConical, Coins, Plus } from "lucide-react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useActivityLogs } from "@/hooks/useActivityLogs";
import { useSettings, useUpdateSettings } from "@/hooks/useSettings";
import { format } from "date-fns";
import { useLanguage } from "@/contexts/LanguageContext";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { AccessControlSection } from "@/components/settings/AccessControlSection";
import { IntegrationsSection } from "@/components/settings/IntegrationsSection";
import { BrandManagementSection } from "@/components/settings/BrandManagementSection";
import { useInfluencers } from "@/hooks/useInfluencers";
import { useInitializeSimulatedMetrics } from "@/hooks/useSimulatedMetrics";
import { CreditsBalanceDisplay } from "@/components/campaign/CreditsBalanceDisplay";
import { useCreditsBalance, useAddCredits, useCreditTransactions } from "@/hooks/useB2CCredits";
import { formatCredits } from "@/lib/b2cCredits";

const Settings = () => {
  const { data: logs } = useActivityLogs();
  const { data: settings, isLoading: settingsLoading } = useSettings();
  const { data: influencers } = useInfluencers();
  const updateSettings = useUpdateSettings();
  const initializeMetrics = useInitializeSimulatedMetrics();
  const { data: credits } = useCreditsBalance();
  const { data: transactions } = useCreditTransactions(10);
  const addCredits = useAddCredits();
  const { t } = useLanguage();
  const [addCreditsAmount, setAddCreditsAmount] = useState(50);

  const [platformLanguage, setPlatformLanguage] = useState("pt-BR");
  const [defaultInfluencerLanguage, setDefaultInfluencerLanguage] = useState("pt-BR");
  const [autoGenerateContent, setAutoGenerateContent] = useState(true);
  const [autoGenerateVisual, setAutoGenerateVisual] = useState(true);
  const [autoSchedulePosts, setAutoSchedulePosts] = useState(true);
  const [autoApproveAll, setAutoApproveAll] = useState(true);
  const [visualProviderDefault, setVisualProviderDefault] = useState("LovableAI");
  const [maxVisualJobsPerRun, setMaxVisualJobsPerRun] = useState(10);
  const [isRunningMasterRunner, setIsRunningMasterRunner] = useState(false);
  
  // Economy mode settings
  const [economyMode, setEconomyMode] = useState(true);
  const [maxCaptionShort, setMaxCaptionShort] = useState(180);
  const [maxCaptionMedium, setMaxCaptionMedium] = useState(420);
  const [maxCaptionLong, setMaxCaptionLong] = useState(800);
  const [storyScreenChars, setStoryScreenChars] = useState(60);
  const [reelScriptChars, setReelScriptChars] = useState(320);
  const [enableVideoGeneration, setEnableVideoGeneration] = useState(false);
  const [defaultVisualMixProfile, setDefaultVisualMixProfile] = useState("HumanLike");

  useEffect(() => {
    if (settings) {
      setPlatformLanguage(settings.platform_language || "pt-BR");
      setDefaultInfluencerLanguage(settings.default_influencer_language || "pt-BR");
      setAutoGenerateContent(settings.auto_generate_content !== false);
      setAutoGenerateVisual(settings.auto_generate_visual !== false);
      setAutoSchedulePosts(settings.auto_schedule_posts !== false);
      setAutoApproveAll(settings.auto_approve_all !== false);
      setVisualProviderDefault(settings.visual_provider_default || "LovableAI");
      setMaxVisualJobsPerRun(settings.max_visual_jobs_per_run || 10);
      // Economy mode
      setEconomyMode(settings.economy_mode !== false);
      setMaxCaptionShort(settings.max_caption_chars_short || 180);
      setMaxCaptionMedium(settings.max_caption_chars_medium || 420);
      setMaxCaptionLong(settings.max_caption_chars_long || 800);
      setStoryScreenChars(settings.story_screen_chars || 60);
      setReelScriptChars(settings.reel_script_chars || 320);
      setEnableVideoGeneration(settings.enable_video_generation === true);
      setDefaultVisualMixProfile(settings.default_visual_mix_profile || "HumanLike");
    }
  }, [settings]);

  const handleSaveLanguageSettings = () => {
    updateSettings.mutate({
      platform_language: platformLanguage,
      default_influencer_language: defaultInfluencerLanguage,
    });
  };

  const handleSaveAutomationSettings = () => {
    updateSettings.mutate({
      auto_generate_content: autoGenerateContent,
      auto_generate_visual: autoGenerateVisual,
      auto_schedule_posts: autoSchedulePosts,
      auto_approve_all: autoApproveAll,
      visual_provider_default: visualProviderDefault,
      max_visual_jobs_per_run: maxVisualJobsPerRun,
    });
  };

  const handleSaveEconomySettings = () => {
    updateSettings.mutate({
      economy_mode: economyMode,
      max_caption_chars_short: maxCaptionShort,
      max_caption_chars_medium: maxCaptionMedium,
      max_caption_chars_long: maxCaptionLong,
      story_screen_chars: storyScreenChars,
      reel_script_chars: reelScriptChars,
      enable_video_generation: enableVideoGeneration,
      default_visual_mix_profile: defaultVisualMixProfile,
    });
  };

  const handleRunMasterRunner = async () => {
    setIsRunningMasterRunner(true);
    try {
      const { data, error } = await supabase.functions.invoke('daily-master-runner');
      if (error) throw error;
      toast.success(`Master Runner completed! Content: ${data.stats?.content_generated?.feedposts || 0} posts, Visuals: ${data.stats?.visuals_generated || 0}, Scheduled: ${data.stats?.items_scheduled || 0}`);
    } catch (err) {
      toast.error(`Master Runner failed: ${err}`);
    } finally {
      setIsRunningMasterRunner(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6 animate-fade-in">
        {/* Header */}
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
            <SettingsIcon className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">{t("settings.title")}</h1>
            <p className="text-muted-foreground text-sm">
              {t("settings.description")}
            </p>
          </div>
        </div>

        <Tabs defaultValue="automation" className="space-y-6">
          <TabsList className="flex-wrap">
            <TabsTrigger value="automation">{t("settings.automation")}</TabsTrigger>
            <TabsTrigger value="economy">{t("settings.economy_formats")}</TabsTrigger>
            <TabsTrigger value="language">{t("settings.language")}</TabsTrigger>
            <TabsTrigger value="integrations" className="gap-1.5">
              <Link2 className="h-3.5 w-3.5" />
              {t("settings.integrations")}
            </TabsTrigger>
            <TabsTrigger value="brands" className="gap-1.5">
              <Building2 className="h-3.5 w-3.5" />
              {t("settings.brands") || "Marcas"}
            </TabsTrigger>
            <TabsTrigger value="b2c" className="gap-1.5">
              <FlaskConical className="h-3.5 w-3.5" />
              B2C Sandbox
            </TabsTrigger>
            <TabsTrigger value="safety">{t("settings.global_safety")}</TabsTrigger>
            <TabsTrigger value="access">{t("settings.access_control")}</TabsTrigger>
            <TabsTrigger value="logs">{t("settings.activity_logs")}</TabsTrigger>
          </TabsList>

          {/* Automation Tab */}
          <TabsContent value="automation" className="space-y-4">
            {/* Execution Mode - Most prominent */}
            <Card className={`border-2 ${settings?.auto_execution_enabled ? "border-green-500/50 bg-green-500/5" : "border-amber-500/50 bg-amber-500/5"}`}>
              <CardContent className="py-6">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className={`h-12 w-12 rounded-full flex items-center justify-center ${settings?.auto_execution_enabled ? "bg-green-500/20" : "bg-amber-500/20"}`}>
                      {settings?.auto_execution_enabled ? (
                        <Zap className="h-6 w-6 text-green-500" />
                      ) : (
                        <Shield className="h-6 w-6 text-amber-500" />
                      )}
                    </div>
                    <div>
                      <p className="text-lg font-semibold">
                        {settings?.auto_execution_enabled ? t("settings.execution_on") : t("settings.execution_off")}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {settings?.auto_execution_enabled 
                          ? t("settings.execution_on_desc")
                          : t("settings.execution_off_desc")}
                      </p>
                    </div>
                  </div>
                  <Switch 
                    checked={settings?.auto_execution_enabled || false}
                    onCheckedChange={(checked) => updateSettings.mutate({ auto_execution_enabled: checked })}
                    className="scale-125"
                  />
                </div>
                {!settings?.auto_execution_enabled && (
                  <div className="mt-4 p-3 rounded-lg bg-amber-500/10 border border-amber-500/20">
                    <p className="text-sm text-amber-600 dark:text-amber-400">
                      <strong>{t("settings.demo_mode")}:</strong> {t("settings.demo_mode_desc")}
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Zap className="h-5 w-5 text-primary" />
                  <CardTitle className="text-lg">{t("settings.automation_pipeline")}</CardTitle>
                </div>
                <CardDescription>
                  {t("settings.automation_pipeline_desc")}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="p-4 rounded-lg bg-primary/5 border border-primary/20">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-medium">{t("settings.run_master_runner")}</p>
                      <p className="text-sm text-muted-foreground">
                        {t("settings.run_master_runner_desc")}
                      </p>
                    </div>
                    <Button 
                      onClick={handleRunMasterRunner}
                      disabled={isRunningMasterRunner}
                      className="min-w-[140px]"
                    >
                      {isRunningMasterRunner ? t("common.running") : t("action.run_now")}
                    </Button>
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="flex items-center justify-between p-4 rounded-lg bg-muted/30">
                    <div>
                      <p className="font-medium">{t("settings.auto_generate_content")}</p>
                      <p className="text-sm text-muted-foreground">
                        {t("settings.auto_generate_content_desc")}
                      </p>
                    </div>
                    <Switch 
                      checked={autoGenerateContent}
                      onCheckedChange={setAutoGenerateContent}
                    />
                  </div>

                  <div className="flex items-center justify-between p-4 rounded-lg bg-muted/30">
                    <div>
                      <p className="font-medium">{t("settings.auto_generate_visual")}</p>
                      <p className="text-sm text-muted-foreground">
                        {t("settings.auto_generate_visual_desc")}
                      </p>
                    </div>
                    <Switch 
                      checked={autoGenerateVisual}
                      onCheckedChange={setAutoGenerateVisual}
                    />
                  </div>

                  <div className="flex items-center justify-between p-4 rounded-lg bg-muted/30">
                    <div>
                      <p className="font-medium">{t("settings.auto_schedule")}</p>
                      <p className="text-sm text-muted-foreground">
                        {t("settings.auto_schedule_desc")}
                      </p>
                    </div>
                    <Switch 
                      checked={autoSchedulePosts}
                      onCheckedChange={setAutoSchedulePosts}
                    />
                  </div>

                  <div className="flex items-center justify-between p-4 rounded-lg bg-muted/30">
                    <div>
                      <p className="font-medium">{t("settings.auto_approve")}</p>
                      <p className="text-sm text-muted-foreground">
                        {t("settings.auto_approve_desc")}
                      </p>
                    </div>
                    <Switch 
                      checked={autoApproveAll}
                      onCheckedChange={setAutoApproveAll}
                    />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label>{t("settings.visual_provider")}</Label>
                    <Select value={visualProviderDefault} onValueChange={setVisualProviderDefault}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="LovableAI">Influencer AI</SelectItem>
                        <SelectItem value="ExternalProvider">External Provider</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>{t("settings.max_visual_jobs")}</Label>
                    <Input 
                      type="number" 
                      value={maxVisualJobsPerRun}
                      onChange={(e) => setMaxVisualJobsPerRun(parseInt(e.target.value) || 10)}
                      min={1}
                      max={50}
                    />
                    <p className="text-xs text-muted-foreground">
                      {t("settings.max_visual_jobs_desc")}
                    </p>
                  </div>
                </div>

                <Button 
                  onClick={handleSaveAutomationSettings}
                  disabled={updateSettings.isPending}
                >
                  {updateSettings.isPending ? t("settings.saving") : t("settings.save_automation")}
                </Button>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Economy & Formats Tab */}
          <TabsContent value="economy" className="space-y-4">
            <Card>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Image className="h-5 w-5 text-primary" />
                  <CardTitle className="text-lg">{t("settings.economy_mode_title")}</CardTitle>
                </div>
                <CardDescription>
                  {t("settings.economy_mode_desc")}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="flex items-center justify-between p-4 rounded-lg bg-green-500/10 border border-green-500/20">
                  <div>
                    <p className="font-medium">{t("settings.economy_mode")}</p>
                    <p className="text-sm text-muted-foreground">
                      {t("settings.economy_toggle_desc")}
                    </p>
                  </div>
                  <Switch 
                    checked={economyMode}
                    onCheckedChange={setEconomyMode}
                  />
                </div>

                <div className="space-y-4">
                  <h4 className="font-medium">{t("settings.caption_limits")}</h4>
                  <div className="grid gap-4 sm:grid-cols-3">
                    <div className="space-y-2">
                      <Label>{t("settings.caption_short")}</Label>
                      <Input 
                        type="number" 
                        value={maxCaptionShort}
                        onChange={(e) => setMaxCaptionShort(parseInt(e.target.value) || 180)}
                        min={50}
                        max={500}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>{t("settings.caption_medium")}</Label>
                      <Input 
                        type="number" 
                        value={maxCaptionMedium}
                        onChange={(e) => setMaxCaptionMedium(parseInt(e.target.value) || 420)}
                        min={100}
                        max={1000}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>{t("settings.caption_long")}</Label>
                      <Input 
                        type="number" 
                        value={maxCaptionLong}
                        onChange={(e) => setMaxCaptionLong(parseInt(e.target.value) || 800)}
                        min={200}
                        max={2000}
                      />
                    </div>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label>{t("settings.story_screen")}</Label>
                    <Input 
                      type="number" 
                      value={storyScreenChars}
                      onChange={(e) => setStoryScreenChars(parseInt(e.target.value) || 60)}
                      min={30}
                      max={150}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>{t("settings.reel_script")}</Label>
                    <Input 
                      type="number" 
                      value={reelScriptChars}
                      onChange={(e) => setReelScriptChars(parseInt(e.target.value) || 320)}
                      min={100}
                      max={800}
                    />
                  </div>
                </div>

                <div className="space-y-4">
                  <h4 className="font-medium">{t("settings.visual_mix")}</h4>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label>{t("settings.visual_mix")}</Label>
                      <Select value={defaultVisualMixProfile} onValueChange={setDefaultVisualMixProfile}>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="HumanLike">Human-Like (Mix)</SelectItem>
                          <SelectItem value="StaticOnly">Static Only</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label>{t("settings.video_generation")}</Label>
                      <div className="flex items-center gap-2 pt-2">
                        <Switch 
                          checked={enableVideoGeneration}
                          onCheckedChange={setEnableVideoGeneration}
                        />
                        <span className="text-sm text-muted-foreground">
                          {enableVideoGeneration ? t("status.enabled") : t("status.disabled")}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                <Button 
                  onClick={handleSaveEconomySettings}
                  disabled={updateSettings.isPending}
                >
                  {updateSettings.isPending ? t("settings.saving") : t("settings.save_economy")}
                </Button>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Language Tab */}
          <TabsContent value="language" className="space-y-4">
            <Card>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Globe className="h-5 w-5" />
                  <CardTitle className="text-lg">{t("settings.language")}</CardTitle>
                </div>
                <CardDescription>
                  {t("settings.platform_language_desc")}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="space-y-2">
                  <Label>{t("settings.platform_language")}</Label>
                  <Select value={platformLanguage} onValueChange={setPlatformLanguage}>
                    <SelectTrigger className="w-full sm:w-64">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="pt-BR">{t("language.pt-BR")}</SelectItem>
                      <SelectItem value="en-US">{t("language.en-US")}</SelectItem>
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">
                    {t("settings.platform_language_desc")}
                  </p>
                </div>

                <div className="space-y-2">
                  <Label>{t("settings.default_influencer_language")}</Label>
                  <Select value={defaultInfluencerLanguage} onValueChange={setDefaultInfluencerLanguage}>
                    <SelectTrigger className="w-full sm:w-64">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="pt-BR">{t("language.pt-BR")}</SelectItem>
                      <SelectItem value="en-US">{t("language.en-US")}</SelectItem>
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">
                    {t("settings.language_hint")}
                  </p>
                </div>

                <Button 
                  onClick={handleSaveLanguageSettings}
                  disabled={updateSettings.isPending}
                >
                  {updateSettings.isPending 
                    ? (platformLanguage === "pt-BR" ? "Salvando..." : "Saving...")
                    : t("action.save")}
                </Button>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Integrations Tab */}
          <TabsContent value="integrations" className="space-y-4">
            <IntegrationsSection />
          </TabsContent>

          {/* Brands Tab */}
          <TabsContent value="brands" className="space-y-4">
            <BrandManagementSection />
          </TabsContent>

          {/* B2C Sandbox Tab */}
          <TabsContent value="b2c" className="space-y-4">
            <Card className={`border-2 ${settings?.b2c_sandbox_mode ? "border-purple-500/50 bg-purple-500/5" : "border-muted"}`}>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <FlaskConical className="h-5 w-5 text-purple-500" />
                  <CardTitle className="text-lg">Modo B2C Sandbox</CardTitle>
                </div>
                <CardDescription>
                  Ativar métricas simuladas para demonstração da plataforma
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="flex items-center justify-between p-4 rounded-lg bg-purple-500/10 border border-purple-500/20">
                  <div>
                    <p className="font-medium">Ativar Modo B2C Sandbox</p>
                    <p className="text-sm text-muted-foreground">
                      Quando ativo, todos os influenciadores exibirão métricas simuladas (seguidores, alcance, visualizações, engajamento)
                    </p>
                  </div>
                  <Switch 
                    checked={settings?.b2c_sandbox_mode || false}
                    onCheckedChange={(checked) => {
                      updateSettings.mutate({ b2c_sandbox_mode: checked });
                      if (checked && influencers?.length) {
                        // Initialize simulated metrics for all influencers
                        initializeMetrics.mutate(
                          influencers.map(inf => ({ id: inf.id, niche: inf.niche })),
                          {
                            onSuccess: () => toast.success("Métricas simuladas geradas para todos os influenciadores!"),
                            onError: (err) => toast.error(`Erro ao gerar métricas: ${err.message}`)
                          }
                        );
                      }
                    }}
                    className="scale-125"
                  />
                </div>

                {settings?.b2c_sandbox_mode && (
                  <div className="space-y-4">
                    <div className="p-4 rounded-lg bg-muted/30">
                      <h4 className="font-medium mb-2">Métricas Simuladas Ativas</h4>
                      <ul className="text-sm text-muted-foreground space-y-1">
                        <li>• <strong>Seguidores:</strong> Números realistas baseados no tier do influenciador</li>
                        <li>• <strong>Alcance estimado:</strong> Calculado com base no engajamento</li>
                        <li>• <strong>Visualizações estimadas:</strong> Derivadas do alcance</li>
                        <li>• <strong>Engajamento estimado:</strong> Taxa baseada no nicho</li>
                      </ul>
                    </div>

                    <div className="p-4 rounded-lg bg-muted/30">
                      <h4 className="font-medium mb-2">Tiers Automáticos</h4>
                      <p className="text-sm text-muted-foreground mb-2">
                        Os influenciadores são automaticamente categorizados:
                      </p>
                      <div className="flex gap-2 flex-wrap">
                        <span className="px-2 py-1 rounded text-xs bg-blue-500/20 text-blue-600">Micro (&lt;5K)</span>
                        <span className="px-2 py-1 rounded text-xs bg-green-500/20 text-green-600">Médio (50K-300K)</span>
                        <span className="px-2 py-1 rounded text-xs bg-purple-500/20 text-purple-600">Super (&gt;1M)</span>
                      </div>
                    </div>

                    <Button 
                      variant="outline"
                      onClick={() => {
                        if (influencers?.length) {
                          initializeMetrics.mutate(
                            influencers.map(inf => ({ id: inf.id, niche: inf.niche })),
                            {
                              onSuccess: () => toast.success("Métricas regeneradas!"),
                              onError: (err) => toast.error(`Erro: ${err.message}`)
                            }
                          );
                        }
                      }}
                      disabled={initializeMetrics.isPending}
                    >
                      {initializeMetrics.isPending ? "Regenerando..." : "Regenerar Métricas"}
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Credits Card */}
            <Card>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Coins className="h-5 w-5 text-amber-500" />
                  <CardTitle className="text-lg">Créditos B2C</CardTitle>
                </div>
                <CardDescription>
                  Sistema de créditos para campanhas self-service (1 crédito = R$ 1,00)
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <CreditsBalanceDisplay 
                  variant="full" 
                  isSandboxMode={settings?.b2c_sandbox_mode || false} 
                />

                <div className="flex items-center gap-2">
                  <Input 
                    type="number" 
                    value={addCreditsAmount}
                    onChange={(e) => setAddCreditsAmount(Number(e.target.value))}
                    min={1}
                    className="w-24"
                  />
                  <Button 
                    variant="outline"
                    onClick={() => addCredits.mutate({ amount: addCreditsAmount, reason: "Créditos adicionados manualmente" })}
                    disabled={addCredits.isPending}
                  >
                    <Plus className="h-4 w-4 mr-2" />
                    Adicionar Créditos
                  </Button>
                </div>

                {transactions && transactions.length > 0 && (
                  <div className="mt-4">
                    <h4 className="font-medium mb-2 text-sm">Últimas Transações</h4>
                    <div className="space-y-1 max-h-40 overflow-y-auto">
                      {transactions.map((tx: any) => (
                        <div key={tx.id} className="flex justify-between text-xs p-2 bg-muted/30 rounded">
                          <span className="truncate flex-1">{tx.description}</span>
                          <span className={tx.amount > 0 ? "text-green-600" : "text-red-600"}>
                            {tx.amount > 0 ? "+" : ""}{formatCredits(tx.amount)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Global Safety Tab */}
          <TabsContent value="safety" className="space-y-4">
            <Card>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Shield className="h-5 w-5" />
                  <CardTitle className="text-lg">Global Safety Limits</CardTitle>
                </div>
                <CardDescription>System-wide safety controls</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="flex items-center justify-between p-4 rounded-lg bg-muted/30">
                  <div>
                    <p className="font-medium">Emergency Kill Switch</p>
                    <p className="text-sm text-muted-foreground">
                      Pause all influencer activity immediately
                    </p>
                  </div>
                  <Switch />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label>Max Total Posts Per Day</Label>
                    <Input type="number" defaultValue={10} min={1} />
                  </div>
                  <div className="space-y-2">
                    <Label>Max Total Replies Per Day</Label>
                    <Input type="number" defaultValue={50} min={0} />
                  </div>
                </div>

                <div className="flex items-center justify-between p-4 rounded-lg bg-muted/30">
                  <div>
                    <p className="font-medium">Auto-pause on Unusual Activity</p>
                    <p className="text-sm text-muted-foreground">
                      Automatically pause if engagement patterns are abnormal
                    </p>
                  </div>
                  <Switch defaultChecked />
                </div>

                <Button>Save Global Settings</Button>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Activity Logs Tab */}
          <TabsContent value="logs" className="space-y-4">
            <Card>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <FileText className="h-5 w-5" />
                  <CardTitle className="text-lg">Activity Logs</CardTitle>
                </div>
                <CardDescription>Recent system activity and events</CardDescription>
              </CardHeader>
              <CardContent>
                {!logs || logs.length === 0 ? (
                  <p className="text-center py-8 text-muted-foreground">
                    No activity logs yet
                  </p>
                ) : (
                  <div className="space-y-2 max-h-96 overflow-auto">
                    {logs.map((log) => (
                      <div
                        key={log.id}
                        className="flex items-center justify-between p-3 rounded-lg bg-muted/30"
                      >
                        <div className="flex items-center gap-3">
                          <span className={`w-2 h-2 rounded-full ${
                            log.event_type === "Error" ? "bg-destructive" :
                            log.event_type === "Paused" ? "bg-warning" :
                            "bg-success"
                          }`} />
                          <div>
                            <p className="text-sm font-medium">{log.event_type}</p>
                            <p className="text-xs text-muted-foreground">{log.message}</p>
                          </div>
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {format(new Date(log.created_at), "MMM d, HH:mm")}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Access Control Tab */}
          <TabsContent value="access" className="space-y-4">
            <AccessControlSection />
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
};

export default Settings;
