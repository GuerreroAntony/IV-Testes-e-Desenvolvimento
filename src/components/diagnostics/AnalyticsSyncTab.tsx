import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import {
  RefreshCw,
  CheckCircle2,
  XCircle,
  Clock,
  BarChart3,
  ChevronDown,
  Play,
  Info,
  Wrench,
  AlertTriangle,
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";
import { toast } from "sonner";

interface SyncResult {
  influencer_id: string;
  account: string;
  success: boolean;
  error?: string;
  metrics?: {
    followers: number;
    impressions: number;
    likes: number;
    comments: number;
    shares: number;
    saves: number;
    reach: number;
    posts: number;
  };
  trace_id?: string;
  raw_payload_preview?: string;
}

interface AccountSyncRow {
  id: string;
  display_name: string;
  platform: string;
  shareboost_profile_id: string | null;
  last_analytics_sync_at: string | null;
  last_analytics_status: string | null;
  last_analytics_error: string | null;
  last_analytics_trace_id: string | null;
  influencer_id?: string;
  influencer_name?: string;
}

export function AnalyticsSyncTab() {
  const [syncing, setSyncing] = useState(false);
  const [reconciling, setReconciling] = useState(false);
  const [lastSyncResults, setLastSyncResults] = useState<SyncResult[] | null>(null);
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set());

  // Load accounts with sync status
  const { data: accounts, refetch: refetchAccounts, isLoading } = useQuery({
    queryKey: ["analytics-sync-status"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("shareboost_accounts")
        .select(`
          id,
          display_name,
          platform,
          shareboost_profile_id,
          last_analytics_sync_at,
          last_analytics_status,
          last_analytics_error,
          last_analytics_trace_id,
          influencer_shareboost_links(influencer_id, influencers(name))
        `)
        .eq("platform", "instagram")
        .order("display_name");
      if (error) throw error;
      return (data || []).map((acc: any) => ({
        ...acc,
        influencer_id: acc.influencer_shareboost_links?.[0]?.influencer_id,
        influencer_name: acc.influencer_shareboost_links?.[0]?.influencers?.name,
      })) as AccountSyncRow[];
    },
    refetchInterval: 15000,
  });

  // Load latest metrics for each influencer
  const { data: metricsMap } = useQuery({
    queryKey: ["analytics-metrics-snapshot"],
    queryFn: async () => {
      const { data } = await supabase
        .from("influencer_metrics_sim")
        .select("influencer_id, followers_count, impressions_7d, likes_7d, comments_7d, engagement_rate, last_synced_at, last_sync_source, tier, raw_followers_value, followers_source");
      const map: Record<string, any> = {};
      for (const row of data || []) {
        map[row.influencer_id] = row;
      }
      return map;
    },
    refetchInterval: 15000,
  });

  // Publish job stats
  const { data: publishStats, refetch: refetchPublishStats } = useQuery({
    queryKey: ["publish-job-stats"],
    queryFn: async () => {
      const { data } = await supabase
        .from("publish_jobs")
        .select("status, confirmation_source")
        .eq("platform", "shareboost");
      const stats = { total: 0, posted: 0, failed: 0, publishing: 0, reconciled: 0 };
      for (const row of data || []) {
        stats.total++;
        if (row.status === "Posted") {
          stats.posted++;
          if (row.confirmation_source?.includes("reconcile") || row.confirmation_source?.includes("promote")) {
            stats.reconciled++;
          }
        }
        else if (row.status === "Failed") stats.failed++;
        else if (row.status === "Publishing") stats.publishing++;
      }
      return stats;
    },
    refetchInterval: 15000,
  });

  const toggleRow = (id: string) => {
    setExpandedRows(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSyncAll = async () => {
    setSyncing(true);
    setLastSyncResults(null);
    toast.info("Iniciando sync de analytics…");

    try {
      const { data, error } = await supabase.functions.invoke("shareboost-sync-analytics", {
        body: {},
      });

      if (error) throw error;

      setLastSyncResults(data?.results || []);
      await refetchAccounts();

      const synced = data?.synced ?? 0;
      const total = data?.total ?? 0;
      if (synced === total && total > 0) {
        toast.success(`✅ ${synced}/${total} influencers sincronizados com sucesso`);
      } else {
        toast.warning(`⚠️ ${synced}/${total} sincronizados — veja detalhes abaixo`);
      }
    } catch (e: any) {
      toast.error(`Erro no sync: ${e.message}`);
    } finally {
      setSyncing(false);
    }
  };

  const handleSyncOne = async (influencerId: string, name: string) => {
    setSyncing(true);
    toast.info(`Sincronizando ${name}…`);

    try {
      const { data, error } = await supabase.functions.invoke("shareboost-sync-analytics", {
        body: { influencer_id: influencerId },
      });

      if (error) throw error;
      await refetchAccounts();

      const result = data?.results?.[0];
      if (result?.success) {
        toast.success(`✅ ${name} sincronizado — followers: ${result.metrics?.followers?.toLocaleString() ?? "?"}`);
      } else {
        toast.error(`❌ ${name}: ${result?.error || "Falha desconhecida"}`);
      }
      setLastSyncResults(data?.results || []);
    } catch (e: any) {
      toast.error(`Erro: ${e.message}`);
    } finally {
      setSyncing(false);
    }
  };

  const handleReconcile = async () => {
    setReconciling(true);
    toast.info("Executando reconciliação de publish jobs…");

    try {
      const { data, error } = await supabase.functions.invoke("shareboost-reconcile-publishes", {
        body: {},
      });

      if (error) throw error;

      const count = data?.reconciled ?? 0;
      if (count > 0) {
        toast.success(`✅ ${count} jobs reconciliados para Posted`);
      } else {
        toast.info("Nenhum job para reconciliar");
      }
      await refetchPublishStats();
    } catch (e: any) {
      toast.error(`Erro: ${e.message}`);
    } finally {
      setReconciling(false);
    }
  };

  const statusBadge = (status: string | null) => {
    if (!status) return <Badge variant="outline" className="text-xs gap-1"><Clock className="h-3 w-3" />Nunca</Badge>;
    if (status === "success") return <Badge variant="default" className="text-xs gap-1"><CheckCircle2 className="h-3 w-3" />OK</Badge>;
    return <Badge variant="destructive" className="text-xs gap-1"><XCircle className="h-3 w-3" />Erro</Badge>;
  };

  const formatNum = (n?: number) => {
    if (!n || n === 0) return "—";
    if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
    if (n >= 1_000) return `${(n / 1_000).toFixed(1)}k`;
    return n.toString();
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <BarChart3 className="h-5 w-5 text-primary" />
            Analytics Sync — LeadConnector /statistics
          </h2>
          <p className="text-sm text-muted-foreground">
            Ingestão de dados reais via POST /social-media-posting/statistics (profileIds + platforms)
          </p>
        </div>
        <Button onClick={handleSyncAll} disabled={syncing} className="gap-2">
          <RefreshCw className={`h-4 w-4 ${syncing ? "animate-spin" : ""}`} />
          {syncing ? "Sincronizando…" : "Sync All"}
        </Button>
      </div>

      {/* Publish Job Stats */}
      {publishStats && (
        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-sm flex items-center gap-2">
                  <Wrench className="h-4 w-4" />
                  Publish Jobs — Shareboost
                </CardTitle>
                <CardDescription>
                  {publishStats.total} total | {publishStats.posted} Posted | {publishStats.failed} Failed | {publishStats.publishing} Publishing | {publishStats.reconciled} reconciliados
                </CardDescription>
              </div>
              <Button
                size="sm"
                variant="outline"
                className="gap-1"
                disabled={reconciling}
                onClick={handleReconcile}
              >
                <Wrench className={`h-3 w-3 ${reconciling ? "animate-spin" : ""}`} />
                {reconciling ? "Reconciliando…" : "Reconciliar"}
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-5 gap-2">
              {[
                { label: "Total", value: publishStats.total, color: "" },
                { label: "Posted", value: publishStats.posted, color: "text-primary" },
                { label: "Failed", value: publishStats.failed, color: publishStats.failed > 0 ? "text-destructive" : "" },
                { label: "Publishing", value: publishStats.publishing, color: publishStats.publishing > 0 ? "text-orange-500" : "" },
                { label: "Reconciliados", value: publishStats.reconciled, color: "text-blue-500" },
              ].map(({ label, value, color }) => (
                <div key={label} className="p-2 bg-muted/40 rounded text-center">
                  <div className="text-xs text-muted-foreground">{label}</div>
                  <div className={`text-lg font-bold ${color}`}>{value}</div>
                </div>
              ))}
            </div>
            {publishStats.publishing > 0 && (
              <div className="mt-2 flex items-center gap-2 text-xs text-orange-600 bg-orange-50 dark:bg-orange-950/30 p-2 rounded">
                <AlertTriangle className="h-3 w-3" />
                {publishStats.publishing} job(s) ainda em Publishing — serão auto-promovidos na próxima execução do poll-status
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Info box */}
      <div className="flex gap-2 p-3 rounded-lg bg-muted/40 text-sm text-muted-foreground border">
        <Info className="h-4 w-4 mt-0.5 shrink-0 text-primary" />
        <div>
          Endpoint: <code className="font-mono text-xs bg-muted px-1 rounded">POST /social-media-posting/{"{locationId}"}/statistics</code>
          {" "} — usa <strong>profileId</strong> (campo <code className="font-mono text-xs bg-muted px-1 rounded">meta.profileId</code> da conta Shareboost).
          Cron: <strong>1x/dia às 06:00 BRT</strong>.
        </div>
      </div>

      {/* Account list */}
      <div className="space-y-2">
        {isLoading && (
          <div className="text-center text-sm text-muted-foreground py-8">Carregando contas…</div>
        )}

        {accounts?.map((acc) => {
          const metrics = metricsMap?.[acc.influencer_id || ""];
          const isExpanded = expandedRows.has(acc.id);
          const result = lastSyncResults?.find(r => r.account === acc.display_name);

          return (
            <Card key={acc.id} className="overflow-hidden">
              <Collapsible open={isExpanded} onOpenChange={() => toggleRow(acc.id)}>
                <CollapsibleTrigger asChild>
                  <CardHeader className="pb-3 cursor-pointer hover:bg-muted/30 transition-colors">
                    <div className="flex items-center justify-between gap-4">
                      <div className="flex items-center gap-3 min-w-0">
                        <ChevronDown
                          className={`h-4 w-4 text-muted-foreground transition-transform ${isExpanded ? "rotate-180" : ""}`}
                        />
                        <div className="min-w-0">
                          <div className="font-medium text-sm truncate">
                            {acc.influencer_name || acc.display_name}
                          </div>
                          <div className="text-xs text-muted-foreground font-mono truncate">
                            @{acc.display_name}
                            {acc.shareboost_profile_id && (
                              <span className="ml-2 opacity-60">profileId: {acc.shareboost_profile_id.slice(0, 12)}…</span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        {/* Metrics preview */}
                        {metrics && (
                          <div className="hidden sm:flex gap-3 text-xs text-muted-foreground">
                            <span>{formatNum(metrics.followers_count)} seg.</span>
                            <span>{formatNum(metrics.impressions_7d)} imp.</span>
                            <span>{metrics.engagement_rate?.toFixed(1)}% eng.</span>
                          </div>
                        )}

                        {/* Sync status */}
                        <div className="flex flex-col items-end gap-1">
                          {statusBadge(result ? (result.success ? "success" : "error") : acc.last_analytics_status)}
                          {acc.last_analytics_sync_at && (
                            <span className="text-xs text-muted-foreground">
                              {formatDistanceToNow(new Date(acc.last_analytics_sync_at), { addSuffix: true, locale: ptBR })}
                            </span>
                          )}
                        </div>

                        {/* Sync button */}
                        {acc.influencer_id && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="gap-1 h-7 text-xs"
                            disabled={syncing}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleSyncOne(acc.influencer_id!, acc.influencer_name || acc.display_name);
                            }}
                          >
                            <Play className="h-3 w-3" />
                            Sync
                          </Button>
                        )}
                      </div>
                    </div>
                  </CardHeader>
                </CollapsibleTrigger>

                <CollapsibleContent>
                  <CardContent className="pt-0 pb-4 border-t">
                    <div className="grid sm:grid-cols-2 gap-4 mt-3">
                      {/* Metrics detail */}
                      <div>
                        <div className="text-xs font-medium text-muted-foreground mb-2 uppercase tracking-wide">
                          Métricas Atuais
                        </div>
                        {metrics ? (
                          <div className="grid grid-cols-3 gap-2">
                            {[
                              { label: "Seguidores", value: formatNum(metrics.followers_count) },
                              { label: "Impressões", value: formatNum(metrics.impressions_7d) },
                              { label: "Likes 7d", value: formatNum(metrics.likes_7d) },
                              { label: "Comments 7d", value: formatNum(metrics.comments_7d) },
                              { label: "Engajamento", value: `${metrics.engagement_rate?.toFixed(2)}%` },
                              { label: "Tier", value: metrics.tier || "—" },
                            ].map(({ label, value }) => (
                              <div key={label} className="p-2 bg-muted/40 rounded text-center">
                                <div className="text-xs text-muted-foreground">{label}</div>
                                <div className="text-sm font-semibold">{value}</div>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div className="text-sm text-muted-foreground">Sem métricas registradas</div>
                        )}
                        {metrics?.last_sync_source && (
                          <div className="mt-2 text-xs text-muted-foreground">
                            Fonte: <code className="font-mono bg-muted px-1 rounded">{metrics.last_sync_source}</code>
                            {metrics.last_synced_at && ` — ${formatDistanceToNow(new Date(metrics.last_synced_at), { addSuffix: true, locale: ptBR })}`}
                          </div>
                        )}
                      </div>

                      {/* Sync detail */}
                      <div>
                        <div className="text-xs font-medium text-muted-foreground mb-2 uppercase tracking-wide">
                          Último Sync
                        </div>
                        <div className="space-y-1 text-xs font-mono">
                          {acc.last_analytics_trace_id && (
                            <div className="flex gap-2">
                              <span className="text-muted-foreground w-16">traceId:</span>
                              <span className="truncate">{acc.last_analytics_trace_id}</span>
                            </div>
                          )}
                          {acc.shareboost_profile_id && (
                            <div className="flex gap-2">
                              <span className="text-muted-foreground w-16">profileId:</span>
                              <span className="truncate">{acc.shareboost_profile_id}</span>
                            </div>
                          )}
                          {acc.last_analytics_error && (
                            <div className="mt-2 p-2 bg-destructive/10 rounded text-destructive text-xs break-all">
                              {acc.last_analytics_error}
                            </div>
                          )}
                          {result?.raw_payload_preview && (
                            <div className="mt-2">
                              <div className="text-muted-foreground mb-1">Raw response preview:</div>
                              <pre className="p-2 bg-muted rounded text-xs overflow-x-auto max-h-32 whitespace-pre-wrap break-all">
                                {result.raw_payload_preview}
                              </pre>
                            </div>
                          )}
                          {!acc.last_analytics_sync_at && !result && (
                            <div className="text-muted-foreground">Nenhum sync executado ainda</div>
                          )}
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </CollapsibleContent>
              </Collapsible>
            </Card>
          );
        })}
      </div>

      {/* Last sync summary */}
      {lastSyncResults && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Resultado do último sync manual</CardTitle>
            <CardDescription>
              {lastSyncResults.filter(r => r.success).length}/{lastSyncResults.length} com sucesso
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {lastSyncResults.map((r, i) => (
                <div key={i} className="flex items-start gap-2 text-xs p-2 rounded bg-muted/40">
                  {r.success
                    ? <CheckCircle2 className="h-3.5 w-3.5 text-primary mt-0.5 shrink-0" />
                    : <XCircle className="h-3.5 w-3.5 text-destructive mt-0.5 shrink-0" />}
                  <div className="min-w-0">
                    <span className="font-medium">{r.account}</span>
                    {r.success && r.metrics && (
                      <span className="text-muted-foreground ml-2">
                        followers: {r.metrics.followers.toLocaleString()} | 
                        likes: {r.metrics.likes.toLocaleString()} | 
                        impressions: {r.metrics.impressions.toLocaleString()}
                      </span>
                    )}
                    {!r.success && (
                      <span className="text-destructive ml-2 break-all">{r.error}</span>
                    )}
                    {r.trace_id && (
                      <div className="text-muted-foreground font-mono mt-0.5">trace: {r.trace_id}</div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
