import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { History, CheckCircle, AlertCircle, Loader2, ExternalLink } from "lucide-react";
import { format } from "date-fns";

interface PublishHistorySectionProps {
  contentItemId: string;
}

export function PublishHistorySection({ contentItemId }: PublishHistorySectionProps) {
  const { data: jobs, isLoading } = useQuery({
    queryKey: ["publish-history", contentItemId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("publish_jobs")
        .select("id, status, platform, created_at, last_error, platform_permalink, confirmation_source, finished_at")
        .eq("content_item_id", contentItemId)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data || [];
    },
    enabled: !!contentItemId,
  });

  if (isLoading || !jobs || jobs.length === 0) return null;

  const statusIcon = (status: string) => {
    switch (status) {
      case "Posted": return <CheckCircle className="h-3.5 w-3.5 text-green-500" />;
      case "Failed": return <AlertCircle className="h-3.5 w-3.5 text-destructive" />;
      case "Publishing": return <Loader2 className="h-3.5 w-3.5 text-blue-500 animate-spin" />;
      default: return null;
    }
  };

  const statusLabel = (status: string, confirmationSource?: string | null) => {
    if (status === "Posted") {
      if (confirmationSource?.includes("reconcile")) return "Publicado (Reconciliado)";
      if (confirmationSource?.includes("poll") || confirmationSource === "poll_confirmed") return "Publicado (Polling)";
      if (confirmationSource === "api_ack") return "Publicado (API)";
      if (confirmationSource?.includes("promote")) return "Publicado (Auto)";
      return "Publicado";
    }
    switch (status) {
      case "Failed": return "Falhou";
      case "Publishing": return "Enviando";
      default: return status;
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        <History className="h-3.5 w-3.5" />
        Histórico de Publicações ({jobs.length})
      </div>
      <div className="space-y-1.5 max-h-40 overflow-y-auto">
        {jobs.map((job) => (
          <div
            key={job.id}
            className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md bg-muted/30 border border-border/30 text-xs"
          >
            <div className="flex items-center gap-2 min-w-0">
              {statusIcon(job.status)}
              <span className="font-medium">{statusLabel(job.status, (job as any).confirmation_source)}</span>
              {job.platform_permalink && (
                <a
                  href={job.platform_permalink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary hover:underline flex items-center gap-0.5"
                  onClick={(e) => e.stopPropagation()}
                >
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
            <div className="flex items-center gap-2 text-muted-foreground shrink-0">
              {job.last_error && job.status === "Failed" && (
                <span className="text-destructive truncate max-w-[120px]" title={job.last_error}>
                  {job.last_error}
                </span>
              )}
              <span>{format(new Date((job as any).finished_at || job.created_at), "dd/MM HH:mm")}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
