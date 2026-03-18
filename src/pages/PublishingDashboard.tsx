import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { getAdminSessionToken } from "@/lib/adminSession";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import {
  Send, RefreshCw, Pause, Play, AlertCircle, CheckCircle, Clock, Loader2, ExternalLink,
  BarChart3, Calendar, Eye,
} from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

interface PublishJob {
  id: string;
  content_item_id: string;
  influencer_id: string;
  platform: string;
  status: string;
  platform_post_id: string | null;
  platform_permalink: string | null;
  last_error: string | null;
  error_code: string | null;
  error_response_summary: string | null;
  attempts: number;
  created_at: string;
  updated_at: string;
  content_items: {
    topic: string | null;
    format_type: string | null;
    type: string;
    visual_asset_url: string | null;
  } | null;
  influencers: { name: string; handle: string } | null;
}

interface QueueItem {
  id: string;
  content_item_id: string;
  influencer_id: string;
  platform: string;
  status: string;
  client_id: string | null;
  error_message: string | null;
  created_at: string;
  content_items: {
    topic: string | null;
    format_type: string | null;
    type: string;
  } | null;
  influencers: { name: string } | null;
}

const JOB_STATUS_COLORS: Record<string, string> = {
  Queued: "bg-indigo-500/10 text-indigo-500 border-indigo-500/30",
  Publishing: "bg-cyan-500/10 text-cyan-500 border-cyan-500/30",
  Posted: "bg-green-500/10 text-green-600 border-green-500/30",
  Failed: "bg-red-500/10 text-red-500 border-red-500/30",
};

const JOB_STATUS_LABELS: Record<string, string> = {
  Queued: "Na Fila",
  Publishing: "Publicando",
  Posted: "Publicado",
  Failed: "Falhou",
};

export default function PublishingDashboard() {
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState("all");
  const [influencerFilter, setInfluencerFilter] = useState("all");

  // Primary data: publish_jobs directly
  const { data: publishJobs, isLoading } = useQuery({
    queryKey: ["publish-jobs-dashboard"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("publish_jobs")
        .select("*, content_items(topic, format_type, type, visual_asset_url), influencers(name, handle)")
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) throw error;
      return data as unknown as PublishJob[];
    },
    refetchInterval: 15000,
  });

  const { data: recentQueue } = useQuery({
    queryKey: ["content-queue-recent"],
    queryFn: async () => {
      const tenMinAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString();
      const { data, error } = await supabase
        .from("content_queue")
        .select("*, content_items(topic, format_type, type), influencers(name)")
        .gte("created_at", tenMinAgo)
        .order("created_at", { ascending: false })
        .limit(20);
      if (error) throw error;
      return data as unknown as QueueItem[];
    },
    refetchInterval: 10000,
  });

  const { data: postingRules } = useQuery({
    queryKey: ["posting-rules"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("posting_rules")
        .select("*, influencers(name, handle)");
      if (error) throw error;
      return data;
    },
  });

  const influencers = useMemo(() => {
    if (!publishJobs) return [];
    const map = new Map<string, string>();
    publishJobs.forEach(j => {
      if (j.influencers?.name) map.set(j.influencer_id, j.influencers.name);
    });
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [publishJobs]);

  const filteredJobs = useMemo(() => {
    if (!publishJobs) return [];
    return publishJobs.filter(j => {
      if (statusFilter !== "all" && j.status !== statusFilter) return false;
      if (influencerFilter !== "all" && j.influencer_id !== influencerFilter) return false;
      return true;
    });
  }, [publishJobs, statusFilter, influencerFilter]);

  const stats = useMemo(() => {
    if (!publishJobs) return { total: 0, queued: 0, publishing: 0, posted: 0, failed: 0 };
    return {
      total: publishJobs.length,
      queued: publishJobs.filter(j => j.status === "Queued").length,
      publishing: publishJobs.filter(j => j.status === "Publishing").length,
      posted: publishJobs.filter(j => j.status === "Posted").length,
      failed: publishJobs.filter(j => j.status === "Failed").length,
    };
  }, [publishJobs]);

  const retryMutation = useMutation({
    mutationFn: async (job: PublishJob) => {
      const sessionToken = getAdminSessionToken();
      // Reset the job to allow re-send
      await supabase
        .from("publish_jobs")
        .update({ status: "Queued", last_error: null, error_code: null, error_response_summary: null })
        .eq("id", job.id);

      const { data, error } = await supabase.functions.invoke("shareboost-publish", {
        body: { contentItemId: job.content_item_id },
        headers: { "x-session-token": sessionToken || "" },
      });
      if (error) throw error;
      if (data?.error && !data?.idempotent) throw new Error(data.error);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["publish-jobs-dashboard"] });
      toast.success("Reenviado com sucesso!");
    },
    onError: (err: any) => toast.error(err.message),
  });

  const togglePauseMutation = useMutation({
    mutationFn: async ({ influencerId, paused }: { influencerId: string; paused: boolean }) => {
      const { error } = await supabase
        .from("posting_rules")
        .update({ paused, updated_at: new Date().toISOString() })
        .eq("influencer_id", influencerId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["posting-rules"] });
      toast.success("Regra atualizada!");
    },
  });

  const handleRefresh = () => {
    queryClient.invalidateQueries({ queryKey: ["publish-jobs-dashboard"] });
    queryClient.invalidateQueries({ queryKey: ["posting-rules"] });
    queryClient.invalidateQueries({ queryKey: ["content-queue-recent"] });
    toast.info("Atualizando...");
  };

  return (
    <DashboardLayout>
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Send className="h-6 w-6 text-primary" />
            Publishing Dashboard
          </h1>
          <p className="text-sm text-muted-foreground mt-1">Jobs de publicação Shareboost e monitoramento</p>
        </div>
        <Button variant="outline" size="sm" onClick={handleRefresh}>
          <RefreshCw className="h-4 w-4 mr-1" />
          Atualizar
        </Button>
      </div>

      {/* Stats */}
      <div className="grid gap-3 grid-cols-2 md:grid-cols-5">
        {[
          { label: "Total", value: stats.total, color: "", filter: "all" },
          { label: "Na Fila", value: stats.queued, color: "text-indigo-500", filter: "Queued" },
          { label: "Publicando", value: stats.publishing, color: "text-cyan-500", filter: "Publishing" },
          { label: "Publicados", value: stats.posted, color: "text-green-500", filter: "Posted" },
          { label: "Falharam", value: stats.failed, color: "text-red-500", filter: "Failed" },
        ].map(s => (
          <Card key={s.label} className="cursor-pointer hover:bg-muted/50 transition-colors"
            onClick={() => setStatusFilter(s.filter)}>
            <CardContent className="pt-3 pb-3">
              <div className={`text-xl font-bold ${s.color}`}>{s.value}</div>
              <p className="text-xs text-muted-foreground">{s.label}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Posting Rules */}
      {postingRules && postingRules.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <BarChart3 className="h-4 w-4" />
              Regras de Publicação
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-2 md:grid-cols-2 lg:grid-cols-3">
              {postingRules.map((rule: any) => (
                <div key={rule.id} className="flex items-center justify-between p-3 rounded-lg bg-muted/30 border">
                  <div>
                    <p className="text-sm font-medium">{rule.influencers?.name || "—"}</p>
                    <p className="text-xs text-muted-foreground">
                      {rule.posts_per_day}p/dia · {rule.stories_per_day}s/dia · {rule.reels_per_week}r/sem
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {rule.auto_publish_enabled ? (
                      <Badge variant="outline" className="text-xs bg-green-500/10 text-green-600">Auto</Badge>
                    ) : (
                      <Badge variant="outline" className="text-xs">Manual</Badge>
                    )}
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7"
                      onClick={() => togglePauseMutation.mutate({ influencerId: rule.influencer_id, paused: !rule.paused })}
                    >
                      {rule.paused ? <Play className="h-3.5 w-3.5 text-green-500" /> : <Pause className="h-3.5 w-3.5 text-yellow-500" />}
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Recent Content Queue */}
      {recentQueue && recentQueue.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Clock className="h-4 w-4" />
              Últimos Enqueues (1h)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-1.5">
              {recentQueue.map((q) => (
                <div key={q.id} className="flex items-center gap-3 p-2 rounded-lg bg-muted/20 text-xs">
                  <div className="flex-1 min-w-0">
                    <span className="font-medium">{q.content_items?.topic || "Sem título"}</span>
                    <span className="text-muted-foreground ml-2">
                      {q.influencers?.name || "—"} · {q.content_items?.format_type || q.content_items?.type || "—"}
                    </span>
                  </div>
                  <Badge variant="outline" className={
                    q.status === "ready" ? "bg-indigo-500/10 text-indigo-500 border-indigo-500/30" :
                    q.status === "published" ? "bg-green-500/10 text-green-600 border-green-500/30" :
                    q.status === "failed" ? "bg-red-500/10 text-red-500 border-red-500/30" : ""
                  }>
                    {q.status}
                  </Badge>
                  {q.error_message && (
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger><AlertCircle className="h-3.5 w-3.5 text-red-500" /></TooltipTrigger>
                        <TooltipContent className="max-w-[250px]"><p className="text-xs">{q.error_message}</p></TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                  )}
                  <span className="text-muted-foreground">{format(new Date(q.created_at), "HH:mm:ss")}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <Tabs value={statusFilter} onValueChange={setStatusFilter}>
          <TabsList>
            <TabsTrigger value="all">Todos</TabsTrigger>
            <TabsTrigger value="Queued">Na Fila</TabsTrigger>
            <TabsTrigger value="Publishing">Publicando</TabsTrigger>
            <TabsTrigger value="Posted">Publicados</TabsTrigger>
            <TabsTrigger value="Failed">Falharam</TabsTrigger>
          </TabsList>
        </Tabs>
        <Select value={influencerFilter} onValueChange={setInfluencerFilter}>
          <SelectTrigger className="w-[200px]">
            <SelectValue placeholder="Influencer" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos influencers</SelectItem>
            {influencers.map(i => (
              <SelectItem key={i.id} value={i.id}>{i.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Publish Jobs List */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Jobs Shareboost ({filteredJobs.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : filteredJobs.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <Calendar className="h-10 w-10 mx-auto mb-3 opacity-50" />
              <p>Nenhum job encontrado</p>
            </div>
          ) : (
            <div className="space-y-2">
              {filteredJobs.map((job) => (
                <div key={job.id} className="flex items-center gap-3 p-3 rounded-lg bg-muted/20 hover:bg-muted/40 transition-colors">
                  {/* Thumbnail */}
                  <div className="w-10 h-10 rounded bg-muted flex-shrink-0 overflow-hidden">
                    {job.content_items?.visual_asset_url ? (
                      <img src={job.content_items.visual_asset_url} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-muted-foreground">
                        <Send className="h-4 w-4" />
                      </div>
                    )}
                  </div>

                  {/* Info */}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{job.content_items?.topic || "Sem título"}</p>
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <span>{job.influencers?.name || "—"}</span>
                      <span>·</span>
                      <span>{job.content_items?.format_type || job.content_items?.type || "—"}</span>
                      <span>·</span>
                      <span>{format(new Date(job.created_at), "dd/MM HH:mm", { locale: ptBR })}</span>
                    </div>
                  </div>

                  {/* Status */}
                  <Badge variant="outline" className={JOB_STATUS_COLORS[job.status] || ""}>
                    {job.status === "Publishing" && <Loader2 className="h-3 w-3 mr-1 animate-spin" />}
                    {job.status === "Posted" && <CheckCircle className="h-3 w-3 mr-1" />}
                    {job.status === "Failed" && <AlertCircle className="h-3 w-3 mr-1" />}
                    {JOB_STATUS_LABELS[job.status] || job.status}
                  </Badge>

                  {/* Error tooltip */}
                  {job.status === "Failed" && job.last_error && (
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger>
                          <AlertCircle className="h-4 w-4 text-red-500" />
                        </TooltipTrigger>
                        <TooltipContent className="max-w-[300px]">
                          <p className="text-xs">{job.last_error}</p>
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                  )}

                  {/* Detail dialog */}
                  <Dialog>
                    <DialogTrigger asChild>
                      <Button variant="ghost" size="icon" className="h-7 w-7">
                        <Eye className="h-3.5 w-3.5" />
                      </Button>
                    </DialogTrigger>
                    <DialogContent className="max-w-lg">
                      <DialogHeader>
                        <DialogTitle className="text-sm">Detalhes do Job</DialogTitle>
                      </DialogHeader>
                      <div className="space-y-3 text-xs">
                        <div className="grid grid-cols-2 gap-2">
                          <div><span className="text-muted-foreground">Job ID:</span><br/>{job.id}</div>
                          <div><span className="text-muted-foreground">Content ID:</span><br/>{job.content_item_id}</div>
                          <div><span className="text-muted-foreground">Influencer:</span><br/>{job.influencers?.name} ({job.influencers?.handle})</div>
                          <div><span className="text-muted-foreground">Platform:</span><br/>{job.platform}</div>
                          <div><span className="text-muted-foreground">Status:</span><br/>{job.status}</div>
                          <div><span className="text-muted-foreground">Tentativas:</span><br/>{job.attempts}</div>
                          <div><span className="text-muted-foreground">Criado em:</span><br/>{format(new Date(job.created_at), "dd/MM/yyyy HH:mm:ss", { locale: ptBR })}</div>
                          <div><span className="text-muted-foreground">Atualizado em:</span><br/>{format(new Date(job.updated_at), "dd/MM/yyyy HH:mm:ss", { locale: ptBR })}</div>
                        </div>
                        {job.platform_post_id && (
                          <div><span className="text-muted-foreground">External Post/Trace ID:</span><br/><code className="bg-muted px-1 rounded">{job.platform_post_id}</code></div>
                        )}
                        {job.platform_permalink && (
                          <div><span className="text-muted-foreground">Link:</span><br/><a href={job.platform_permalink} target="_blank" rel="noopener noreferrer" className="text-primary underline">{job.platform_permalink}</a></div>
                        )}
                        {job.last_error && (
                          <div className="p-2 rounded bg-red-500/10 border border-red-500/20">
                            <span className="text-muted-foreground">Erro:</span>
                            <p className="mt-1 text-red-500">{job.last_error}</p>
                            {job.error_code && <p className="mt-1">Code: {job.error_code}</p>}
                          </div>
                        )}
                        {job.error_response_summary && (
                          <div className="p-2 rounded bg-muted border">
                            <span className="text-muted-foreground">API Response:</span>
                            <pre className="mt-1 whitespace-pre-wrap text-[10px] max-h-40 overflow-auto">{job.error_response_summary}</pre>
                          </div>
                        )}
                      </div>
                    </DialogContent>
                  </Dialog>

                  {/* Retry */}
                  {job.status === "Failed" && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => retryMutation.mutate(job)}
                      disabled={retryMutation.isPending}
                      className="gap-1 text-xs h-7"
                    >
                      <RefreshCw className="h-3 w-3" />
                      Retry
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
    </DashboardLayout>
  );
}
