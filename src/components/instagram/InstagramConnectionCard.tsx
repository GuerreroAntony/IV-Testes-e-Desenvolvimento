import { Instagram, Link2, Unlink, AlertCircle, CheckCircle, Loader2, Calendar, Shield } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useInstagramAccount, useDisconnectInstagram } from "@/hooks/useInstagramAccounts";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useState } from "react";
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

interface InstagramConnectionCardProps {
  influencerId: string;
  influencerName: string;
}

export function InstagramConnectionCard({ influencerId, influencerName }: InstagramConnectionCardProps) {
  const { language } = useLanguage();
  const isPtBr = language === "pt-BR";
  const { data: account, isLoading, refetch } = useInstagramAccount(influencerId);
  const disconnect = useDisconnectInstagram();
  const [showDisconnectDialog, setShowDisconnectDialog] = useState(false);
  const [connecting, setConnecting] = useState(false);

  const handleConnect = async () => {
    setConnecting(true);
    try {
      const { data, error } = await supabase.functions.invoke("instagram-oauth-start", {
        body: { influencerId },
      });

      if (error) throw error;

      if (data?.authUrl) {
        // Open OAuth popup
        window.open(data.authUrl, "instagram-auth", "width=600,height=700");
        
        // Listen for OAuth completion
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

  const isTokenExpired = account?.token_expires_at 
    ? new Date(account.token_expires_at) < new Date()
    : false;

  const formatConnectionDate = (dateStr: string) => {
    return format(new Date(dateStr), "dd/MM/yyyy 'às' HH:mm", { 
      locale: isPtBr ? ptBR : enUS 
    });
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Instagram className="h-5 w-5" />
            {isPtBr ? "Conexão Instagram" : "Instagram Connection"}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-2 text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            {isPtBr ? "Carregando..." : "Loading..."}
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Instagram className="h-5 w-5 text-pink-500" />
              {isPtBr ? "Conexão Instagram" : "Instagram Connection"}
            </CardTitle>
            <CardDescription>
              {isPtBr 
                ? "Conecte via Meta Graph API para habilitar publicação manual" 
                : "Connect via Meta Graph API to enable manual publishing"
              }
            </CardDescription>
          </div>
          {account?.is_connected && (
            <Badge 
              variant="outline" 
              className={isTokenExpired 
                ? "bg-yellow-500/10 text-yellow-600 border-yellow-500/30" 
                : "bg-green-500/10 text-green-600 border-green-500/30"
              }
            >
              {isTokenExpired ? (
                <>
                  <AlertCircle className="h-3 w-3 mr-1" />
                  {isPtBr ? "Token Expirado" : "Token Expired"}
                </>
              ) : (
                <>
                  <CheckCircle className="h-3 w-3 mr-1" />
                  {isPtBr ? "Conectado" : "Connected"}
                </>
              )}
            </Badge>
          )}
        </CardHeader>
        <CardContent className="space-y-4">
          {account?.is_connected ? (
            <>
              <div className="flex items-center gap-4 p-4 bg-muted/30 rounded-lg">
                <div className="h-12 w-12 rounded-full bg-gradient-to-br from-purple-500 via-pink-500 to-orange-500 flex items-center justify-center">
                  <Instagram className="h-6 w-6 text-white" />
                </div>
                <div className="flex-1">
                  <p className="font-medium">@{account.ig_username || account.ig_user_id}</p>
                  <p className="text-sm text-muted-foreground">
                    ID: {account.ig_user_id}
                  </p>
                </div>
              </div>

              {/* Connection Details */}
              <div className="grid gap-3 text-sm">
                <div className="flex items-center gap-2 text-muted-foreground">
                  <Calendar className="h-4 w-4" />
                  <span>{isPtBr ? "Conectado em:" : "Connected on:"}</span>
                  <span className="font-medium text-foreground">
                    {formatConnectionDate(account.created_at)}
                  </span>
                </div>
                {account.token_expires_at && (
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <AlertCircle className="h-4 w-4" />
                    <span>{isPtBr ? "Token expira em:" : "Token expires:"}</span>
                    <span className={`font-medium ${isTokenExpired ? 'text-destructive' : 'text-foreground'}`}>
                      {formatConnectionDate(account.token_expires_at)}
                    </span>
                  </div>
                )}
              </div>

              {/* Safety Notice */}
              <div className="flex items-start gap-2 p-3 bg-blue-500/10 rounded-lg text-blue-600 text-sm">
                <Shield className="h-4 w-4 mt-0.5 flex-shrink-0" />
                <div>
                  <p className="font-medium">
                    {isPtBr ? "Modo Seguro Ativo" : "Safe Mode Active"}
                  </p>
                  <p className="text-xs mt-1 opacity-80">
                    {isPtBr 
                      ? "Nenhum conteúdo será publicado automaticamente. Envio apenas manual com aprovação explícita."
                      : "No content will be published automatically. Manual send only with explicit approval."
                    }
                  </p>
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

              <div className="flex gap-2">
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
                  variant="ghost"
                  onClick={() => setShowDisconnectDialog(true)}
                  className="gap-2 text-destructive hover:text-destructive hover:bg-destructive/10"
                >
                  <Unlink className="h-4 w-4" />
                  {isPtBr ? "Desconectar" : "Disconnect"}
                </Button>
              </div>
            </>
          ) : (
            <>
              <div className="text-center py-6">
                <div className="h-16 w-16 mx-auto rounded-full bg-gradient-to-br from-purple-500/20 via-pink-500/20 to-orange-500/20 flex items-center justify-center mb-4">
                  <Instagram className="h-8 w-8 text-pink-500" />
                </div>
                <p className="text-muted-foreground mb-4">
                  {isPtBr 
                    ? `Conecte a conta Instagram de ${influencerName} para habilitar publicação manual`
                    : `Connect ${influencerName}'s Instagram account to enable manual posting`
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
                  <li>{isPtBr ? "App Meta Developer configurado" : "Meta Developer App configured"}</li>
                </ul>
              </div>

              {/* Permissions Info */}
              <div className="text-xs text-muted-foreground p-3 bg-muted/30 rounded-lg">
                <p className="font-medium mb-1">{isPtBr ? "Permissões solicitadas:" : "Requested permissions:"}</p>
                <ul className="list-disc list-inside space-y-1">
                  <li>instagram_basic</li>
                  <li>instagram_content_publish</li>
                  <li>pages_show_list</li>
                </ul>
              </div>
            </>
          )}
        </CardContent>
      </Card>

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
    </>
  );
}
