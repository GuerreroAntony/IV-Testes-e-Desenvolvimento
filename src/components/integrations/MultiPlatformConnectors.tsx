import { useState } from "react";
import { Youtube, Music2, AlertCircle, CheckCircle, Lock, Unlink, Settings, TestTube, Loader2 } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { usePlatformConnections, useCreatePlatformConnection, useTogglePlatformEnabled, useDisconnectPlatform } from "@/hooks/usePlatformConnections";
import { useLanguage } from "@/contexts/LanguageContext";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface MultiPlatformConnectorsProps {
  influencerId: string;
  influencerName: string;
}

const PLATFORMS = [
  {
    id: "tiktok",
    name: "TikTok",
    icon: Music2,
    color: "text-pink-500",
    bgColor: "bg-pink-500/10",
    borderColor: "border-pink-500/30",
    description: {
      "pt-BR": "Publique vídeos, gerencie DMs e TikTok Shop",
      "en-US": "Publish videos, manage DMs and TikTok Shop",
    },
    status: "active" as const,
    oauthFunction: "tiktok-oauth-start",
    testFunction: "tiktok-test-connection",
  },
  {
    id: "youtube",
    name: "YouTube",
    icon: Youtube,
    color: "text-red-500",
    bgColor: "bg-red-500/10",
    borderColor: "border-red-500/30",
    description: {
      "pt-BR": "Publique Shorts e vídeos no YouTube",
      "en-US": "Publish Shorts and videos to YouTube",
    },
    status: "coming_soon" as const,
    oauthFunction: null,
    testFunction: null,
  },
];

export function MultiPlatformConnectors({ influencerId, influencerName }: MultiPlatformConnectorsProps) {
  const { language } = useLanguage();
  const isPtBr = language === "pt-BR";
  const { data: connections, isLoading } = usePlatformConnections(influencerId);
  const createConnection = useCreatePlatformConnection();
  const toggleEnabled = useTogglePlatformEnabled();
  const disconnectPlatform = useDisconnectPlatform();
  const [connecting, setConnecting] = useState<string | null>(null);
  const [testing, setTesting] = useState<string | null>(null);

  const getConnection = (platformId: string) => {
    return connections?.find(c => c.platform === platformId);
  };

  const handleOAuthConnect = async (platform: typeof PLATFORMS[number]) => {
    if (!platform.oauthFunction) return;

    setConnecting(platform.id);
    try {
      const { data, error } = await supabase.functions.invoke(platform.oauthFunction, {
        body: { influencerId },
      });

      if (error) throw error;
      if (!data?.authUrl) throw new Error("No auth URL returned");

      // Open OAuth popup
      const width = 600;
      const height = 700;
      const left = window.screenX + (window.outerWidth - width) / 2;
      const top = window.screenY + (window.outerHeight - height) / 2;
      const popup = window.open(
        data.authUrl,
        `${platform.name}OAuth`,
        `width=${width},height=${height},left=${left},top=${top},toolbar=no,menubar=no`
      );

      // Listen for OAuth completion
      const handleMessage = (event: MessageEvent) => {
        if (event.data?.type === `${platform.id}-oauth-success`) {
          toast.success(isPtBr ? `${platform.name} conectado com sucesso!` : `${platform.name} connected successfully!`);
          window.removeEventListener("message", handleMessage);
          setConnecting(null);
        } else if (event.data?.type === `${platform.id}-oauth-error`) {
          toast.error(event.data.error || (isPtBr ? "Erro na conexão" : "Connection error"));
          window.removeEventListener("message", handleMessage);
          setConnecting(null);
        }
      };

      window.addEventListener("message", handleMessage);

      // Fallback: check if popup was closed
      const checkClosed = setInterval(() => {
        if (popup?.closed) {
          clearInterval(checkClosed);
          window.removeEventListener("message", handleMessage);
          setConnecting(null);
        }
      }, 1000);
    } catch (e: any) {
      console.error(`${platform.name} OAuth error:`, e);
      toast.error(e.message || (isPtBr ? "Erro ao iniciar conexão" : "Error starting connection"));
      setConnecting(null);
    }
  };

  const handleTestConnection = async (platform: typeof PLATFORMS[number]) => {
    if (!platform.testFunction) return;

    setTesting(platform.id);
    try {
      const { data, error } = await supabase.functions.invoke(platform.testFunction, {
        body: { influencerId },
      });

      if (error) throw error;

      const results = data?.results || [];
      const hasErrors = results.some((r: any) => r.status === "error");

      if (hasErrors) {
        toast.error(isPtBr ? "Teste encontrou problemas" : "Test found issues");
      } else {
        toast.success(isPtBr ? "Conexão funcionando!" : "Connection working!");
      }
    } catch (e: any) {
      toast.error(e.message || (isPtBr ? "Erro no teste" : "Test error"));
    } finally {
      setTesting(null);
    }
  };

  const handleDisconnect = async (connectionId: string, platformName: string) => {
    if (!confirm(isPtBr ? `Desconectar ${platformName}?` : `Disconnect ${platformName}?`)) return;
    disconnectPlatform.mutate(connectionId);
  };

  const handleToggleEnabled = (connectionId: string, currentEnabled: boolean) => {
    toggleEnabled.mutate({ id: connectionId, isEnabled: !currentEnabled });
  };

  if (isLoading) {
    return <div className="animate-pulse h-40 bg-muted/30 rounded-lg" />;
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        {PLATFORMS.map(platform => {
          const connection = getConnection(platform.id);
          const Icon = platform.icon;
          const isComingSoon = platform.status === "coming_soon";
          const isConnecting = connecting === platform.id;
          const isTesting = testing === platform.id;

          return (
            <Card key={platform.id} className="relative overflow-hidden">
              {/* Coming Soon Overlay — only for YouTube */}
              {isComingSoon && (
                <div className="absolute inset-0 bg-background/80 backdrop-blur-[1px] z-10 flex items-center justify-center">
                  <Badge variant="outline" className="bg-background px-3 py-1.5 text-sm font-medium">
                    {isPtBr ? "Em breve" : "Coming Soon"}
                  </Badge>
                </div>
              )}

              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <CardTitle className="flex items-center gap-2 text-base">
                    <div className={`p-1.5 rounded-lg ${platform.bgColor}`}>
                      <Icon className={`h-4 w-4 ${platform.color}`} />
                    </div>
                    {platform.name}
                  </CardTitle>
                  <Badge
                    variant="outline"
                    className={
                      connection?.is_connected
                        ? "bg-green-500/10 text-green-600 border-green-500/30"
                        : "bg-muted text-muted-foreground"
                    }
                  >
                    {connection?.is_connected ? (
                      <><CheckCircle className="h-3 w-3 mr-1" />{isPtBr ? "Conectado" : "Connected"}</>
                    ) : (
                      <>{isPtBr ? "Não configurado" : "Not configured"}</>
                    )}
                  </Badge>
                </div>
                <CardDescription className="text-xs">
                  {platform.description[language] || platform.description["en-US"]}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {connection?.is_connected ? (
                  <>
                    <div className="flex items-center justify-between p-2 rounded-lg bg-muted/30">
                      <Label className="text-sm">
                        {isPtBr ? "Publicação ativa" : "Publishing enabled"}
                      </Label>
                      <Switch
                        checked={connection.is_enabled}
                        onCheckedChange={() => handleToggleEnabled(connection.id, connection.is_enabled)}
                      />
                    </div>
                    {connection.platform_username && (
                      <div className="text-sm">
                        <span className="text-muted-foreground">{isPtBr ? "Conta:" : "Account:"}</span>
                        <span className="ml-2 font-medium">@{connection.platform_username}</span>
                      </div>
                    )}
                    {connection.last_error && (
                      <div className="text-xs text-destructive p-2 bg-destructive/10 rounded">
                        {connection.last_error}
                      </div>
                    )}
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        className="flex-1"
                        onClick={() => handleTestConnection(platform)}
                        disabled={isTesting}
                      >
                        {isTesting ? <Loader2 className="h-3 w-3 mr-1 animate-spin" /> : <TestTube className="h-3 w-3 mr-1" />}
                        {isPtBr ? "Testar" : "Test"}
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-destructive"
                        onClick={() => handleDisconnect(connection.id, platform.name)}
                      >
                        <Unlink className="h-3 w-3 mr-1" />
                        {isPtBr ? "Desconectar" : "Disconnect"}
                      </Button>
                    </div>
                  </>
                ) : (
                  <Button
                    variant="outline"
                    className={`w-full ${!isComingSoon ? platform.borderColor : ""}`}
                    onClick={() => handleOAuthConnect(platform)}
                    disabled={isComingSoon || isConnecting}
                  >
                    {isConnecting ? (
                      <><Loader2 className="h-4 w-4 mr-2 animate-spin" />{isPtBr ? "Conectando..." : "Connecting..."}</>
                    ) : (
                      <>{isPtBr ? `Conectar ${platform.name}` : `Connect ${platform.name}`}</>
                    )}
                  </Button>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      <div className="text-xs text-muted-foreground p-3 bg-muted/30 rounded-lg">
        <p className="font-medium mb-1">{isPtBr ? "Sobre os conectores:" : "About connectors:"}</p>
        <ul className="list-disc list-inside space-y-1">
          <li>{isPtBr ? "TikTok: Publica vídeos, responde DMs e gerencia Shop automaticamente" : "TikTok: Publishes videos, replies to DMs and manages Shop automatically"}</li>
          <li>{isPtBr ? "YouTube: Requer app Google Cloud com API YouTube Data v3 (em breve)" : "YouTube: Requires Google Cloud app with YouTube Data API v3 (coming soon)"}</li>
          <li>{isPtBr ? "O conteúdo gerado é compatível com ambas plataformas" : "Generated content is compatible with both platforms"}</li>
        </ul>
      </div>
    </div>
  );
}
