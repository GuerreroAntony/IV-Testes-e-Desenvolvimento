import { formatMetricNumber } from "@/hooks/useSimulatedMetrics";
import { SimulatedMetricsBadge } from "./SimulatedMetricsBadge";
import { Users, Eye, TrendingUp, BarChart3, Wifi, AlertTriangle } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { useSettings } from "@/hooks/useSettings";
import { useRealtimeSimMetrics, useSimMetrics } from "@/hooks/useRealtimeSimMetrics";
import { useShareboostConnectionStatus } from "@/hooks/useContentItemMetrics";
import { Badge } from "@/components/ui/badge";

interface InfluencerMetricsDisplayProps {
  influencerId: string;
  variant?: 'compact' | 'full' | 'card';
  showBadge?: boolean;
}

export const InfluencerMetricsDisplay = ({ 
  influencerId, 
  variant = 'compact',
  showBadge = true 
}: InfluencerMetricsDisplayProps) => {
  const { data: settings } = useSettings();
  useRealtimeSimMetrics();
  const { data: simMetrics } = useSimMetrics();
  const { data: isConnected } = useShareboostConnectionStatus(influencerId);
  
  const simEnabled = settings?.sim_metrics_enabled ?? true;
  const metrics = simMetrics?.find(m => m.influencer_id === influencerId);

  if (!simEnabled || !metrics) {
    return null;
  }

  // Source label: real (Shareboost) vs simulated - check via connection status
  // Connected = active link + successful sync in 48h. Followers=0 does NOT affect this.
  const isReal = !!isConnected;
  const followersZero = isReal && (metrics.followers_count === 0 || !metrics.followers_count);
  
  const displayMetrics = {
    followers: metrics.followers_count,
    reach: metrics.reach_7d,
    views: metrics.impressions_7d,
    engagementRate: metrics.engagement_rate,
  };

  const sourceBadge = isReal ? (
    <Badge variant="outline" className="text-xs gap-1 border-primary/40 text-primary bg-primary/5">
      <Wifi className="h-3 w-3" />
      Real
    </Badge>
  ) : showBadge ? <SimulatedMetricsBadge influencerId={influencerId} /> : null;

  if (variant === 'compact') {
    return (
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <span className="flex items-center gap-1">
          <Users className="h-3 w-3" />
          {formatMetricNumber(displayMetrics.followers)}
          {followersZero && (
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <AlertTriangle className="h-3 w-3 text-amber-500" />
                </TooltipTrigger>
                <TooltipContent><p className="text-xs">API retornou followers=0. Usando último valor conhecido (carry-forward).</p></TooltipContent>
              </Tooltip>
            </TooltipProvider>
          )}
        </span>
        <span>•</span>
        <span>{displayMetrics.engagementRate.toFixed(1)}%</span>
        {showBadge && sourceBadge}
      </div>
    );
  }

  if (variant === 'card') {
    return (
      <div className="grid grid-cols-2 gap-3 p-3 bg-muted/30 rounded-lg">
        <div className="flex items-center gap-2">
          <Users className="h-4 w-4 text-muted-foreground" />
          <div>
            <p className="text-xs text-muted-foreground">Seguidores</p>
            <p className="font-medium">{formatMetricNumber(displayMetrics.followers)}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Eye className="h-4 w-4 text-muted-foreground" />
          <div>
            <p className="text-xs text-muted-foreground">{isReal ? 'Alcance (7d)' : 'Alcance estimado'}</p>
            <p className="font-medium">{formatMetricNumber(displayMetrics.reach)}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <BarChart3 className="h-4 w-4 text-muted-foreground" />
          <div>
            <p className="text-xs text-muted-foreground">{isReal ? 'Impressões (7d)' : 'Visualizações estimadas'}</p>
            <p className="font-medium">{formatMetricNumber(displayMetrics.views)}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <TrendingUp className="h-4 w-4 text-muted-foreground" />
          <div>
            <p className="text-xs text-muted-foreground">{isReal ? 'Engajamento (7d)' : 'Engajamento estimado'}</p>
            <p className="font-medium">{displayMetrics.engagementRate.toFixed(1)}%</p>
          </div>
        </div>
        {showBadge && (
          <div className="col-span-2 flex justify-end">
            {sourceBadge}
          </div>
        )}
      </div>
    );
  }

  // Full variant
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <h4 className="text-sm font-medium">{isReal ? 'Métricas Reais (7d)' : 'Métricas Estimadas'}</h4>
        {showBadge && sourceBadge}
      </div>
      <div className="grid grid-cols-4 gap-4">
        <div className="text-center p-3 bg-muted/30 rounded-lg">
          <Users className="h-5 w-5 mx-auto mb-1 text-muted-foreground" />
          <p className="text-lg font-semibold">{formatMetricNumber(displayMetrics.followers)}</p>
          <p className="text-xs text-muted-foreground">Seguidores</p>
        </div>
        <div className="text-center p-3 bg-muted/30 rounded-lg">
          <Eye className="h-5 w-5 mx-auto mb-1 text-muted-foreground" />
          <p className="text-lg font-semibold">{formatMetricNumber(displayMetrics.reach)}</p>
          <p className="text-xs text-muted-foreground">{isReal ? 'Alcance (7d)' : 'Alcance estimado'}</p>
        </div>
        <div className="text-center p-3 bg-muted/30 rounded-lg">
          <BarChart3 className="h-5 w-5 mx-auto mb-1 text-muted-foreground" />
          <p className="text-lg font-semibold">{formatMetricNumber(displayMetrics.views)}</p>
          <p className="text-xs text-muted-foreground">{isReal ? 'Impressões (7d)' : 'Visualizações estimadas'}</p>
        </div>
        <div className="text-center p-3 bg-muted/30 rounded-lg">
          <TrendingUp className="h-5 w-5 mx-auto mb-1 text-muted-foreground" />
          <p className="text-lg font-semibold">{displayMetrics.engagementRate.toFixed(1)}%</p>
          <p className="text-xs text-muted-foreground">{isReal ? 'Engajamento (7d)' : 'Engajamento estimado'}</p>
        </div>
      </div>
    </div>
  );
};
