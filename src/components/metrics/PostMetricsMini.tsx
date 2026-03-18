import { useContentItemMetrics } from "@/hooks/useContentItemMetrics";
import { Eye, Heart, MessageCircle, TrendingUp, BarChart3, Clock, WifiOff } from "lucide-react";
import { formatDistanceToNow, format } from "date-fns";
import { ptBR } from "date-fns/locale";

interface PostMetricsMiniProps {
  contentItemId: string;
  isConnected?: boolean;
}

function formatMetricValue(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}k`;
  return String(n);
}

function metricAge(lastSyncedAt: string): string {
  const date = new Date(lastSyncedAt);
  const diffH = (Date.now() - date.getTime()) / 3600000;
  if (diffH < 1) return "há menos de 1h";
  if (diffH < 24) return `há ${Math.round(diffH)}h`;
  return `em ${format(date, "dd/MM HH:mm", { locale: ptBR })}`;
}

export const PostMetricsMini = ({ contentItemId, isConnected = true }: PostMetricsMiniProps) => {
  const { data: metrics, isLoading } = useContentItemMetrics(contentItemId);

  if (!isConnected) return null;

  if (isLoading) {
    return (
      <div className="flex items-center gap-1.5 text-xs text-muted-foreground animate-pulse">
        <BarChart3 className="h-3 w-3" />
        <span>Carregando métricas...</span>
      </div>
    );
  }

  if (!metrics) {
    return (
      <div className="flex items-center gap-1.5 text-xs text-muted-foreground/70">
        <Clock className="h-3 w-3" />
        <span>Métricas em processamento</span>
      </div>
    );
  }

  if (metrics.metrics_availability === "unavailable") {
    return (
      <div className="flex items-center gap-1.5 text-xs text-muted-foreground/70">
        <WifiOff className="h-3 w-3" />
        <span>Métricas indisponíveis para este formato</span>
      </div>
    );
  }

  if (metrics.metrics_availability === "processing") {
    return (
      <div className="flex items-center gap-1.5 text-xs text-muted-foreground/70">
        <Clock className="h-3 w-3" />
        <span>Métricas em processamento</span>
      </div>
    );
  }

  const hasAnyMetric = metrics.reach > 0 || metrics.impressions > 0 || metrics.likes > 0 || metrics.comments > 0;

  if (!hasAnyMetric) {
    return (
      <div className="flex items-center gap-1.5 text-xs text-muted-foreground/70">
        <Clock className="h-3 w-3" />
        <span>Métricas em processamento</span>
      </div>
    );
  }

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center gap-3 text-xs">
        {metrics.reach > 0 && (
          <span className="flex items-center gap-1 text-muted-foreground">
            <Eye className="h-3 w-3" />
            <span className="font-medium text-foreground">{formatMetricValue(metrics.reach)}</span>
            alcance
          </span>
        )}
        {metrics.impressions > 0 && (
          <span className="flex items-center gap-1 text-muted-foreground">
            <BarChart3 className="h-3 w-3" />
            <span className="font-medium text-foreground">{formatMetricValue(metrics.impressions)}</span>
            impressões
          </span>
        )}
        {metrics.likes > 0 && (
          <span className="flex items-center gap-1 text-muted-foreground">
            <Heart className="h-3 w-3" />
            <span className="font-medium text-foreground">{formatMetricValue(metrics.likes)}</span>
            curtidas
          </span>
        )}
        {metrics.comments > 0 && (
          <span className="flex items-center gap-1 text-muted-foreground">
            <MessageCircle className="h-3 w-3" />
            <span className="font-medium text-foreground">{formatMetricValue(metrics.comments)}</span>
            comentários
          </span>
        )}
        {metrics.engagement_rate > 0 && (
          <span className="flex items-center gap-1 text-muted-foreground">
            <TrendingUp className="h-3 w-3" />
            <span className="font-medium text-foreground">{metrics.engagement_rate.toFixed(1)}%</span>
            eng.
          </span>
        )}
      </div>
      <p className="text-[10px] text-muted-foreground/60">
        Atualizado {metricAge(metrics.last_synced_at)}
        {metrics.match_method && (
          <span className="ml-1 opacity-50">· {metrics.match_method}</span>
        )}
      </p>
    </div>
  );
};
