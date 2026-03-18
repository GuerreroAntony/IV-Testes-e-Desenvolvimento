import { useMemo } from "react";
import { useAllSimulatedMetrics, useB2CSandboxMode, formatMetricNumber, applyTimeVariation } from "@/hooks/useSimulatedMetrics";
import { SimulatedMetricsBadge } from "./SimulatedMetricsBadge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Users, Eye, BarChart3, TrendingUp } from "lucide-react";

interface CampaignSimulatedMetricsProps {
  influencerIds: string[];
  className?: string;
}

export const CampaignSimulatedMetrics = ({ influencerIds, className }: CampaignSimulatedMetricsProps) => {
  const isB2CMode = useB2CSandboxMode();
  const { data: allMetrics } = useAllSimulatedMetrics();

  const aggregatedMetrics = useMemo(() => {
    if (!allMetrics || !influencerIds.length) return null;

    const relevantMetrics = allMetrics.filter(m => influencerIds.includes(m.influencer_id));
    if (!relevantMetrics.length) return null;

    const totalFollowers = relevantMetrics.reduce((sum, m) => 
      sum + applyTimeVariation(m.follower_count_simulated, m.variation_seed), 0);
    const totalReach = relevantMetrics.reduce((sum, m) => 
      sum + applyTimeVariation(m.avg_reach_simulated, m.variation_seed + 10), 0);
    const totalViews = relevantMetrics.reduce((sum, m) => 
      sum + applyTimeVariation(m.avg_views_simulated, m.variation_seed + 20), 0);
    const avgEngagement = relevantMetrics.reduce((sum, m) => 
      sum + m.engagement_rate_simulated, 0) / relevantMetrics.length;

    return {
      totalFollowers,
      totalReach,
      totalViews,
      avgEngagement: Math.round(avgEngagement * 100) / 100,
      influencerCount: relevantMetrics.length,
    };
  }, [allMetrics, influencerIds]);

  if (!isB2CMode || !aggregatedMetrics) {
    return null;
  }

  return (
    <Card className={className}>
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg">Projeção de Alcance</CardTitle>
          <SimulatedMetricsBadge />
        </div>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="text-center p-3 bg-muted/30 rounded-lg">
            <Users className="h-5 w-5 mx-auto mb-1 text-primary" />
            <p className="text-xl font-bold">{formatMetricNumber(aggregatedMetrics.totalFollowers)}</p>
            <p className="text-xs text-muted-foreground">Alcance Total</p>
          </div>
          <div className="text-center p-3 bg-muted/30 rounded-lg">
            <Eye className="h-5 w-5 mx-auto mb-1 text-blue-500" />
            <p className="text-xl font-bold">{formatMetricNumber(aggregatedMetrics.totalReach)}</p>
            <p className="text-xs text-muted-foreground">Alcance estimado</p>
          </div>
          <div className="text-center p-3 bg-muted/30 rounded-lg">
            <BarChart3 className="h-5 w-5 mx-auto mb-1 text-green-500" />
            <p className="text-xl font-bold">{formatMetricNumber(aggregatedMetrics.totalViews)}</p>
            <p className="text-xs text-muted-foreground">Visualizações estimadas</p>
          </div>
          <div className="text-center p-3 bg-muted/30 rounded-lg">
            <TrendingUp className="h-5 w-5 mx-auto mb-1 text-orange-500" />
            <p className="text-xl font-bold">{aggregatedMetrics.avgEngagement}%</p>
            <p className="text-xs text-muted-foreground">Engajamento estimado</p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};
