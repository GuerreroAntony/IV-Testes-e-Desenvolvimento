import { useState, useEffect } from "react";
import {
  Instagram,
  Link2,
  Unlink,
  AlertCircle,
  CheckCircle,
  Loader2,
  Calendar,
  Shield,
  Key,
  Eye,
  EyeOff,
  Zap,
  Webhook,
  Settings,
  TestTube2,
  Video,
  Music2
} from "lucide-react";
import { usePlatformConnection, useDisconnectPlatform, useTogglePlatformEnabled } from "@/hooks/usePlatformConnections";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { useInstagramAccount, useDisconnectInstagram } from "@/hooks/useInstagramAccounts";
import { useSettings, useUpdateSettings } from "@/hooks/useSettings";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { MultiPlatformConnectors } from "@/components/integrations/MultiPlatformConnectors";
import { ShareboostChannelsSection } from "@/components/influencer/ShareboostChannelsSection";
import { useLanguage } from "@/contexts/LanguageContext";
import { format } from "date-fns";
import { ptBR, enUS } from "date-fns/locale";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface IntegrationsTabProps {
  influencerId: string;
  influencerName: string;
}

export function IntegrationsTab({ influencerId, influencerName }: IntegrationsTabProps) {
  const { language } = useLanguage();
  const isPtBr = language === "pt-BR";
  const { data: account, isLoading: accountLoading, refetch } = useInstagramAccount(influencerId);
  const { data: settings, isLoading: settingsLoading } = useSettings();
  const updateSettings = useUpdateSettings();
  const disconnect = useDisconnectInstagram();
  
  const [showDisconnectDialog, setShowDisconnectDialog] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [showToken, setShowToken] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResults, setTestResults] = useState<any[] | null>(null);

  // TikTok
  const { data: tiktokConnection, isLoading: tiktokLoading } = usePlatformConnection(influencerId, "tiktok");
  const disconnectTikTok = useDisconnectPlatform();
  const toggleTikTokEnabled = useTogglePlatformEnabled();
  const [tiktokConnecting, setTiktokConnecting] = useState(false);
  const [tiktokTesting, setTiktokTesting] = useState(false);
  
  // Execution settings
  const [autoExecutionEnabled, setAutoExecutionEnabled] = useState(false);
  const [executionMode, setExecutionMode] = useState("manual");
  const [n8nIntegrationEnabled, setN8nIntegrationEnabled] = useState(false);
  const [n8nWebhookUrl, setN8nWebhookUrl] = useState("");

  useEffect(() => {
    if (settings) {
      setAutoExecutionEnabled((settings as any).auto_execution_enabled ?? false);
      setExecutionMode((settings as any).execution_mode ?? "manual");
      setN8nIntegrationEnabled((settings as any).n8n_integration_enabled ?? false);
      setN8nWebhookUrl((settings as any).n8n_webhook_url ?? "");
    }
  }, [settings]);

  const handleConnect = async () => {
    setConnecting(true);
    try {
      const { data, error } = await supabase.functions.invoke("instagram-oauth-start", {
        body: { influencerId },
      });

      if (error) throw error;

      if (data?.authUrl) {
        window.open(data.authUrl, "instagram-auth", "width=600,height=700");
        
        const handleMessage = (event: MessageEvent) => {
          if (event.data?.type === "instagram-oauth-success") {
            refetch();
            toast.success(isPtBr ? "Instagram conectado!" : "Instagram connected!");
            window.removeEventListener("message", handleMessage);
          } else if (event.data?.type === "instagram-oauth-error") {
            toast.error(event.data.error || (isPtBr ? "Falha ao conectar Instagram" : "Failed to connect Instagram"));
            window.removeEventListener("message", handleMessage);
          }
        };
        window.addEventListener("message", handleMessage);
      } else {
        toast.error(isPtBr ? "Falha ao iniciar conexão com Instagram" : "Failed to start Instagram connection");
      }
    } catch (error) {
      console.error("Connect error:", error);
      toast.error(isPtBr ? "Falha ao iniciar conexão com Instagram" : "Failed to start Instagram connection");
    } finally {
      setConnecting(false);
    }
  };

  const handleDisconnect = async () => {
    await disconnect.mutateAsync(influencerId);
    setShowDisconnectDialog(false);
  };

  const handleTestConnection = async () => {
    setTesting(true);
    setTestResults(null);
    try {
      const { data, error } = await supabase.functions.invoke("instagram-test-connection", {
        body: { influencerId },
      });
      if (error) throw error;
      setTestResults(data?.results || []);
      if (data?.success) {
        toast.success(isPtBr ? "Conexão validada!" : "Connection validated!");
      } else {
        toast.error(isPtBr ? "Problemas encontrados na conexão" : "Issues found with connection");
      }
    } catch (error) {
      console.error("Test connection error:", error);
      toast.error(isPtBr ? "Erro ao testar conexão" : "Error testing connection");
    } finally {
      setTesting(false);
    }
  };

  const handleSaveExecutionSettings = () => {
    updateSettings.mutate({
      auto_execution_enabled: autoExecutionEnabled,
      execution_mode: executionMode,
      n8n_integration_enabled: n8nIntegrationEnabled,
      n8n_webhook_url: n8nWebhookUrl || null,
    } as any);
  };

  const isTokenExpired = account?.token_expires_at 
    ? new Date(account.token_expires_at) < new Date()
    : false;

  const formatDate = (dateStr: string) => {
    return format(new Date(dateStr), "dd/MM/yyyy 'às' HH:mm", { 
      locale: isPtBr ? ptBR : enUS 
    });
  };

  const getConnectionStatus = () => {
    if (accountLoading) return "loading";
    if (!account?.is_connected) return "disconnected";
    if (isTokenExpired) return "expired";
    return "connected";
  };

  const connectionStatus = getConnectionStatus();

  const maskToken = (token: string) => {
    if (token.length <= 12) return "••••••••••••";
    return token.substring(0, 6) + "••••••••••••" + token.substring(token.length - 6);
  };

  if (accountLoading || settingsLoading) {
    return (
      <div className="flex items-center justify-center p-12">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Section A: Instagram Connection */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Instagram className="h-5 w-5 text-pink-500" />
              Instagram
            </CardTitle>
            <CardDescription>
              {isPtBr 
                ? "Conexão via Meta Graph API para publicação" 
                : "Connection via Meta Graph API for publishing"
              }
            </CardDescription>
          </div>
          <Badge 
            variant="outline" 
            className={
              connectionStatus === "connected" 
                ? "bg-green-500/10 text-green-600 border-green-500/30"
                : connectionStatus === "expired"
                ? "bg-yellow-500/10 text-yellow-600 border-yellow-500/30"
                : connectionStatus === "loading"
                ? "bg-muted text-muted-foreground"
                : "bg-red-500/10 text-red-600 border-red-500/30"
            }
          >
            {connectionStatus === "connected" && (
              <><CheckCircle className="h-3 w-3 mr-1" />{isPtBr ? "Conectado" : "Connected"}</>
            )}
            {connectionStatus === "expired" && (
              <><AlertCircle className="h-3 w-3 mr-1" />{isPtBr ? "Token Expirado" : "Token Expired"}</>
            )}
            {connectionStatus === "disconnected" && (
              <><Unlink className="h-3 w-3 mr-1" />{isPtBr ? "Desconectado" : "Disconnected"}</>
            )}
            {connectionStatus === "loading" && (
              <><Loader2 className="h-3 w-3 mr-1 animate-spin" />{isPtBr ? "Carregando" : "Loading"}</>
            )}
          </Badge>
        </CardHeader>
        <CardContent className="space-y-4">
          {account?.is_connected ? (
            <>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">
                    {isPtBr ? "Nome de Usuário" : "Username"}
                  </Label>
                  <p className="font-medium">@{account.ig_username || account.ig_user_id}</p>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">
                    {isPtBr ? "Tipo de Conta" : "Account Type"}
                  </Label>
                  <p className="font-medium">Business / Creator</p>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">
                    {isPtBr ? "Facebook Page" : "Facebook Page"}
                  </Label>
                  <p className="font-medium text-muted-foreground">
                    {isPtBr ? "Vinculada automaticamente" : "Automatically linked"}
                  </p>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">
                    {isPtBr ? "Última Sincronização" : "Last Sync"}
                  </Label>
                  <p className="font-medium">{formatDate(account.updated_at)}</p>
                </div>
              </div>

              {isTokenExpired && (
                <div className="flex items-center gap-2 p-3 bg-yellow-500/10 rounded-lg text-yellow-600 text-sm">
                  <AlertCircle className="h-4 w-4" />
                  {isPtBr 
                    ? "Token expirado. Reconecte para continuar publicando."
                    : "Token expired. Reconnect to continue publishing."
                  }
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                <Button
                  variant={isTokenExpired ? "default" : "outline"}
                  onClick={handleConnect}
                  disabled={connecting}
                  className="gap-2"
                >
                  {connecting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Link2 className="h-4 w-4" />
                  )}
                  {isTokenExpired 
                    ? (isPtBr ? "Reconectar" : "Reconnect")
                    : (isPtBr ? "Atualizar Token" : "Refresh Token")
                  }
                </Button>
                <Button
                  variant="outline"
                  onClick={handleTestConnection}
                  disabled={testing}
                  className="gap-2"
                >
                  {testing ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <TestTube2 className="h-4 w-4" />
                  )}
                  {isPtBr ? "Testar Conexão" : "Test Connection"}
                </Button>
                <Button
                  variant="ghost"
                  onClick={() => setShowDisconnectDialog(true)}
                  className="gap-2 text-destructive hover:text-destructive hover:bg-destructive/10"
                >
                  <Unlink className="h-4 w-4" />
                  {isPtBr ? "Desconectar" : "Disconnect"}
                </Button>
              </div>

              {/* Test Results */}
              {testResults && (
                <div className="mt-4 p-3 bg-muted/30 rounded-lg space-y-2">
                  <p className="text-sm font-medium">{isPtBr ? "Resultados do Teste:" : "Test Results:"}</p>
                  {testResults.map((result: any, idx: number) => (
                    <div key={idx} className="flex items-start gap-2 text-sm">
                      {result.status === "ok" && <CheckCircle className="h-4 w-4 text-green-500 mt-0.5" />}
                      {result.status === "warning" && <AlertCircle className="h-4 w-4 text-yellow-500 mt-0.5" />}
                      {result.status === "error" && <AlertCircle className="h-4 w-4 text-destructive mt-0.5" />}
                      <div>
                        <span className="font-medium">{result.step}:</span> {result.message}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          ) : (
            <>
              <div className="text-center py-4">
                <div className="h-16 w-16 mx-auto rounded-full bg-gradient-to-br from-purple-500/20 via-pink-500/20 to-orange-500/20 flex items-center justify-center mb-4">
                  <Instagram className="h-8 w-8 text-pink-500" />
                </div>
                <p className="text-muted-foreground mb-4">
                  {isPtBr 
                    ? `Conecte a conta Instagram de ${influencerName} para habilitar publicação`
                    : `Connect ${influencerName}'s Instagram account to enable publishing`
                  }
                </p>
                <Button onClick={handleConnect} disabled={connecting} className="gap-2">
                  {connecting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Link2 className="h-4 w-4" />
                  )}
                  {isPtBr ? "Conectar Instagram" : "Connect Instagram"}
                </Button>
              </div>
              
              <div className="text-xs text-muted-foreground p-3 bg-muted/30 rounded-lg">
                <p className="font-medium mb-1">{isPtBr ? "Requisitos:" : "Requirements:"}</p>
                <ul className="list-disc list-inside space-y-1">
                  <li>{isPtBr ? "Conta Instagram Business ou Creator" : "Instagram Business or Creator account"}</li>
                  <li>{isPtBr ? "Conectada a uma Página do Facebook" : "Connected to a Facebook Page"}</li>
                </ul>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Section: TikTok Connection */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Music2 className="h-5 w-5 text-pink-500" />
              TikTok
            </CardTitle>
            <CardDescription>
              {isPtBr
                ? "Publicação de vídeos, DMs e TikTok Shop"
                : "Video publishing, DMs and TikTok Shop"
              }
            </CardDescription>
          </div>
          <Badge
            variant="outline"
            className={
              tiktokConnection?.is_connected
                ? "bg-green-500/10 text-green-600 border-green-500/30"
                : "bg-red-500/10 text-red-600 border-red-500/30"
            }
          >
            {tiktokConnection?.is_connected ? (
              <><CheckCircle className="h-3 w-3 mr-1" />{isPtBr ? "Conectado" : "Connected"}</>
            ) : (
              <><Unlink className="h-3 w-3 mr-1" />{isPtBr ? "Desconectado" : "Disconnected"}</>
            )}
          </Badge>
        </CardHeader>
        <CardContent className="space-y-4">
          {tiktokConnection?.is_connected ? (
            <>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">
                    {isPtBr ? "Nome de Usuário" : "Username"}
                  </Label>
                  <p className="font-medium">@{tiktokConnection.platform_username || "connected"}</p>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">
                    {isPtBr ? "Plataforma" : "Platform"}
                  </Label>
                  <p className="font-medium">TikTok</p>
                </div>
              </div>

              <Separator />

              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>{isPtBr ? "Publicação Ativa" : "Publishing Active"}</Label>
                  <p className="text-xs text-muted-foreground">
                    {isPtBr ? "Permitir publicação automática" : "Allow automatic publishing"}
                  </p>
                </div>
                <Switch
                  checked={tiktokConnection.is_enabled}
                  onCheckedChange={() => toggleTikTokEnabled.mutate({
                    id: tiktokConnection.id,
                    isEnabled: !tiktokConnection.is_enabled,
                  })}
                />
              </div>

              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={async () => {
                    setTiktokTesting(true);
                    try {
                      const { data, error } = await supabase.functions.invoke("tiktok-test-connection", {
                        body: { influencerId },
                      });
                      if (error) throw error;
                      toast.success(isPtBr ? "Conexão TikTok funcionando!" : "TikTok connection working!");
                    } catch (e: any) {
                      toast.error(e.message || "Test failed");
                    } finally {
                      setTiktokTesting(false);
                    }
                  }}
                  disabled={tiktokTesting}
                >
                  {tiktokTesting ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <TestTube2 className="h-4 w-4 mr-1" />}
                  {isPtBr ? "Testar" : "Test"}
                </Button>
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => {
                    if (confirm(isPtBr ? "Desconectar TikTok?" : "Disconnect TikTok?")) {
                      disconnectTikTok.mutate(tiktokConnection.id);
                    }
                  }}
                >
                  <Unlink className="h-4 w-4 mr-1" />
                  {isPtBr ? "Desconectar" : "Disconnect"}
                </Button>
              </div>
            </>
          ) : (
            <>
              <div className="text-center py-6 space-y-3">
                <div className="mx-auto w-16 h-16 rounded-full bg-pink-500/10 flex items-center justify-center">
                  <Music2 className="h-8 w-8 text-pink-500" />
                </div>
                <p className="text-sm text-muted-foreground">
                  {isPtBr
                    ? `Conecte a conta TikTok de ${influencerName} para habilitar publicação`
                    : `Connect ${influencerName}'s TikTok account to enable publishing`
                  }
                </p>
                <Button
                  onClick={async () => {
                    setTiktokConnecting(true);
                    try {
                      const { data, error } = await supabase.functions.invoke("tiktok-oauth-start", {
                        body: { influencerId },
                      });
                      if (error) throw error;
                      if (!data?.authUrl) throw new Error("No auth URL returned");

                      const width = 600;
                      const height = 700;
                      const left = window.screenX + (window.outerWidth - width) / 2;
                      const top = window.screenY + (window.outerHeight - height) / 2;
                      const popup = window.open(
                        data.authUrl,
                        "TikTokOAuth",
                        `width=${width},height=${height},left=${left},top=${top},scrollbars=yes`
                      );

                      const handler = (event: MessageEvent) => {
                        if (event.data?.type === "tiktok-oauth-success") {
                          toast.success(isPtBr ? "TikTok conectado!" : "TikTok connected!");
                          window.removeEventListener("message", handler);
                          popup?.close();
                          setTiktokConnecting(false);
                        } else if (event.data?.type === "tiktok-oauth-error") {
                          toast.error(event.data.error || "OAuth failed");
                          window.removeEventListener("message", handler);
                          popup?.close();
                          setTiktokConnecting(false);
                        }
                      };
                      window.addEventListener("message", handler);

                      const checkClosed = setInterval(() => {
                        if (popup?.closed) {
                          clearInterval(checkClosed);
                          window.removeEventListener("message", handler);
                          setTiktokConnecting(false);
                        }
                      }, 1000);
                    } catch (e: any) {
                      toast.error(e.message || "Failed to start OAuth");
                      setTiktokConnecting(false);
                    }
                  }}
                  disabled={tiktokConnecting}
                  className="gap-2"
                >
                  {tiktokConnecting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Link2 className="h-4 w-4" />
                  )}
                  {isPtBr ? "Conectar TikTok" : "Connect TikTok"}
                </Button>
              </div>

              <div className="text-xs text-muted-foreground p-3 bg-muted/30 rounded-lg">
                <p className="font-medium mb-1">{isPtBr ? "Requisitos:" : "Requirements:"}</p>
                <ul className="list-disc list-inside space-y-1">
                  <li>{isPtBr ? "Conta TikTok Business ou Creator" : "TikTok Business or Creator account"}</li>
                  <li>{isPtBr ? "App TikTok for Developers configurado" : "TikTok for Developers app configured"}</li>
                </ul>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Section: Shareboost Channels */}
      <ShareboostChannelsSection influencerId={influencerId} />

      {/* Section B: Tokens & Secrets */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Key className="h-5 w-5" />
            {isPtBr ? "Tokens & Secrets" : "Tokens & Secrets"}
          </CardTitle>
          <CardDescription>
            {isPtBr ? "Informações de autenticação (somente leitura)" : "Authentication information (read-only)"}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4">
            <div className="space-y-2">
              <Label className="text-xs text-muted-foreground">
                Instagram Access Token
              </Label>
              <div className="flex items-center gap-2">
                <div className="flex-1 p-2 bg-muted/30 rounded-lg font-mono text-sm">
                  {account?.access_token ? (
                    showToken ? account.access_token : maskToken(account.access_token)
                  ) : (
                    <span className="text-muted-foreground">—</span>
                  )}
                </div>
                {account?.access_token && (
                  <Button 
                    variant="ghost" 
                    size="icon"
                    onClick={() => setShowToken(!showToken)}
                  >
                    {showToken ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </Button>
                )}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label className="text-xs text-muted-foreground">
                  {isPtBr ? "Expiração do Token" : "Token Expiration"}
                </Label>
                <div className="p-2 bg-muted/30 rounded-lg text-sm">
                  {account?.token_expires_at ? (
                    <span className={isTokenExpired ? "text-destructive" : ""}>
                      {formatDate(account.token_expires_at)}
                    </span>
                  ) : (
                    <span className="text-muted-foreground">—</span>
                  )}
                </div>
              </div>
              <div className="space-y-2">
                <Label className="text-xs text-muted-foreground">
                  Instagram User ID
                </Label>
                <div className="p-2 bg-muted/30 rounded-lg font-mono text-sm">
                  {account?.ig_user_id || <span className="text-muted-foreground">—</span>}
                </div>
              </div>
            </div>

            <Separator />

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label className="text-xs text-muted-foreground">
                  App ID
                </Label>
                <div className="p-2 bg-muted/30 rounded-lg font-mono text-sm text-muted-foreground">
                  {isPtBr ? "Configurado no ambiente" : "Configured in environment"}
                </div>
              </div>
              <div className="space-y-2">
                <Label className="text-xs text-muted-foreground">
                  App Secret
                </Label>
                <div className="p-2 bg-muted/30 rounded-lg font-mono text-sm text-muted-foreground">
                  ••••••••••••••••
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Section C: Execution */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Zap className="h-5 w-5" />
            {isPtBr ? "Execução" : "Execution"}
          </CardTitle>
          <CardDescription>
            {isPtBr 
              ? "Controle quando e como os jobs são executados" 
              : "Control when and how jobs are executed"
            }
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="flex items-center justify-between p-4 rounded-lg bg-muted/30">
            <div>
              <p className="font-medium">{isPtBr ? "Execução Automática" : "Auto Execution"}</p>
              <p className="text-sm text-muted-foreground">
                {autoExecutionEnabled 
                  ? (isPtBr ? "Jobs são enviados automaticamente para o executor" : "Jobs are automatically sent to executor")
                  : (isPtBr ? "Jobs são criados mas não executados" : "Jobs are created but not executed")
                }
              </p>
            </div>
            <Switch 
              checked={autoExecutionEnabled}
              onCheckedChange={setAutoExecutionEnabled}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>{isPtBr ? "Modo de Execução" : "Execution Mode"}</Label>
              <Select value={executionMode} onValueChange={setExecutionMode}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="manual">
                    {isPtBr ? "Manual (Aprovação individual)" : "Manual (Individual approval)"}
                  </SelectItem>
                  <SelectItem value="automatic">
                    {isPtBr ? "Automático (Executa quando aprovado)" : "Automatic (Execute when approved)"}
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <Separator />

          <div className="space-y-4">
            <div className="flex items-center justify-between p-4 rounded-lg bg-muted/30">
              <div className="flex items-center gap-3">
                <Webhook className="h-5 w-5 text-orange-500" />
                <div>
                  <p className="font-medium">{isPtBr ? "Integração n8n" : "n8n Integration"}</p>
                  <p className="text-sm text-muted-foreground">
                    {isPtBr ? "Enviar jobs para workflow n8n" : "Send jobs to n8n workflow"}
                  </p>
                </div>
              </div>
              <Switch 
                checked={n8nIntegrationEnabled}
                onCheckedChange={setN8nIntegrationEnabled}
              />
            </div>

            {n8nIntegrationEnabled && (
              <div className="space-y-2">
                <Label>Webhook URL</Label>
                <Input
                  placeholder="https://n8n.example.com/webhook/..."
                  value={n8nWebhookUrl}
                  onChange={(e) => setN8nWebhookUrl(e.target.value)}
                />
                <p className="text-xs text-muted-foreground">
                  {isPtBr 
                    ? "URL do webhook n8n que receberá os jobs para execução" 
                    : "n8n webhook URL that will receive jobs for execution"
                  }
                </p>
              </div>
            )}
          </div>

          {/* Safety Notice */}
          <div className="flex items-start gap-2 p-3 bg-blue-500/10 rounded-lg text-blue-600 text-sm">
            <Shield className="h-4 w-4 mt-0.5 flex-shrink-0" />
            <div>
              <p className="font-medium">
                {isPtBr ? "Modo Seguro" : "Safe Mode"}
              </p>
              <p className="text-xs mt-1 opacity-80">
                {!autoExecutionEnabled 
                  ? (isPtBr 
                    ? "Execução desativada. Jobs são criados mas precisam ser executados manualmente."
                    : "Execution disabled. Jobs are created but need to be executed manually."
                  )
                  : (isPtBr 
                    ? "Execução ativada. Jobs aprovados serão enviados automaticamente."
                    : "Execution enabled. Approved jobs will be sent automatically."
                  )
                }
              </p>
            </div>
          </div>

          <Button 
            onClick={handleSaveExecutionSettings}
            disabled={updateSettings.isPending}
            className="w-full sm:w-auto"
          >
            {updateSettings.isPending 
              ? (isPtBr ? "Salvando..." : "Saving...")
              : (isPtBr ? "Salvar Configurações" : "Save Settings")
            }
          </Button>
        </CardContent>
      </Card>

      {/* Disconnect Dialog */}
      <AlertDialog open={showDisconnectDialog} onOpenChange={setShowDisconnectDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {isPtBr ? "Desconectar Instagram?" : "Disconnect Instagram?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {isPtBr 
                ? `Isso removerá a conexão Instagram de ${influencerName}. Você precisará reconectar para publicar conteúdo.`
                : `This will remove the Instagram connection for ${influencerName}. You'll need to reconnect to publish content.`
              }
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{isPtBr ? "Cancelar" : "Cancel"}</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDisconnect}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {isPtBr ? "Desconectar" : "Disconnect"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
