/**
 * ContentCardMetricsMini
 * 
 * Compact post-level metrics for any published content card.
 * - Reads from content_item_metrics only (no API calls)
 * - Batched query mode via context (avoids N+1)
 * - Shows age of metrics, availability state
 */

import { Eye, Heart, MessageCircle, BarChart3, Clock, WifiOff } from "lucide-react";
import { ContentItemMetrics, useContentItemMetrics, useContentItemMetricsBatch } from "@/hooks/useContentItemMetrics";
import { createContext, useContext } from "react";
import { formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";
import { format } from "date-fns";

// ─── Batch Context ──────────────────────────────────────────
// When rendering a list, wrap with ContentMetricsBatchProvider to avoid N+1

interface BatchContextValue {
  metricsMap: Record<string, ContentItemMetrics>;
  isLoading: boolean;
}

const BatchContext = createContext<BatchContextValue | null>(null);

interface ContentMetricsBatchProviderProps {
  contentItemIds: string[];
  children: React.ReactNode;
}

export const ContentMetricsBatchProvider = ({ contentItemIds, children }: ContentMetricsBatchProviderProps) => {
  const { data: metricsMap = {}, isLoading } = useContentItemMetricsBatch(contentItemIds);
  return (
    <BatchContext.Provider value={{ metricsMap, isLoading }}>
      {children}
    </BatchContext.Provider>
  );
};

// ─── Helpers ────────────────────────────────────────────────

function formatMetric(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}k`;
  return String(n);
}

function metricAge(lastSyncedAt: string): string {
  const date = new Date(lastSyncedAt);
  const diffMs = Date.now() - date.getTime();
  const diffH = diffMs / 3600000;
  if (diffH < 1) return "há menos de 1h";
  if (diffH < 24) return `há ${Math.round(diffH)}h`;
  return `em ${format(date, "dd/MM HH:mm", { locale: ptBR })}`;
}

// ─── Inner display ──────────────────────────────────────────

interface MetricsDisplayProps {
  metrics: ContentItemMetrics | null | undefined;
  isLoading?: boolean;
  compact?: boolean;
}

function MetricsDisplay({ metrics, isLoading, compact }: MetricsDisplayProps) {
  if (isLoading) {
    return (
      <div className="flex items-center gap-1.5 text-xs text-muted-foreground animate-pulse">
        <BarChart3 className="h-3 w-3 shrink-0" />
        <span>Carregando...</span>
      </div>
    );
  }

  if (!metrics) {
    return (
      <div className="flex items-center gap-1.5 text-xs text-muted-foreground/70">
        <Clock className="h-3 w-3 shrink-0" />
        <span>Métricas em processamento</span>
      </div>
    );
  }

  if (metrics.metrics_availability === "unavailable") {
    return (
      <div className="flex items-center gap-1.5 text-xs text-muted-foreground/70">
        <WifiOff className="h-3 w-3 shrink-0" />
        <span>Métricas indisponíveis para este formato</span>
      </div>
    );
  }

  if (metrics.metrics_availability === "processing") {
    return (
      <div className="flex items-center gap-1.5 text-xs text-muted-foreground/70">
        <Clock className="h-3 w-3 shrink-0" />
        <span>Métricas em processamento</span>
      </div>
    );
  }

  const items = [
    metrics.reach > 0 && { icon: Eye, label: "alcance", value: formatMetric(metrics.reach) },
    metrics.impressions > 0 && { icon: BarChart3, label: "impressões", value: formatMetric(metrics.impressions) },
    metrics.likes > 0 && { icon: Heart, label: "curtidas", value: formatMetric(metrics.likes) },
    metrics.comments > 0 && { icon: MessageCircle, label: "comentários", value: formatMetric(metrics.comments) },
  ].filter(Boolean) as { icon: any; label: string; value: string }[];

  if (items.length === 0) {
    return (
      <div className="flex items-center gap-1.5 text-xs text-muted-foreground/70">
        <Clock className="h-3 w-3 shrink-0" />
        <span>Métricas em processamento</span>
      </div>
    );
  }

  if (compact) {
    // Ultra-compact: only reach + likes inline
    return (
      <div className="flex items-center gap-2 text-[10px] text-muted-foreground">
        {metrics.reach > 0 && (
          <span className="flex items-center gap-0.5">
            <Eye className="h-2.5 w-2.5" />
            <span className="font-medium text-foreground">{formatMetric(metrics.reach)}</span>
          </span>
        )}
        {metrics.likes > 0 && (
          <span className="flex items-center gap-0.5">
            <Heart className="h-2.5 w-2.5" />
            <span className="font-medium text-foreground">{formatMetric(metrics.likes)}</span>
          </span>
        )}
        <span className="text-muted-foreground/50">• {metricAge(metrics.last_synced_at)}</span>
      </div>
    );
  }

  return (
    <div className="space-y-1">
      <div className="flex flex-wrap items-center gap-2.5 text-xs">
        {items.map(({ icon: Icon, label, value }) => (
          <span key={label} className="flex items-center gap-1 text-muted-foreground">
            <Icon className="h-3 w-3 shrink-0" />
            <span className="font-medium text-foreground">{value}</span>
            <span className="hidden sm:inline">{label}</span>
          </span>
        ))}
      </div>
      <p className="text-[10px] text-muted-foreground/60">
        Atualizado {metricAge(metrics.last_synced_at)}
      </p>
    </div>
  );
}

// ─── Public component ────────────────────────────────────────

interface ContentCardMetricsMiniProps {
  contentItemId: string;
  isPublished?: boolean;   // only show when published
  compact?: boolean;       // ultra-compact row mode
}

export const ContentCardMetricsMini = ({
  contentItemId,
  isPublished = true,
  compact = false,
}: ContentCardMetricsMiniProps) => {
  const batchCtx = useContext(BatchContext);

  // If inside a batch provider, use batch data
  if (batchCtx) {
    if (!isPublished) return null;
    const metrics = batchCtx.metricsMap[contentItemId] ?? null;
    return <MetricsDisplay metrics={metrics} isLoading={batchCtx.isLoading} compact={compact} />;
  }

  // Standalone mode (single item)
  // eslint-disable-next-line react-hooks/rules-of-hooks
  const { data: metrics, isLoading } = useContentItemMetrics(isPublished ? contentItemId : null);
  if (!isPublished) return null;
  return <MetricsDisplay metrics={metrics} isLoading={isLoading} compact={compact} />;
};
