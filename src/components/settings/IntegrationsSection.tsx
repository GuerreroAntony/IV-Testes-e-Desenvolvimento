import { useState, useEffect } from "react";
import { 
  Instagram, 
  AlertCircle, 
  CheckCircle, 
  Loader2, 
  Key,
  Eye,
  EyeOff,
  Zap,
  Webhook,
  Globe,
  Clock,
  Play,
  Pause,
  MessageSquare,
  Send,
  RefreshCw,
  TestTube,
  Youtube,
  Music2,
  ExternalLink,
  Settings2,
  Mic,
  Video,
  Sparkles
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { useSettings, useUpdateSettings } from "@/hooks/useSettings";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useIntegrationCredits, formatCredits } from "@/hooks/useIntegrationCredits";
import { toast } from "sonner";
import { useLanguage } from "@/contexts/LanguageContext";
import { format } from "date-fns";
import { ptBR, enUS } from "date-fns/locale";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ShareboostIntegrationCard } from "@/components/settings/ShareboostIntegrationCard";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";

// Fetch all Instagram accounts
const useInstagramAccountsSummary = () => {
  return useQuery({
    queryKey: ["instagram-accounts-summary"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("instagram_accounts")
        .select(`
          id,
          ig_username,
          ig_user_id,
          is_connected,
          token_expires_at,
          updated_at,
          influencer:influencers(id, name, handle)
        `);

      if (error) throw error;
      return data;
    },
  });
};

// Platform Card Component
interface PlatformCardProps {
  name: string;
  icon: React.ReactNode;
  status: "connected" | "error" | "not_configured" | "preparing";
  statusLabel: string;
  executionEnabled: boolean;
  executionLabel: string;
  badge?: { text: string; variant: "preparing" | "active" | "error" };
  description?: string;
  details?: React.ReactNode;
  action?: React.ReactNode;
  onExecutionToggle?: (enabled: boolean) => void;
  disabled?: boolean;
}

function PlatformCard({
  name,
  icon,
  status,
  statusLabel,
  executionEnabled,
  executionLabel,
  badge,
  description,
  details,
  action,
  onExecutionToggle,
  disabled
}: PlatformCardProps) {
  const statusColors = {
    connected: "bg-green-500/10 text-green-600 border-green-500/30",
    error: "bg-red-500/10 text-red-600 border-red-500/30",
    not_configured: "bg-muted text-muted-foreground",
    preparing: "bg-amber-500/10 text-amber-600 border-amber-500/30"
  };

  const statusIcons = {
    connected: <CheckCircle className="h-3 w-3 mr-1" />,
    error: <AlertCircle className="h-3 w-3 mr-1" />,
    not_configured: null,
    preparing: <Clock className="h-3 w-3 mr-1" />
  };

  return (
    <Card className={disabled ? "opacity-60" : ""}>
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-muted/50">
              {icon}
            </div>
            <div>
              <CardTitle className="text-lg flex items-center gap-2">
                {name}
                {badge && (
                  <Badge 
                    variant="outline" 
                    className={
                      badge.variant === "preparing" 
                        ? "bg-amber-500/10 text-amber-600 border-amber-500/30 text-xs"
                        : badge.variant === "active"
                        ? "bg-green-500/10 text-green-600 border-green-500/30 text-xs"
                        : "bg-red-500/10 text-red-600 border-red-500/30 text-xs"
                    }
                  >
                    {badge.text}
                  </Badge>
                )}
              </CardTitle>
              {description && (
                <CardDescription className="text-xs mt-1">{description}</CardDescription>
              )}
            </div>
          </div>
          <Badge variant="outline" className={statusColors[status]}>
            {statusIcons[status]}
            {statusLabel}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Execution Toggle */}
        <div className="flex items-center justify-between p-3 rounded-lg bg-muted/30">
          <div className="flex items-center gap-2">
            {executionEnabled ? (
              <Play className="h-4 w-4 text-green-500" />
            ) : (
              <Pause className="h-4 w-4 text-muted-foreground" />
            )}
            <span className="text-sm font-medium">{executionLabel}</span>
          </div>
          <Switch 
            checked={executionEnabled}
            onCheckedChange={onExecutionToggle}
            disabled={disabled || !onExecutionToggle}
          />
        </div>

        {/* Details */}
        {details}

        {/* Action */}
        {action}
      </CardContent>
    </Card>
  );
}

export function IntegrationsSection() {
  const { language } = useLanguage();
  const isPtBr = language === "pt-BR";
  const { data: settings, isLoading: settingsLoading } = useSettings();
  const { data: instagramAccounts, isLoading: accountsLoading } = useInstagramAccountsSummary();
  const { data: integrationCredits, isLoading: creditsLoading, refetch: refetchCredits } = useIntegrationCredits();
  const { data: platformConnections } = useQuery({
    queryKey: ["platform-connections-summary"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("platform_connections")
        .select("id, influencer_id, platform, is_connected, is_enabled, platform_username");
      if (error) throw error;
      return data;
    },
  });
  const updateSettings = useUpdateSettings();

  const [showAppId, setShowAppId] = useState(false);
  const [testingConnection, setTestingConnection] = useState(false);
  const [expandedPlatform, setExpandedPlatform] = useState<string | null>("instagram");

  // Execution settings state
  const [autoExecutionEnabled, setAutoExecutionEnabled] = useState(false);
  const [executionMode, setExecutionMode] = useState("manual");
  const [maxInstagramPostsPerHour, setMaxInstagramPostsPerHour] = useState(3);

  // Allowed execution types
  const [allowReplyComments, setAllowReplyComments] = useState(false);
  const [allowReplyDMs, setAllowReplyDMs] = useState(false);

  // n8n settings state
  const [n8nIntegrationEnabled, setN8nIntegrationEnabled] = useState(false);
  const [n8nWebhookUrl, setN8nWebhookUrl] = useState("");
  const [n8nMode, setN8nMode] = useState<"dryrun" | "production">("dryrun");

  // Global defaults state
  const [defaultInfluencerLanguage, setDefaultInfluencerLanguage] = useState("pt-BR");

  useEffect(() => {
    if (settings) {
      setAutoExecutionEnabled((settings as any).auto_execution_enabled ?? false);
      setExecutionMode((settings as any).execution_mode ?? "manual");
      setMaxInstagramPostsPerHour((settings as any).max_instagram_posts_per_hour ?? 3);
      setN8nIntegrationEnabled((settings as any).n8n_integration_enabled ?? false);
      setN8nWebhookUrl((settings as any).n8n_webhook_url ?? "");
      setDefaultInfluencerLanguage(settings.default_influencer_language ?? "pt-BR");
    }
  }, [settings]);

  const handleSaveExecutionSettings = () => {
    updateSettings.mutate({
      auto_execution_enabled: autoExecutionEnabled,
      execution_mode: executionMode,
      max_instagram_posts_per_hour: maxInstagramPostsPerHour,
    } as any);
  };

  const handleSaveN8nSettings = () => {
    updateSettings.mutate({
      n8n_integration_enabled: n8nIntegrationEnabled,
      n8n_webhook_url: n8nWebhookUrl || null,
    } as any);
  };

  const handleTestN8nConnection = async () => {
    if (!n8nWebhookUrl) {
      toast.error(isPtBr ? "Configure a URL do webhook primeiro" : "Configure webhook URL first");
      return;
    }

    setTestingConnection(true);
    try {
      await fetch(n8nWebhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        mode: "no-cors",
        body: JSON.stringify({ 
          type: "test",
          timestamp: new Date().toISOString(),
          source: "influencers-os"
        }),
      });
      
      toast.success(isPtBr 
        ? "Requisição enviada! Verifique o histórico do n8n." 
        : "Request sent! Check n8n history."
      );
    } catch (error) {
      toast.error(isPtBr ? "Falha ao testar conexão" : "Failed to test connection");
    } finally {
      setTestingConnection(false);
    }
  };

  const formatDate = (dateStr: string) => {
    return format(new Date(dateStr), "dd/MM/yyyy HH:mm", { 
      locale: isPtBr ? ptBR : enUS 
    });
  };

  // Calculate connection stats
  const connectedAccounts = instagramAccounts?.filter(a => a.is_connected) || [];
  const expiredAccounts = connectedAccounts.filter(a => 
    a.token_expires_at && new Date(a.token_expires_at) < new Date()
  );
  const healthyAccounts = connectedAccounts.filter(a => 
    !a.token_expires_at || new Date(a.token_expires_at) > new Date()
  );

  // Determine Instagram status
  const getInstagramStatus = (): "connected" | "error" | "not_configured" => {
    if (connectedAccounts.length === 0) return "not_configured";
    if (expiredAccounts.length > 0) return "error";
    return "connected";
  };

  const getInstagramStatusLabel = () => {
    const status = getInstagramStatus();
    if (status === "not_configured") return isPtBr ? "Não configurado" : "Not configured";
    if (status === "error") return isPtBr ? `${expiredAccounts.length} token(s) expirado(s)` : `${expiredAccounts.length} expired token(s)`;
    return isPtBr ? `${connectedAccounts.length} conectado(s)` : `${connectedAccounts.length} connected`;
  };

  if (settingsLoading) {
    return (
      <div className="flex items-center justify-center p-12">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">
            {isPtBr ? "Plataformas & Integrações" : "Platforms & Integrations"}
          </h2>
          <p className="text-muted-foreground text-sm mt-1">
            {isPtBr 
              ? "Gerencie todas as conexões e automações em um único lugar"
              : "Manage all connections and automations in one place"
            }
          </p>
        </div>
        <Badge variant="outline" className={autoExecutionEnabled 
          ? "bg-green-500/10 text-green-600 border-green-500/30" 
          : "bg-amber-500/10 text-amber-600 border-amber-500/30"
        }>
          {autoExecutionEnabled 
            ? (isPtBr ? "Execução ON" : "Execution ON")
            : (isPtBr ? "Execução OFF" : "Execution OFF")
          }
        </Badge>
      </div>

      {/* Platform Cards Grid */}
      <div className="grid gap-4 md:grid-cols-2">
        {/* Instagram Card */}
        <Collapsible 
          open={expandedPlatform === "instagram"} 
          onOpenChange={(open) => setExpandedPlatform(open ? "instagram" : null)}
        >
          <Card>
            <CollapsibleTrigger asChild>
              <CardHeader className="cursor-pointer hover:bg-muted/30 transition-colors pb-3">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-gradient-to-br from-purple-500 to-pink-500">
                      <Instagram className="h-5 w-5 text-white" />
                    </div>
                    <div>
                      <CardTitle className="text-lg">Instagram</CardTitle>
                      <CardDescription className="text-xs mt-1">
                        {isPtBr ? "Feed, Stories, Reels, DMs" : "Feed, Stories, Reels, DMs"}
                      </CardDescription>
                    </div>
                  </div>
                  <Badge variant="outline" className={
                    getInstagramStatus() === "connected" 
                      ? "bg-green-500/10 text-green-600 border-green-500/30"
                      : getInstagramStatus() === "error"
                      ? "bg-red-500/10 text-red-600 border-red-500/30"
                      : "bg-muted text-muted-foreground"
                  }>
                    {getInstagramStatus() === "connected" && <CheckCircle className="h-3 w-3 mr-1" />}
                    {getInstagramStatus() === "error" && <AlertCircle className="h-3 w-3 mr-1" />}
                    {getInstagramStatusLabel()}
                  </Badge>
                </div>
              </CardHeader>
            </CollapsibleTrigger>
            
            <CollapsibleContent>
              <CardContent className="space-y-4 pt-0">
                {/* Execution Toggle */}
                <div className="flex items-center justify-between p-3 rounded-lg bg-muted/30">
                  <div className="flex items-center gap-2">
                    {autoExecutionEnabled ? (
                      <Play className="h-4 w-4 text-green-500" />
                    ) : (
                      <Pause className="h-4 w-4 text-amber-500" />
                    )}
                    <span className="text-sm font-medium">
                      {isPtBr ? "Execução" : "Execution"}
                    </span>
                  </div>
                  <Switch 
                    checked={autoExecutionEnabled}
                    onCheckedChange={setAutoExecutionEnabled}
                  />
                </div>

                {/* Connection Stats */}
                <div className="grid gap-2 grid-cols-3">
                  <div className="p-3 rounded-lg bg-green-500/10 text-center">
                    <p className="text-xl font-bold text-green-600">{healthyAccounts.length}</p>
                    <p className="text-xs text-muted-foreground">{isPtBr ? "Conectados" : "Connected"}</p>
                  </div>
                  <div className="p-3 rounded-lg bg-amber-500/10 text-center">
                    <p className="text-xl font-bold text-amber-600">{expiredAccounts.length}</p>
                    <p className="text-xs text-muted-foreground">{isPtBr ? "Expirados" : "Expired"}</p>
                  </div>
                  <div className="p-3 rounded-lg bg-muted/50 text-center">
                    <p className="text-xl font-bold text-muted-foreground">
                      {(instagramAccounts?.length || 0) - connectedAccounts.length}
                    </p>
                    <p className="text-xs text-muted-foreground">{isPtBr ? "Pendentes" : "Pending"}</p>
                  </div>
                </div>

                {/* Token Info */}
                {healthyAccounts.length > 0 && (
                  <div className="p-3 rounded-lg bg-muted/20 space-y-2">
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">{isPtBr ? "Próxima expiração" : "Next expiration"}</span>
                      <span>{healthyAccounts[0]?.token_expires_at 
                        ? formatDate(healthyAccounts[0].token_expires_at)
                        : "—"
                      }</span>
                    </div>
                  </div>
                )}

                <p className="text-xs text-muted-foreground">
                  {isPtBr 
                    ? "Para conectar contas, acesse Influenciadores → [Nome] → Integrações"
                    : "To connect accounts, go to Influencers → [Name] → Integrations"
                  }
                </p>

                <Button 
                  onClick={handleSaveExecutionSettings}
                  disabled={updateSettings.isPending}
                  size="sm"
                  className="w-full"
                >
                  {updateSettings.isPending 
                    ? (isPtBr ? "Salvando..." : "Saving...")
                    : (isPtBr ? "Salvar Configurações" : "Save Settings")
                  }
                </Button>
              </CardContent>
            </CollapsibleContent>
          </Card>
        </Collapsible>

        {/* TikTok Card */}
        {(() => {
          const tiktokConnections = platformConnections?.filter(c => c.platform === "tiktok") || [];
          const connectedCount = tiktokConnections.filter(c => c.is_connected).length;
          const enabledCount = tiktokConnections.filter(c => c.is_enabled).length;
          const hasConnections = connectedCount > 0;

          return (
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-black">
                      <Music2 className="h-5 w-5 text-white" />
                    </div>
                    <div>
                      <CardTitle className="text-lg flex items-center gap-2">
                        TikTok
                        <Badge variant="outline" className={hasConnections
                          ? "bg-green-500/10 text-green-600 border-green-500/30 text-xs"
                          : "bg-blue-500/10 text-blue-600 border-blue-500/30 text-xs"
                        }>
                          {hasConnections
                            ? (isPtBr ? "Ativo" : "Active")
                            : (isPtBr ? "Pronto" : "Ready")
                          }
                        </Badge>
                      </CardTitle>
                      <CardDescription className="text-xs mt-1">
                        {isPtBr ? "Vídeos curtos, DMs e TikTok Shop" : "Short videos, DMs and TikTok Shop"}
                      </CardDescription>
                    </div>
                  </div>
                  <Badge variant="outline" className={hasConnections
                    ? "bg-green-500/10 text-green-600 border-green-500/30"
                    : "bg-muted text-muted-foreground"
                  }>
                    {hasConnections
                      ? `${connectedCount} ${isPtBr ? "conectado(s)" : "connected"}`
                      : (isPtBr ? "Nenhuma conta" : "No accounts")
                    }
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-3 gap-3">
                  <div className="p-3 rounded-lg bg-muted/30 text-center">
                    <p className="text-lg font-bold">{connectedCount}</p>
                    <p className="text-xs text-muted-foreground">{isPtBr ? "Contas" : "Accounts"}</p>
                  </div>
                  <div className="p-3 rounded-lg bg-muted/30 text-center">
                    <p className="text-lg font-bold">{enabledCount}</p>
                    <p className="text-xs text-muted-foreground">{isPtBr ? "Publicando" : "Publishing"}</p>
                  </div>
                  <div className="p-3 rounded-lg bg-muted/30 text-center">
                    <p className="text-lg font-bold">3</p>
                    <p className="text-xs text-muted-foreground">{isPtBr ? "APIs" : "APIs"}</p>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-xs">
                    <CheckCircle className="h-3.5 w-3.5 text-green-500" />
                    <span>{isPtBr ? "Content Posting API" : "Content Posting API"}</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    <CheckCircle className="h-3.5 w-3.5 text-green-500" />
                    <span>{isPtBr ? "Business Messaging (DMs)" : "Business Messaging (DMs)"}</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    <CheckCircle className="h-3.5 w-3.5 text-green-500" />
                    <span>TikTok Shop</span>
                  </div>
                </div>

                <p className="text-xs text-muted-foreground p-3 bg-muted/20 rounded-lg">
                  {isPtBr
                    ? "Configure as variáveis TIKTOK_CLIENT_KEY, TIKTOK_CLIENT_SECRET e TIKTOK_REDIRECT_URI no Supabase para ativar o OAuth."
                    : "Set TIKTOK_CLIENT_KEY, TIKTOK_CLIENT_SECRET and TIKTOK_REDIRECT_URI in Supabase to enable OAuth."
                  }
                </p>
              </CardContent>
            </Card>
          );
        })()}

        {/* YouTube Card */}
        <Card className="opacity-75">
          <CardHeader className="pb-3">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-red-600">
                  <Youtube className="h-5 w-5 text-white" />
                </div>
                <div>
                  <CardTitle className="text-lg flex items-center gap-2">
                    YouTube
                    <Badge variant="outline" className="bg-amber-500/10 text-amber-600 border-amber-500/30 text-xs">
                      {isPtBr ? "Em preparação" : "Coming soon"}
                    </Badge>
                  </CardTitle>
                  <CardDescription className="text-xs mt-1">
                    {isPtBr ? "Shorts e vídeos longos" : "Shorts and long-form videos"}
                  </CardDescription>
                </div>
              </div>
              <Badge variant="outline" className="bg-muted text-muted-foreground">
                {isPtBr ? "Não configurado" : "Not configured"}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between p-3 rounded-lg bg-muted/30">
              <div className="flex items-center gap-2">
                <Pause className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm font-medium text-muted-foreground">
                  {isPtBr ? "Execução" : "Execution"}
                </span>
              </div>
              <Switch checked={false} disabled />
            </div>
            <p className="text-xs text-muted-foreground p-3 bg-muted/20 rounded-lg">
              {isPtBr 
                ? "Integração pronta para ativação futura. OAuth e publicação automática serão habilitados em breve."
                : "Integration ready for future activation. OAuth and automatic publishing will be enabled soon."
              }
            </p>
          </CardContent>
        </Card>

        {/* Shareboost Card */}
        <ShareboostIntegrationCard />

        {/* ElevenLabs Card */}
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-gradient-to-br from-blue-600 to-cyan-500">
                  <Mic className="h-5 w-5 text-white" />
                </div>
                <div>
                  <CardTitle className="text-lg">ElevenLabs</CardTitle>
                  <CardDescription className="text-xs mt-1">
                    {isPtBr ? "Clonagem de voz e TTS" : "Voice cloning and TTS"}
                  </CardDescription>
                </div>
              </div>
              <Badge variant="outline" className="bg-green-500/10 text-green-600 border-green-500/30">
                <CheckCircle className="h-3 w-3 mr-1" />
                {isPtBr ? "Configurado" : "Configured"}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between p-3 rounded-lg bg-muted/30">
              <div className="flex items-center gap-2">
                <Play className="h-4 w-4 text-green-500" />
                <span className="text-sm font-medium">
                  {isPtBr ? "Voice Cloning" : "Voice Cloning"}
                </span>
              </div>
              <Badge variant="outline" className="text-xs">
                {isPtBr ? "Ativo" : "Active"}
              </Badge>
            </div>
            
            {/* Credits Display */}
            {integrationCredits?.elevenlabs && (
              <div className="p-3 rounded-lg bg-primary/5 border border-primary/20">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium">{isPtBr ? "Créditos Disponíveis" : "Available Credits"}</span>
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    className="h-6 w-6 p-0"
                    onClick={() => refetchCredits()}
                    disabled={creditsLoading}
                  >
                    <RefreshCw className={`h-3 w-3 ${creditsLoading ? 'animate-spin' : ''}`} />
                  </Button>
                </div>
                <div className="flex items-end gap-2">
                  <span className="text-2xl font-bold text-primary">
                    {formatCredits(integrationCredits.elevenlabs.remainingCharacters)}
                  </span>
                  <span className="text-xs text-muted-foreground mb-1">
                    / {formatCredits(integrationCredits.elevenlabs.characterLimit)} {isPtBr ? "caracteres" : "characters"}
                  </span>
                </div>
                <div className="mt-2 h-2 bg-muted rounded-full overflow-hidden">
                  <div 
                    className="h-full bg-primary transition-all"
                    style={{ 
                      width: `${Math.max(0, Math.min(100, (integrationCredits.elevenlabs.remainingCharacters / integrationCredits.elevenlabs.characterLimit) * 100))}%` 
                    }}
                  />
                </div>
                <div className="mt-1 text-xs text-muted-foreground capitalize">
                  Tier: {integrationCredits.elevenlabs.tier}
                </div>
              </div>
            )}
            {creditsLoading && (
              <div className="p-3 rounded-lg bg-muted/20 flex items-center gap-2">
                <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                <span className="text-xs text-muted-foreground">
                  {isPtBr ? "Carregando créditos..." : "Loading credits..."}
                </span>
              </div>
            )}
            
            <div className="p-3 rounded-lg bg-muted/20 space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">{isPtBr ? "API Key" : "API Key"}</span>
                <span className="font-mono text-xs">••••••••••••</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">{isPtBr ? "Modelo" : "Model"}</span>
                <span className="text-xs">eleven_multilingual_v2</span>
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              {isPtBr 
                ? "Usado para clonar vozes de influenciadores e gerar áudio para vídeos."
                : "Used to clone influencer voices and generate audio for videos."
              }
            </p>
            <Button 
              variant="outline" 
              size="sm" 
              className="w-full mt-2"
              onClick={() => window.open("https://elevenlabs.io/app/subscription", "_blank")}
            >
              <ExternalLink className="h-3 w-3 mr-2" />
              {isPtBr ? "Ver Créditos no ElevenLabs" : "View Credits on ElevenLabs"}
            </Button>
          </CardContent>
        </Card>

        {/* Runway Card */}
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-gradient-to-br from-purple-600 to-pink-500">
                  <Video className="h-5 w-5 text-white" />
                </div>
                <div>
                  <CardTitle className="text-lg">Runway</CardTitle>
                  <CardDescription className="text-xs mt-1">
                    {isPtBr ? "Geração de vídeo AI" : "AI video generation"}
                  </CardDescription>
                </div>
              </div>
              <Badge variant="outline" className="bg-amber-500/10 text-amber-600 border-amber-500/30">
                <AlertCircle className="h-3 w-3 mr-1" />
                {isPtBr ? "Lip Sync indisponível" : "Lip Sync unavailable"}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between p-3 rounded-lg bg-muted/30">
              <div className="flex items-center gap-2">
                <Pause className="h-4 w-4 text-amber-500" />
                <span className="text-sm font-medium">
                  {isPtBr ? "Image-to-Video" : "Image-to-Video"}
                </span>
              </div>
              <Badge variant="outline" className="text-xs bg-amber-500/10 text-amber-600">
                {isPtBr ? "Fallback" : "Fallback"}
              </Badge>
            </div>
            
            {/* Credits Display */}
            {integrationCredits?.runway && (
              <div className="p-3 rounded-lg bg-purple-500/5 border border-purple-500/20">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium">{isPtBr ? "Créditos Disponíveis" : "Available Credits"}</span>
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    className="h-6 w-6 p-0"
                    onClick={() => refetchCredits()}
                    disabled={creditsLoading}
                  >
                    <RefreshCw className={`h-3 w-3 ${creditsLoading ? 'animate-spin' : ''}`} />
                  </Button>
                </div>
                <div className="flex items-end gap-2">
                  <span className="text-2xl font-bold text-purple-600">
                    {formatCredits(integrationCredits.runway.creditBalance)}
                  </span>
                  <span className="text-xs text-muted-foreground mb-1">
                    {isPtBr ? "créditos" : "credits"}
                  </span>
                </div>
              </div>
            )}
            {creditsLoading && (
              <div className="p-3 rounded-lg bg-muted/20 flex items-center gap-2">
                <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                <span className="text-xs text-muted-foreground">
                  {isPtBr ? "Carregando créditos..." : "Loading credits..."}
                </span>
              </div>
            )}
            
            <div className="p-3 rounded-lg bg-amber-500/5 border border-amber-500/20">
              <p className="text-xs text-amber-600">
                {isPtBr 
                  ? "O endpoint de Lip Sync do Runway está indisponível. Recomendamos usar HeyGen para vídeos com fala."
                  : "Runway's Lip Sync endpoint is unavailable. We recommend using HeyGen for talking videos."
                }
              </p>
            </div>
            <div className="p-3 rounded-lg bg-muted/20 space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">{isPtBr ? "API Key" : "API Key"}</span>
                <span className="font-mono text-xs">••••••••••••</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">{isPtBr ? "Modelo" : "Model"}</span>
                <span className="text-xs">Gen-3 Alpha</span>
              </div>
            </div>
            <Button 
              variant="outline" 
              size="sm" 
              className="w-full"
              onClick={() => window.open("https://app.runwayml.com/settings/credits", "_blank")}
            >
              <ExternalLink className="h-3 w-3 mr-2" />
              {isPtBr ? "Ver Créditos no Runway" : "View Credits on Runway"}
            </Button>
          </CardContent>
        </Card>

        {/* HeyGen Card */}
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-gradient-to-br from-emerald-500 to-teal-600">
                  <Sparkles className="h-5 w-5 text-white" />
                </div>
                <div>
                  <CardTitle className="text-lg flex items-center gap-2">
                    HeyGen
                    <Badge variant="outline" className="bg-primary/10 text-primary border-primary/30 text-xs">
                      {isPtBr ? "Recomendado" : "Recommended"}
                    </Badge>
                  </CardTitle>
                  <CardDescription className="text-xs mt-1">
                    {isPtBr ? "Talking avatars com Lip Sync" : "Talking avatars with Lip Sync"}
                  </CardDescription>
                </div>
              </div>
              <Badge variant="outline" className="bg-green-500/10 text-green-600 border-green-500/30">
                <CheckCircle className="h-3 w-3 mr-1" />
                {isPtBr ? "Configurado" : "Configured"}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between p-3 rounded-lg bg-muted/30">
              <div className="flex items-center gap-2">
                <Play className="h-4 w-4 text-green-500" />
                <span className="text-sm font-medium">
                  {isPtBr ? "Lip Sync Video" : "Lip Sync Video"}
                </span>
              </div>
              <Badge variant="outline" className="text-xs">
                {isPtBr ? "Ativo" : "Active"}
              </Badge>
            </div>
            
            {/* Credits Display */}
            {integrationCredits?.heygen && (
              <div className="p-3 rounded-lg bg-emerald-500/5 border border-emerald-500/20">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium">{isPtBr ? "Créditos Disponíveis" : "Available Credits"}</span>
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    className="h-6 w-6 p-0"
                    onClick={() => refetchCredits()}
                    disabled={creditsLoading}
                  >
                    <RefreshCw className={`h-3 w-3 ${creditsLoading ? 'animate-spin' : ''}`} />
                  </Button>
                </div>
                <div className="flex items-end gap-2">
                  <span className="text-2xl font-bold text-emerald-600">
                    {formatCredits(integrationCredits.heygen.remainingQuota)}
                  </span>
                  <span className="text-xs text-muted-foreground mb-1">
                    {isPtBr ? "minutos de vídeo" : "video minutes"}
                  </span>
                </div>
              </div>
            )}
            {creditsLoading && (
              <div className="p-3 rounded-lg bg-muted/20 flex items-center gap-2">
                <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                <span className="text-xs text-muted-foreground">
                  {isPtBr ? "Carregando créditos..." : "Loading credits..."}
                </span>
              </div>
            )}
            
            <div className="p-3 rounded-lg bg-muted/20 space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">{isPtBr ? "API Key" : "API Key"}</span>
                <span className="font-mono text-xs">••••••••••••</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">{isPtBr ? "Endpoint" : "Endpoint"}</span>
                <span className="text-xs">v2/video/generate</span>
              </div>
            </div>
            <div className="p-3 rounded-lg bg-green-500/5 border border-green-500/20">
              <p className="text-xs text-green-600">
                {isPtBr 
                  ? "HeyGen está configurado e pronto para gerar vídeos com lip sync de alta qualidade."
                  : "HeyGen is configured and ready to generate high-quality lip sync videos."
                }
              </p>
            </div>
            <Button 
              variant="outline" 
              size="sm" 
              className="w-full"
              onClick={() => window.open("https://app.heygen.com/settings/billing", "_blank")}
            >
              <ExternalLink className="h-3 w-3 mr-2" />
              {isPtBr ? "Ver Créditos no HeyGen" : "View Credits on HeyGen"}
            </Button>
          </CardContent>
        </Card>

        {/* n8n Card */}
        <Collapsible 
          open={expandedPlatform === "n8n"} 
          onOpenChange={(open) => setExpandedPlatform(open ? "n8n" : null)}
        >
          <Card>
            <CollapsibleTrigger asChild>
              <CardHeader className="cursor-pointer hover:bg-muted/30 transition-colors pb-3">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-orange-500">
                      <Webhook className="h-5 w-5 text-white" />
                    </div>
                    <div>
                      <CardTitle className="text-lg">n8n</CardTitle>
                      <CardDescription className="text-xs mt-1">
                        {isPtBr ? "Automação e workflows externos" : "External automation and workflows"}
                      </CardDescription>
                    </div>
                  </div>
                  <Badge variant="outline" className={
                    n8nIntegrationEnabled 
                      ? "bg-green-500/10 text-green-600 border-green-500/30"
                      : "bg-muted text-muted-foreground"
                  }>
                    {n8nIntegrationEnabled 
                      ? (isPtBr ? "Ativo" : "Active") 
                      : (isPtBr ? "Inativo" : "Inactive")
                    }
                  </Badge>
                </div>
              </CardHeader>
            </CollapsibleTrigger>
            
            <CollapsibleContent>
              <CardContent className="space-y-4 pt-0">
                {/* Integration Toggle */}
                <div className="flex items-center justify-between p-3 rounded-lg bg-muted/30">
                  <div className="flex items-center gap-2">
                    {n8nIntegrationEnabled ? (
                      <Play className="h-4 w-4 text-green-500" />
                    ) : (
                      <Pause className="h-4 w-4 text-muted-foreground" />
                    )}
                    <span className="text-sm font-medium">
                      {isPtBr ? "Integração n8n" : "n8n Integration"}
                    </span>
                  </div>
                  <Switch 
                    checked={n8nIntegrationEnabled}
                    onCheckedChange={setN8nIntegrationEnabled}
                  />
                </div>

                {/* Webhook URL */}
                <div className="space-y-2">
                  <Label className="text-xs">{isPtBr ? "Endpoint do Webhook" : "Webhook Endpoint"}</Label>
                  <Input 
                    type="url"
                    placeholder="https://n8n.example.com/webhook/..."
                    value={n8nWebhookUrl}
                    onChange={(e) => setN8nWebhookUrl(e.target.value)}
                    disabled={!n8nIntegrationEnabled}
                    className="text-sm"
                  />
                </div>

                {/* Mode */}
                <div className="grid gap-4 grid-cols-2">
                  <div className="space-y-2">
                    <Label className="text-xs">{isPtBr ? "Modo" : "Mode"}</Label>
                    <Select 
                      value={n8nMode} 
                      onValueChange={(v) => setN8nMode(v as "dryrun" | "production")}
                      disabled={!n8nIntegrationEnabled}
                    >
                      <SelectTrigger className="text-sm">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="dryrun">Dry-run</SelectItem>
                        <SelectItem value="production">{isPtBr ? "Produção" : "Production"}</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="flex items-end">
                    <Button 
                      variant="outline"
                      onClick={handleTestN8nConnection}
                      disabled={!n8nIntegrationEnabled || !n8nWebhookUrl || testingConnection}
                      size="sm"
                      className="w-full gap-2"
                    >
                      {testingConnection ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <TestTube className="h-3 w-3" />
                      )}
                      {isPtBr ? "Testar" : "Test"}
                    </Button>
                  </div>
                </div>

                <Button 
                  onClick={handleSaveN8nSettings}
                  disabled={updateSettings.isPending}
                  size="sm"
                  className="w-full"
                >
                  {updateSettings.isPending 
                    ? (isPtBr ? "Salvando..." : "Saving...")
                    : (isPtBr ? "Salvar" : "Save")
                  }
                </Button>
              </CardContent>
            </CollapsibleContent>
          </Card>
        </Collapsible>
      </div>

      <Separator />

      {/* Instagram Execution Details */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Settings2 className="h-5 w-5" />
            {isPtBr ? "Configurações de Execução (Instagram)" : "Execution Settings (Instagram)"}
          </CardTitle>
          <CardDescription>
            {isPtBr 
              ? "Controle quais ações são executadas automaticamente" 
              : "Control which actions are executed automatically"
            }
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Execution mode */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>{isPtBr ? "Modo de Execução" : "Execution Mode"}</Label>
              <Select value={executionMode} onValueChange={setExecutionMode}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="manual">
                    {isPtBr ? "Manual (somente sugestão)" : "Manual (suggestion only)"}
                  </SelectItem>
                  <SelectItem value="automatic">
                    {isPtBr ? "Automático (executa intents permitidas)" : "Automatic (execute allowed intents)"}
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>{isPtBr ? "Limite de posts por hora" : "Posts per hour limit"}</Label>
              <Input 
                type="number"
                value={maxInstagramPostsPerHour}
                onChange={(e) => setMaxInstagramPostsPerHour(parseInt(e.target.value) || 3)}
                min={1}
                max={100}
              />
            </div>
          </div>

          {/* Allowed actions */}
          <div className="space-y-3">
            <Label className="text-sm font-medium">
              {isPtBr ? "Ações Permitidas" : "Allowed Actions"}
            </Label>
            
            <div className="grid gap-2 sm:grid-cols-2">
              <div className="flex items-center justify-between p-3 rounded-lg bg-green-500/5 border border-green-500/20">
                <div className="flex items-center gap-2">
                  <MessageSquare className="h-4 w-4 text-green-600" />
                  <span className="text-sm">{isPtBr ? "Responder comentários" : "Reply to comments"}</span>
                </div>
                <Switch 
                  checked={allowReplyComments}
                  onCheckedChange={setAllowReplyComments}
                />
              </div>

              <div className="flex items-center justify-between p-3 rounded-lg bg-green-500/5 border border-green-500/20">
                <div className="flex items-center gap-2">
                  <Send className="h-4 w-4 text-green-600" />
                  <span className="text-sm">{isPtBr ? "Responder DMs" : "Reply to DMs"}</span>
                </div>
                <Switch 
                  checked={allowReplyDMs}
                  onCheckedChange={setAllowReplyDMs}
                />
              </div>
            </div>

            <p className="text-xs text-muted-foreground">
              {isPtBr 
                ? "Publicação automática, Stories e Reels estão desativados por segurança"
                : "Auto publish, Stories, and Reels are disabled for safety"
              }
            </p>
          </div>

          <Button 
            onClick={handleSaveExecutionSettings}
            disabled={updateSettings.isPending}
          >
            {updateSettings.isPending 
              ? (isPtBr ? "Salvando..." : "Saving...")
              : (isPtBr ? "Salvar Configurações" : "Save Settings")
            }
          </Button>
        </CardContent>
      </Card>

      {/* Global Defaults */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Globe className="h-5 w-5" />
            {isPtBr ? "Padrões Globais" : "Global Defaults"}
          </CardTitle>
          <CardDescription>
            {isPtBr 
              ? "Configurações padrão aplicadas a novos influenciadores" 
              : "Default settings applied to new influencers"
            }
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-2">
              <Label>{isPtBr ? "Idioma Padrão" : "Default Language"}</Label>
              <Select 
                value={defaultInfluencerLanguage} 
                onValueChange={setDefaultInfluencerLanguage}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="pt-BR">Português (BR)</SelectItem>
                  <SelectItem value="en-US">English (US)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>{isPtBr ? "Fuso Horário" : "Timezone"}</Label>
              <div className="p-2 bg-muted/30 rounded-lg text-sm">
                America/Sao_Paulo
              </div>
            </div>
            <div className="space-y-2">
              <Label>{isPtBr ? "Janela de Execução" : "Execution Window"}</Label>
              <div className="p-2 bg-muted/30 rounded-lg text-sm">
                08:30 – 21:30
              </div>
            </div>
          </div>

          <Button 
            onClick={() => updateSettings.mutate({ 
              default_influencer_language: defaultInfluencerLanguage 
            })}
            disabled={updateSettings.isPending}
          >
            {updateSettings.isPending 
              ? (isPtBr ? "Salvando..." : "Saving...")
              : (isPtBr ? "Salvar Padrões" : "Save Defaults")
            }
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
