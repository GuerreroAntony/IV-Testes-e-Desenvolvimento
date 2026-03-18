import { useState } from "react";
import { Send, Loader2, CheckCircle, AlertCircle, RefreshCw, RotateCcw } from "lucide-react";
import { format } from "date-fns";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { getAdminSessionToken } from "@/lib/adminSession";

interface PublishNowButtonProps {
  contentItemId: string;
  influencerId: string;
  hasMedia: boolean;
  mediaUrl?: string;
  contentType?: string;
  disabled?: boolean;
  /** Compact mode for content cards */
  compact?: boolean;
}

export function PublishNowButton({
  contentItemId,
  influencerId,
  hasMedia,
  mediaUrl,
  contentType,
  disabled,
  compact = false,
}: PublishNowButtonProps) {
  const [sending, setSending] = useState(false);
  const queryClient = useQueryClient();

  // Get the LATEST job for this content (not .maybeSingle, use order + limit)
  const { data: job, isLoading: jobLoading } = useQuery({
    queryKey: ["shareboost-job", contentItemId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("publish_jobs")
        .select("id, status, last_error, platform_permalink, confirmation_source, finished_at")
        .eq("content_item_id", contentItemId)
        .eq("platform", "shareboost")
        .order("created_at", { ascending: false })
        .limit(1);
      if (error) throw error;
      return data?.[0] || null;
    },
    enabled: !!contentItemId,
    refetchInterval: (query) => {
      const j = query.state.data;
      if (j?.status === "Publishing") return 10000;
      return false;
    },
  });

  const { data: readiness } = useQuery({
    queryKey: ["shareboost-readiness", influencerId],
    queryFn: async () => {
      const { data: links, error } = await supabase
        .from("influencer_shareboost_links")
        .select("id, shareboost_accounts(id, account_id, integration_id, shareboost_integrations(id, location_id, access_token, is_active))")
        .eq("influencer_id", influencerId)
        .eq("enabled", true)
        .limit(1);
      if (error) throw error;

      if (!links || links.length === 0) {
        return { ready: false, reason: "Sem conta Shareboost vinculada" };
      }
      const link = links[0] as any;
      const integration = link.shareboost_accounts?.shareboost_integrations;
      if (!integration?.location_id || !integration?.access_token) {
        return { ready: false, reason: "Falta Location ID ou Token em Settings → Integrações" };
      }
      if (!integration.is_active) {
        return { ready: false, reason: "Integração Shareboost desativada" };
      }
      return { ready: true, reason: null };
    },
    enabled: !!influencerId,
  });

  const getDisabledReason = (): string | null => {
    if (!readiness?.ready) return readiness?.reason || "Verificando...";
    if (!hasMedia) return "Sem mídia disponível";
    if (mediaUrl && !mediaUrl.startsWith("https://")) return "URL da mídia não é HTTPS";
    if (contentType && !["post", "story", "reel", "feed_post", "reel_video", "story_sequence"].includes(contentType)) {
      return `Tipo "${contentType}" não suportado`;
    }
    return null;
  };

  const handlePublishNow = async (e?: React.MouseEvent) => {
    e?.stopPropagation();
    e?.preventDefault();
    setSending(true);
    try {
      await supabase
        .from("content_queue")
        .update({ status: "published" })
        .eq("content_item_id", contentItemId)
        .eq("platform", "shareboost")
        .in("status", ["ready", "queued"]);

      const sessionToken = getAdminSessionToken();
      const { data, error } = await supabase.functions.invoke("shareboost-publish", {
        body: { contentItemId },
        headers: { "x-session-token": sessionToken || "" },
      });

      if (error) throw error;
      if (data?.error && !data?.idempotent) throw new Error(data.error);

      queryClient.invalidateQueries({ queryKey: ["shareboost-job", contentItemId] });
      queryClient.invalidateQueries({ queryKey: ["publish-jobs-dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["content-queue"] });
      queryClient.invalidateQueries({ queryKey: ["publish-history", contentItemId] });
      toast.success("Enviado para publicação!");
    } catch (err: any) {
      toast.error(err.message || "Erro ao publicar");
    } finally {
      setSending(false);
    }
  };

  // Already posted - show Republicar button
  if (job?.status === "Posted") {
    return (
      <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <Badge
                variant="outline"
                className="bg-green-500/10 text-green-600 border-green-500/30 text-[10px]"
              >
                <CheckCircle className="h-3 w-3 mr-0.5" />
                {(job as any).confirmation_source?.includes("reconcile") ? "Reconciliado" :
                 (job as any).confirmation_source === "poll_confirmed" ? "Publicado (Poll)" :
                 (job as any).confirmation_source === "api_ack" ? "Publicado (API)" :
                 "Publicado"}
              </Badge>
            </TooltipTrigger>
            <TooltipContent>
              <p className="text-xs">
                {(job as any).finished_at ? format(new Date((job as any).finished_at), "dd/MM/yyyy HH:mm") : ""}
                {(job as any).confirmation_source ? ` • ${(job as any).confirmation_source}` : ""}
              </p>
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button
              variant="ghost"
              size="sm"
              disabled={sending}
              className={compact ? "gap-1 h-6 px-2 text-[10px]" : "gap-1 h-7 px-2 text-xs"}
            >
              {sending ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <RotateCcw className="h-3 w-3 text-blue-500" />
              )}
              Republicar
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent onClick={(e) => e.stopPropagation()}>
            <AlertDialogHeader>
              <AlertDialogTitle>Republicar conteúdo?</AlertDialogTitle>
              <AlertDialogDescription>
                Este conteúdo já foi publicado. Deseja publicar novamente? Um novo job de publicação será criado sem sobrescrever o histórico anterior.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancelar</AlertDialogCancel>
              <AlertDialogAction onClick={() => handlePublishNow()}>
                Republicar
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    );
  }

  // Publishing - block republish
  if (job?.status === "Publishing") {
    return (
      <Badge variant="outline" className="bg-blue-500/10 text-blue-500 border-blue-500/20 text-[10px]">
        <Loader2 className="h-3 w-3 mr-0.5 animate-spin" />
        Enviando
      </Badge>
    );
  }

  // Failed - retry
  if (job?.status === "Failed") {
    return (
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="sm"
              onClick={handlePublishNow}
              disabled={sending}
              className="gap-1 h-6 px-2 text-xs text-red-500 hover:text-red-600"
            >
              {sending ? <Loader2 className="h-3 w-3 animate-spin" /> : <RefreshCw className="h-3 w-3" />}
              Retry
            </Button>
          </TooltipTrigger>
          <TooltipContent>
            <p className="text-xs">{job.last_error || "Erro ao publicar"}</p>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );
  }

  const disabledReason = getDisabledReason();

  // Not ready - show why
  if (disabledReason) {
    return (
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="sm"
              disabled
              onClick={(e) => e.stopPropagation()}
              className={compact ? "gap-1 h-6 px-2 text-[10px] text-muted-foreground" : "gap-1 h-7 px-2 text-xs text-muted-foreground"}
            >
              <Send className="h-3 w-3" />
              {compact ? "Publicar" : "Publicar Agora"}
            </Button>
          </TooltipTrigger>
          <TooltipContent className="max-w-[280px]">
            <p className="text-xs">{disabledReason}</p>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );
  }

  // Ready to publish
  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={handlePublishNow}
      disabled={sending || disabled || jobLoading}
      className={compact ? "gap-1 h-6 px-2 text-[10px]" : "gap-1 h-7 px-2 text-xs"}
    >
      {sending ? (
        <Loader2 className="h-3 w-3 animate-spin" />
      ) : (
        <Send className="h-3 w-3 text-blue-500" />
      )}
      {compact ? "Publicar" : "Publicar Agora"}
    </Button>
  );
}
