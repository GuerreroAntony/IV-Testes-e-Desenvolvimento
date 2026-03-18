import { BarChart3, TrendingUp, Users, Eye, Heart, MessageCircle, Bookmark, Share2, Loader2 } from "lucide-react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { NicheBadge } from "@/components/ui/NicheBadge";
import { InfluencerAvatar } from "@/components/ui/InfluencerAvatar";
import { Badge } from "@/components/ui/badge";
import { useInfluencers } from "@/hooks/useInfluencers";
import { useSettings } from "@/hooks/useSettings";
import { 
  useSimMetricsWithRealtime, 
  useAggregatedMetrics, 
  useSeedSimMetrics,
  formatMetricValue, 
  formatEngagementRate 
} from "@/hooks/useRealtimeSimMetrics";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";

const Analytics = () => {
  const { data: influencers } = useInfluencers();
  const { data: settings } = useSettings();
  const { data: simMetrics, isLoading: metricsLoading } = useSimMetricsWithRealtime();
  const aggregated = useAggregatedMetrics();
  const seedMetrics = useSeedSimMetrics();
  const [selectedInfluencer, setSelectedInfluencer] = useState<string>("all");
  
  const simEnabled = settings?.sim_metrics_enabled ?? true;
  
  // Auto-seed if no metrics exist
  useEffect(() => {
    if (simEnabled && influencers?.length && simMetrics && simMetrics.length === 0 && !seedMetrics.isPending) {
      seedMetrics.mutate();
    }
  }, [simEnabled, influencers, simMetrics, seedMetrics]);

  // Get metrics for a specific influencer
  const getInfluencerMetrics = (influencerId: string) => {
    return simMetrics?.find(m => m.influencer_id === influencerId);
  };

  // Filter metrics if a specific influencer is selected
  const displayedAggregated = selectedInfluencer === "all" 
    ? aggregated 
    : (() => {
        const m = getInfluencerMetrics(selectedInfluencer);
        if (!m) return null;
        return {
          total_followers: m.followers_count,
          total_reach: m.reach_7d,
          total_impressions: m.impressions_7d,
          total_likes: m.likes_7d,
          total_comments: m.comments_7d,
          total_shares: m.shares_7d,
          total_saves: m.saves_7d,
          avg_engagement_rate: m.engagement_rate,
          influencer_count: 1,
        };
      })();

  const metrics = [
    { label: "Followers", icon: Users, value: displayedAggregated ? formatMetricValue(displayedAggregated.total_followers) : "--" },
    { label: "Reach (7d)", icon: Eye, value: displayedAggregated ? formatMetricValue(displayedAggregated.total_reach) : "--" },
    { label: "Impressions (7d)", icon: TrendingUp, value: displayedAggregated ? formatMetricValue(displayedAggregated.total_impressions) : "--" },
    { label: "Likes (7d)", icon: Heart, value: displayedAggregated ? formatMetricValue(displayedAggregated.total_likes) : "--" },
    { label: "Comments (7d)", icon: MessageCircle, value: displayedAggregated ? formatMetricValue(displayedAggregated.total_comments) : "--" },
    { label: "Saves (7d)", icon: Bookmark, value: displayedAggregated ? formatMetricValue(displayedAggregated.total_saves) : "--" },
    { label: "Shares (7d)", icon: Share2, value: displayedAggregated ? formatMetricValue(displayedAggregated.total_shares) : "--" },
    { label: "Engagement Rate", icon: BarChart3, value: displayedAggregated ? formatEngagementRate(displayedAggregated.avg_engagement_rate) : "--" },
  ];

  return (
    <DashboardLayout>
      <div className="space-y-6 animate-fade-in">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
              <BarChart3 className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h1 className="text-2xl font-semibold tracking-tight">Analytics</h1>
              <p className="text-muted-foreground text-sm">
                Track performance metrics across influencers
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {simEnabled && (
              <Badge variant="outline" className="text-xs">
                <span className="h-2 w-2 rounded-full bg-primary animate-pulse mr-1.5" />
                Sim Metrics: ON
              </Badge>
            )}
            <Select value={selectedInfluencer} onValueChange={setSelectedInfluencer}>
              <SelectTrigger className="w-full sm:w-56">
                <SelectValue placeholder="Select influencer" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Influencers (Consolidated)</SelectItem>
                {influencers?.map((inf) => (
                  <SelectItem key={inf.id} value={inf.id}>{inf.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Loading state */}
        {metricsLoading && (
          <Card className="border-muted">
            <CardContent className="py-4 flex items-center gap-3">
              <Loader2 className="h-4 w-4 animate-spin text-primary" />
              <span className="text-sm text-muted-foreground">Carregando métricas...</span>
            </CardContent>
          </Card>
        )}

        {/* Seeding state */}
        {!metricsLoading && simMetrics?.length === 0 && (
          <Card className="border-warning/30 bg-warning/5">
            <CardContent className="py-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Loader2 className="h-4 w-4 animate-spin text-warning" />
                  <span className="text-sm">Inicializando métricas simuladas...</span>
                </div>
                <Button size="sm" variant="outline" onClick={() => seedMetrics.mutate()} disabled={seedMetrics.isPending}>
                  Inicializar agora
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Metrics Grid */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {metrics.map((metric) => (
            <Card key={metric.label}>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardDescription className="text-sm">{metric.label}</CardDescription>
                <metric.icon className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <p className={`text-2xl font-semibold ${metric.value === "--" ? "text-muted-foreground/50" : ""}`}>
                  {metric.value}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Per-Influencer Breakdown */}
        <Card>
          <CardHeader>
            <CardTitle>Influencer Breakdown</CardTitle>
            <CardDescription>Individual performance metrics (updated in real-time)</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {influencers?.filter(i => i.status === 'Active').map((influencer) => {
                const m = getInfluencerMetrics(influencer.id);
                return (
                  <div
                    key={influencer.id}
                    className="flex items-center justify-between p-4 rounded-lg bg-muted/30"
                  >
                    <div className="flex items-center gap-3">
                      <InfluencerAvatar 
                        photoUrl={influencer.profile_photo_url} 
                        name={influencer.name} 
                        size="sm" 
                      />
                      <div>
                        <p className="font-medium">{influencer.name}</p>
                        <p className="text-sm text-muted-foreground font-mono">@{influencer.handle}</p>
                      </div>
                      <NicheBadge niche={influencer.niche} />
                      {m?.tier && (
                        <Badge variant="outline" className="text-xs capitalize">{m.tier}</Badge>
                      )}
                    </div>
                    <div className="grid grid-cols-4 gap-8 text-center">
                      <div>
                        <p className={`text-lg font-semibold ${m ? "" : "text-muted-foreground/50"}`}>
                          {m ? formatMetricValue(m.followers_count) : "--"}
                        </p>
                        <p className="text-xs text-muted-foreground">Followers</p>
                      </div>
                      <div>
                        <p className={`text-lg font-semibold ${m ? "" : "text-muted-foreground/50"}`}>
                          {m ? formatMetricValue(m.reach_7d) : "--"}
                        </p>
                        <p className="text-xs text-muted-foreground">Reach</p>
                      </div>
                      <div>
                        <p className={`text-lg font-semibold ${m ? "" : "text-muted-foreground/50"}`}>
                          {m ? formatMetricValue(m.likes_7d) : "--"}
                        </p>
                        <p className="text-xs text-muted-foreground">Likes</p>
                      </div>
                      <div>
                        <p className={`text-lg font-semibold ${m ? "" : "text-muted-foreground/50"}`}>
                          {m ? formatEngagementRate(m.engagement_rate) : "--%"}
                        </p>
                        <p className="text-xs text-muted-foreground">Rate</p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
};

export default Analytics;
