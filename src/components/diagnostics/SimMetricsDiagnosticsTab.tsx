import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { RefreshCw, CheckCircle, AlertTriangle, Activity, Clock, Zap, Database } from "lucide-react";
import { 
  useSimMetrics, 
  useSeedSimMetrics, 
  useTickSimMetrics,
  useAutoTickSimMetrics,
  formatMetricValue 
} from "@/hooks/useRealtimeSimMetrics";
import { useSettings, useUpdateSettings } from "@/hooks/useSettings";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { formatDistanceToNow } from "date-fns";

export function SimMetricsDiagnosticsTab() {
  const { data: settings } = useSettings();
  const updateSettings = useUpdateSettings();
  const { data: simMetrics, isLoading } = useSimMetrics();
  const seedMetrics = useSeedSimMetrics();
  const tickMetrics = useTickSimMetrics();
  
  const [tickCount, setTickCount] = useState(0);
  const [lastTickTime, setLastTickTime] = useState<Date | null>(null);
  
  const simEnabled = settings?.sim_metrics_enabled ?? true;
  const simSpeed = settings?.sim_metrics_speed ?? 'demo';
  const intervalMs = simSpeed === 'demo' ? 10000 : 60000;
  
  // Auto-tick when enabled
  useAutoTickSimMetrics(simEnabled, intervalMs);
  
  // Track tick count
  useEffect(() => {
    if (simMetrics?.length) {
      const mostRecent = simMetrics.reduce((latest, m) => {
        const mTime = new Date(m.updated_at).getTime();
        return mTime > latest ? mTime : latest;
      }, 0);
      
      if (lastTickTime && mostRecent > lastTickTime.getTime()) {
        setTickCount(prev => prev + 1);
        setLastTickTime(new Date(mostRecent));
      } else if (!lastTickTime && mostRecent) {
        setLastTickTime(new Date(mostRecent));
      }
    }
  }, [simMetrics, lastTickTime]);

  const handleToggleEnabled = (enabled: boolean) => {
    updateSettings.mutate({ sim_metrics_enabled: enabled });
  };

  const handleToggleSpeed = (speed: 'demo' | 'normal') => {
    updateSettings.mutate({ sim_metrics_speed: speed });
  };

  const handleForceTick = () => {
    tickMetrics.mutate();
  };

  const handleReseed = async () => {
    // First delete all existing metrics, then reseed
    // For now just seed (will upsert)
    seedMetrics.mutate();
  };

  const mostRecentUpdate = simMetrics?.reduce((latest, m) => {
    const mTime = new Date(m.updated_at);
    return mTime > latest ? mTime : latest;
  }, new Date(0));

  const tierCounts = simMetrics?.reduce((acc, m) => {
    acc[m.tier] = (acc[m.tier] || 0) + 1;
    return acc;
  }, {} as Record<string, number>) || {};

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <Activity className="h-5 w-5 text-primary" />
            Simulated Metrics System
          </h2>
          <p className="text-sm text-muted-foreground">
            Real-time metrics simulation for demo and testing
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant={simEnabled ? "default" : "secondary"} className="gap-1">
            {simEnabled ? (
              <>
                <span className="h-2 w-2 rounded-full bg-green-400 animate-pulse" />
                ON
              </>
            ) : (
              <>
                <span className="h-2 w-2 rounded-full bg-gray-400" />
                OFF
              </>
            )}
          </Badge>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {/* Status Card */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <CheckCircle className="h-4 w-4 text-primary" />
              System Status
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <Label htmlFor="sim-enabled">Sim Metrics Enabled</Label>
              <Switch
                id="sim-enabled"
                checked={simEnabled}
                onCheckedChange={handleToggleEnabled}
              />
            </div>
            
            <div className="flex items-center justify-between">
              <Label>Update Speed</Label>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant={simSpeed === 'demo' ? 'default' : 'outline'}
                  onClick={() => handleToggleSpeed('demo')}
                >
                  Demo (10s)
                </Button>
                <Button
                  size="sm"
                  variant={simSpeed === 'normal' ? 'default' : 'outline'}
                  onClick={() => handleToggleSpeed('normal')}
                >
                  Normal (60s)
                </Button>
              </div>
            </div>

            <div className="pt-2 border-t space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Influencers tracked:</span>
                <span className="font-medium">{simMetrics?.length || 0}</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Last update:</span>
                <span className="font-medium">
                  {mostRecentUpdate && mostRecentUpdate.getTime() > 0
                    ? formatDistanceToNow(mostRecentUpdate, { addSuffix: true })
                    : "Never"}
                </span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Updates this session:</span>
                <span className="font-medium">{tickCount}</span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Tier Distribution */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <Database className="h-4 w-4 text-primary" />
              Tier Distribution
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {['micro', 'medium', 'macro', 'mega'].map(tier => (
                <div key={tier} className="flex items-center justify-between">
                  <span className="capitalize text-sm">{tier}</span>
                  <div className="flex items-center gap-2">
                    <div className="w-32 h-2 bg-muted rounded-full overflow-hidden">
                      <div 
                        className="h-full bg-primary rounded-full transition-all"
                        style={{ 
                          width: `${((tierCounts[tier] || 0) / (simMetrics?.length || 1)) * 100}%` 
                        }}
                      />
                    </div>
                    <span className="text-sm font-medium w-8 text-right">{tierCounts[tier] || 0}</span>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Actions */}
        <Card className="md:col-span-2">
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <Zap className="h-4 w-4 text-primary" />
              Actions
            </CardTitle>
            <CardDescription>Manual controls for testing and debugging</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                onClick={handleForceTick}
                disabled={tickMetrics.isPending || !simEnabled}
              >
                <RefreshCw className={`h-4 w-4 mr-2 ${tickMetrics.isPending ? 'animate-spin' : ''}`} />
                Forçar tick agora
              </Button>
              <Button
                variant="outline"
                onClick={handleReseed}
                disabled={seedMetrics.isPending}
              >
                <Database className={`h-4 w-4 mr-2 ${seedMetrics.isPending ? 'animate-spin' : ''}`} />
                Resetar e reseedar métricas
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Sample Metrics Preview */}
        {simMetrics && simMetrics.length > 0 && (
          <Card className="md:col-span-2">
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Sample Metrics (Live)</CardTitle>
              <CardDescription>First 3 influencers as example</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 sm:grid-cols-3">
                {simMetrics.slice(0, 3).map(m => (
                  <div key={m.id} className="p-3 rounded-lg bg-muted/50 space-y-2">
                    <div className="flex items-center justify-between">
                      <Badge variant="outline" className="capitalize text-xs">{m.tier}</Badge>
                      <span className="text-xs text-muted-foreground">
                        {formatDistanceToNow(new Date(m.updated_at), { addSuffix: true })}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-sm">
                      <div>
                        <div className="text-muted-foreground text-xs">Followers</div>
                        <div className="font-semibold">{formatMetricValue(m.followers_count)}</div>
                      </div>
                      <div>
                        <div className="text-muted-foreground text-xs">Reach</div>
                        <div className="font-semibold">{formatMetricValue(m.reach_7d)}</div>
                      </div>
                      <div>
                        <div className="text-muted-foreground text-xs">Likes</div>
                        <div className="font-semibold">{formatMetricValue(m.likes_7d)}</div>
                      </div>
                      <div>
                        <div className="text-muted-foreground text-xs">Engagement</div>
                        <div className="font-semibold">{m.engagement_rate.toFixed(1)}%</div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
