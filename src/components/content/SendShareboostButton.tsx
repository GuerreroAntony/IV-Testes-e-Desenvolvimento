import { useState } from "react";
import { Send, Loader2, CheckCircle, Clock, AlertCircle, ExternalLink, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { getAdminSessionToken } from "@/lib/adminSession";

interface SendShareboostButtonProps {
  contentItemId: string;
  influencerId: string;
  hasMedia: boolean;
  mediaUrl?: string;
  contentType?: string;
  disabled?: boolean;
}

const useShareboostJob = (contentItemId: string) => {
  return useQuery({
    queryKey: ["shareboost-job", contentItemId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("publish_jobs")
        .select("*")
        .eq("content_item_id", contentItemId)
        .eq("platform", "shareboost")
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    enabled: !!contentItemId,
    refetchInterval: (query) => {
      const job = query.state.data;
      if (job?.status === "Publishing") return 10000;
      return false;
    },
  });
};

const useShareboostReadiness = (influencerId: string) => {
  return useQuery({
    queryKey: ["shareboost-readiness", influencerId],
    queryFn: async () => {
      // Check if influencer has a linked & enabled shareboost account
      const { data: links, error: linksErr } = await supabase
        .from("influencer_shareboost_links")
        .select("id, shareboost_account_id, shareboost_accounts(id, account_id, integration_id, shareboost_integrations(id, location_id, access_token, is_active))")
        .eq("influencer_id", influencerId)
        .eq("enabled", true)
        .limit(1);
      if (linksErr) throw linksErr;

      if (!links || links.length === 0) {
        return { ready: false, reason: "Influencer sem conta Shareboost vinculada. Vincule na aba Integrações do influenciador." };
      }

      const link = links[0] as any;
      const account = link.shareboost_accounts;
      if (!account) {
        return { ready: false, reason: "Conta Shareboost vinculada não encontrada. Sincronize as contas em Settings → Integrações." };
      }

      const integration = account.shareboost_integrations;
      if (!integration) {
        return { ready: false, reason: "Integração Shareboost não encontrada. Configure em Settings → Integrações." };
      }

      if (!integration.location_id || !integration.access_token) {
        return { ready: false, reason: "Falta configurar Location ID ou Access Token. Acesse Settings → Integrações → Shareboost." };
      }

      if (!integration.is_active) {
        return { ready: false, reason: "Integração Shareboost está desativada. Ative em Settings → Integrações." };
      }

      return { ready: true, reason: null };
    },
    enabled: !!influencerId,
  });
};

export function SendShareboostButton({
  contentItemId,
  influencerId,
  hasMedia,
  mediaUrl,
  contentType,
  disabled,
}: SendShareboostButtonProps) {
  const [sending, setSending] = useState(false);
  const queryClient = useQueryClient();
  const { data: job, isLoading: jobLoading } = useShareboostJob(contentItemId);
  const { data: readiness } = useShareboostReadiness(influencerId);

  const handleSend = async () => {
    setSending(true);
    try {
      const sessionToken = getAdminSessionToken();
      const { data, error } = await supabase.functions.invoke("shareboost-publish", {
        body: { contentItemId },
        headers: { "x-session-token": sessionToken || "" },
      });

      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      queryClient.invalidateQueries({ queryKey: ["shareboost-job", contentItemId] });
      queryClient.invalidateQueries({ queryKey: ["publish-jobs-dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["content-queue"] });
      toast.success("Enviado para Shareboost!");
    } catch (err: any) {
      toast.error(err.message || "Erro ao enviar");
    } finally {
      setSending(false);
    }
  };

  // Compute specific disabled reason
  const getDisabledReason = (): string | null => {
    if (!readiness?.ready) return readiness?.reason || "Verificando configuração...";
    if (!hasMedia) return "Conteúdo sem mídia (URL pública HTTPS necessária).";
    if (mediaUrl && !mediaUrl.startsWith("https://")) return "URL da mídia não é HTTPS pública.";
    if (contentType && !["post", "story", "reel", "feed_post", "reel_video", "story_sequence"].includes(contentType)) {
      return `Tipo de conteúdo "${contentType}" não suportado. Apenas post, story ou reel.`;
    }
    return null;
  };

  // Posted
  if (job?.status === "Posted") {
    return (
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <div className="flex items-center gap-1">
              <Badge variant="outline" className="bg-green-500/10 text-green-600 border-green-500/30">
                <CheckCircle className="h-3 w-3 mr-1" />
                Publicado
              </Badge>
              {job.platform_permalink && (
                <a
                  href={job.platform_permalink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-muted-foreground hover:text-primary"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
            </div>
          </TooltipTrigger>
          <TooltipContent>
            <p>
              {job.confirmation_source?.includes("reconcile") ? "Publicado (Reconciliado)" :
               job.confirmation_source === "poll_confirmed" ? "Publicado (Polling)" :
               job.confirmation_source === "api_ack" ? "Publicado (API)" :
               "Publicado via Shareboost"}
            </p>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );
  }

  // Publishing
  if (job?.status === "Publishing") {
    return (
      <Badge variant="outline" className="bg-blue-500/10 text-blue-500 border-blue-500/20">
        <Loader2 className="h-3 w-3 mr-1 animate-spin" />
        Enviando...
      </Badge>
    );
  }

  // Failed - show retry
  if (job?.status === "Failed") {
    return (
      <div className="flex items-center gap-1">
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <Badge variant="outline" className="bg-red-500/10 text-red-500 border-red-500/20 cursor-help">
                <AlertCircle className="h-3 w-3 mr-1" />
                Falhou
              </Badge>
            </TooltipTrigger>
            <TooltipContent>
              <p>{job.last_error || "Erro ao publicar"}</p>
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
        <Button
          variant="ghost"
          size="sm"
          onClick={handleSend}
          disabled={sending}
          className="gap-1 h-6 px-2 text-xs"
        >
          {sending ? <Loader2 className="h-3 w-3 animate-spin" /> : <RefreshCw className="h-3 w-3" />}
          Retry
        </Button>
      </div>
    );
  }

  const disabledReason = getDisabledReason();
  const isDisabled = !!disabledReason || sending || disabled || jobLoading;

  // Not ready - show reason
  if (disabledReason) {
    return (
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="ghost" size="sm" disabled className="gap-1.5 text-muted-foreground">
              <Send className="h-3.5 w-3.5" />
              Shareboost
            </Button>
          </TooltipTrigger>
          <TooltipContent className="max-w-[300px]">
            <p className="text-xs">{disabledReason}</p>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );
  }

  // Ready to send
  return (
    <Button
      variant="outline"
      size="sm"
      onClick={handleSend}
      disabled={isDisabled}
      className="gap-1.5"
    >
      {sending ? (
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
      ) : (
        <Send className="h-3.5 w-3.5 text-blue-500" />
      )}
      Enviar via Shareboost
    </Button>
  );
}
