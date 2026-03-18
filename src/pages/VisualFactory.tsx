import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Image, Loader2, RefreshCw, Calendar, Clock, AlertCircle, CheckCircle2, ExternalLink, Sparkles, Server, ArchiveRestore, User, Zap, Shield, Pause, Play, Trash2 } from "lucide-react";
import { useVisualJobs, useQueueVisualsForToday, useQueueVisualsForWeek, useProcessQueueNow, useRetryFailed, useForceProcessQueue, useRunWatchdog, usePauseVisualFactory, useResumeVisualFactory, useClearVisualQueue } from "@/hooks/useVisualFactory";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { useVisualBackfill, useBuildIdentityPack, useQueueMissingVisuals } from "@/hooks/useVisualBackfill";
import { useSettings } from "@/hooks/useSettings";
import { useLanguage } from "@/contexts/LanguageContext";
import { useNavigate } from "react-router-dom";
import { displayHandle } from "@/lib/handleUtils";

const VisualFactory = () => {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const { data: jobs, isLoading } = useVisualJobs();
  const { data: settings } = useSettings();
  const queueToday = useQueueVisualsForToday();
  const queueWeek = useQueueVisualsForWeek();
  const processNow = useProcessQueueNow();
  const retryFailed = useRetryFailed();
  const visualBackfill = useVisualBackfill();
  const buildIdentityPack = useBuildIdentityPack();
  const queueMissing = useQueueMissingVisuals();
  const forceProcess = useForceProcessQueue();
  const runWatchdog = useRunWatchdog();
  const pauseFactory = usePauseVisualFactory();
  const resumeFactory = useResumeVisualFactory();
  const clearQueue = useClearVisualQueue();

  // Check if visual factory is paused
  const isVisualFactoryPaused = settings && (!settings.automation_enabled || !settings.visual_factory_enabled);

  const maxVisualJobsPerRun = settings?.max_visual_jobs_per_run || 10;
  const todayJobs = jobs?.filter(j => {
    const today = new Date().toISOString().split('T')[0];
    return j.created_at?.startsWith(today);
  }) || [];
  const todayProcessedCount = todayJobs.filter(j => j.status === 'Done').length;

  const queuedJobs = jobs?.filter(j => j.status === 'Queued' || j.status === 'Processing') || [];
  const completedJobs = jobs?.filter(j => j.status === 'Done') || [];
  const failedJobs = jobs?.filter(j => j.status === 'Failed') || [];

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'Queued':
        return <Badge variant="outline" className="bg-yellow-500/10 text-yellow-500 border-yellow-500/20"><Clock className="w-3 h-3 mr-1" />{t("status.queued")}</Badge>;
      case 'Processing':
        return <Badge variant="outline" className="bg-blue-500/10 text-blue-500 border-blue-500/20"><Loader2 className="w-3 h-3 mr-1 animate-spin" />{t("status.generating")}</Badge>;
      case 'Done':
        return <Badge variant="outline" className="bg-green-500/10 text-green-500 border-green-500/20"><CheckCircle2 className="w-3 h-3 mr-1" />{t("label.completed")}</Badge>;
      case 'Failed':
        return <Badge variant="outline" className="bg-red-500/10 text-red-500 border-red-500/20"><AlertCircle className="w-3 h-3 mr-1" />{t("status.failed")}</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  const getProviderBadge = (_provider: string | null) => {
    return null;
  };

  const JobCard = ({ job }: { job: any }) => (
    <Card className="bg-card/50 border-border/50">
      <CardContent className="p-4">
        <div className="flex items-start justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="font-medium text-foreground">{displayHandle(job.influencer?.handle)}</span>
              <Badge variant="secondary" className="text-xs">{job.content_item?.type}</Badge>
              {getProviderBadge(job.provider)}
            </div>
            <p className="text-sm text-muted-foreground line-clamp-1">
              {job.content_item?.topic || t("label.no_topic")}
            </p>
            <p className="text-xs text-muted-foreground">
              {t("label.day")}: {job.content_item?.day_key}
            </p>
            {job.last_error && (
              <p className="text-xs text-destructive line-clamp-2 mt-2">
                {t("label.error")}: {job.last_error}
              </p>
            )}
          </div>
          <div className="flex flex-col items-end gap-2">
            {getStatusBadge(job.status)}
            <span className="text-xs text-muted-foreground">
              {t("label.attempts")}: {job.attempts}
            </span>
            <Button 
              variant="ghost" 
              size="sm"
              onClick={() => navigate(`/influencer/${job.influencer_id}`)}
            >
              <ExternalLink className="w-3 h-3 mr-1" />
              {t("action.view")}
            </Button>
          </div>
        </div>
        {job.content_item?.visual_asset_url && (
          <div className="mt-3">
            <img 
              src={job.content_item.visual_asset_url} 
              alt="Generated visual" 
              className="w-full h-32 object-cover rounded-md"
            />
          </div>
        )}
      </CardContent>
    </Card>
  );

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-foreground flex items-center gap-2">
              {t("visual.title")}
              {isVisualFactoryPaused && (
                <Badge variant="destructive" className="animate-pulse">
                  <Pause className="w-3 h-3 mr-1" />
                  {t("status.paused").toUpperCase()}
                </Badge>
              )}
            </h1>
            <p className="text-muted-foreground">
              {t("visual.generate_from_prompts")}
              {isVisualFactoryPaused && ` - ${t("visual.paused_enable")}`}
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <Card className="bg-card/50 border-border/50">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Image className="w-5 h-5 text-primary" />
                  {t("visual.queue_management")}
                </CardTitle>
                <CardDescription>
                  {t("visual.queue_for_generation")}
                </CardDescription>
              </div>
              <div className="text-right">
                <p className="text-2xl font-bold text-foreground">{todayProcessedCount} / {maxVisualJobsPerRun}</p>
                <p className="text-xs text-muted-foreground">{t("visual.jobs_today")}</p>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-3">
              <Button 
                onClick={() => queueToday.mutate()}
                disabled={queueToday.isPending}
              >
                {queueToday.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                <Calendar className="w-4 h-4 mr-2" />
                {t("visual.queue_today")}
              </Button>
              <Button 
                variant="outline"
                onClick={() => queueWeek.mutate()}
                disabled={queueWeek.isPending}
              >
                {queueWeek.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                <Calendar className="w-4 h-4 mr-2" />
                {t("visual.queue_week")}
              </Button>
              <Button 
                variant="secondary"
                onClick={() => processNow.mutate()}
                disabled={processNow.isPending || isVisualFactoryPaused}
                title={isVisualFactoryPaused ? t("visual.paused_enable") : undefined}
              >
                {processNow.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                <RefreshCw className="w-4 h-4 mr-2" />
                {t("visual.process_now")}
              </Button>
              <Button 
                variant="destructive"
                onClick={() => retryFailed.mutate()}
                disabled={retryFailed.isPending || failedJobs.length === 0}
              >
                {retryFailed.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                <AlertCircle className="w-4 h-4 mr-2" />
                {t("visual.retry_failed")} ({failedJobs.length})
              </Button>
              <Button 
                variant="outline"
                onClick={() => visualBackfill.mutate(5)}
                disabled={visualBackfill.isPending || isVisualFactoryPaused}
                className="border-primary/50 text-primary hover:bg-primary/10"
                title={isVisualFactoryPaused ? t("visual.paused_enable") : undefined}
              >
                {visualBackfill.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                <ArchiveRestore className="w-4 h-4 mr-2" />
                {t("visual.run_backfill")}
              </Button>
              <Button 
                variant="outline"
                onClick={() => queueMissing.mutate()}
                disabled={queueMissing.isPending}
                className="border-orange-500/50 text-orange-400 hover:bg-orange-500/10"
              >
                {queueMissing.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                <Clock className="w-4 h-4 mr-2" />
                {t("visual.queue_missing")}
              </Button>
              <Button 
                variant="outline"
                onClick={() => buildIdentityPack.mutate(undefined)}
                disabled={buildIdentityPack.isPending || isVisualFactoryPaused}
                className="border-purple-500/50 text-purple-400 hover:bg-purple-500/10"
                title={isVisualFactoryPaused ? t("visual.paused_enable") : undefined}
              >
                {buildIdentityPack.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                <User className="w-4 h-4 mr-2" />
                {t("visual.build_identity")}
              </Button>
              <Button 
                onClick={() => forceProcess.mutate()}
                disabled={forceProcess.isPending || queuedJobs.length === 0 || isVisualFactoryPaused}
                className="bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700 text-white"
                title={isVisualFactoryPaused ? t("visual.paused_enable") : undefined}
              >
                {forceProcess.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                <Zap className="w-4 h-4 mr-2" />
                {t("visual.force_process")}
              </Button>
              <Button 
                variant="outline"
                onClick={() => runWatchdog.mutate()}
                disabled={runWatchdog.isPending}
                className="border-amber-500/50 text-amber-400 hover:bg-amber-500/10"
              >
                {runWatchdog.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                <Shield className="w-4 h-4 mr-2" />
                {t("visual.run_watchdog")}
              </Button>

              {/* Pause/Resume Factory */}
              {isVisualFactoryPaused ? (
                <Button 
                  variant="outline"
                  onClick={() => resumeFactory.mutate()}
                  disabled={resumeFactory.isPending}
                  className="border-green-500/50 text-green-400 hover:bg-green-500/10"
                >
                  {resumeFactory.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                  <Play className="w-4 h-4 mr-2" />
                  Reativar Fábrica
                </Button>
              ) : (
                <Button 
                  variant="outline"
                  onClick={() => pauseFactory.mutate()}
                  disabled={pauseFactory.isPending}
                  className="border-yellow-500/50 text-yellow-400 hover:bg-yellow-500/10"
                >
                  {pauseFactory.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                  <Pause className="w-4 h-4 mr-2" />
                  Pausar Fábrica
                </Button>
              )}

              {/* Clear Queue */}
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button 
                    variant="destructive"
                    disabled={clearQueue.isPending || queuedJobs.length === 0}
                  >
                    {clearQueue.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                    <Trash2 className="w-4 h-4 mr-2" />
                    Limpar Fila ({queuedJobs.length})
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Limpar toda a fila?</AlertDialogTitle>
                    <AlertDialogDescription>
                      Isso irá remover {queuedJobs.length} jobs da fila de geração visual. 
                      Os conteúdos associados terão seu status visual resetado para "None".
                      Esta ação não pode ser desfeita.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancelar</AlertDialogCancel>
                    <AlertDialogAction 
                      onClick={() => clearQueue.mutate()}
                      className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                    >
                      Sim, limpar fila
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          </CardContent>
        </Card>

        {/* Stats */}
        <div className="grid gap-4 md:grid-cols-3">
          <Card className="bg-yellow-500/5 border-yellow-500/20">
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <Clock className="w-8 h-8 text-yellow-500" />
                <div>
                  <p className="text-2xl font-bold text-foreground">{queuedJobs.length}</p>
                  <p className="text-sm text-muted-foreground">{t("label.in_queue")}</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card className="bg-green-500/5 border-green-500/20">
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <CheckCircle2 className="w-8 h-8 text-green-500" />
                <div>
                  <p className="text-2xl font-bold text-foreground">{completedJobs.length}</p>
                  <p className="text-sm text-muted-foreground">{t("label.completed")}</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card className="bg-red-500/5 border-red-500/20">
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <AlertCircle className="w-8 h-8 text-red-500" />
                <div>
                  <p className="text-2xl font-bold text-foreground">{failedJobs.length}</p>
                  <p className="text-sm text-muted-foreground">{t("status.failed")}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Job Lists */}
        <Tabs defaultValue="queue" className="space-y-4">
          <TabsList>
            <TabsTrigger value="queue">{t("scheduler.queue")} ({queuedJobs.length})</TabsTrigger>
            <TabsTrigger value="completed">{t("label.completed")} ({completedJobs.length})</TabsTrigger>
            <TabsTrigger value="failed">{t("status.failed")} ({failedJobs.length})</TabsTrigger>
          </TabsList>

          <TabsContent value="queue" className="space-y-4">
            {isLoading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
              </div>
            ) : queuedJobs.length === 0 ? (
              <Card className="bg-card/50 border-border/50">
                <CardContent className="flex flex-col items-center justify-center py-8">
                  <Clock className="w-12 h-12 text-muted-foreground mb-4" />
                  <p className="text-muted-foreground">{t("label.no_items_queue")}</p>
                  <p className="text-sm text-muted-foreground">{t("label.click_to_queue")}</p>
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {queuedJobs.map(job => (
                  <JobCard key={job.id} job={job} />
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="completed" className="space-y-4">
            {completedJobs.length === 0 ? (
              <Card className="bg-card/50 border-border/50">
                <CardContent className="flex flex-col items-center justify-center py-8">
                  <CheckCircle2 className="w-12 h-12 text-muted-foreground mb-4" />
                  <p className="text-muted-foreground">{t("label.no_completed_jobs")}</p>
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {completedJobs.map(job => (
                  <JobCard key={job.id} job={job} />
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="failed" className="space-y-4">
            {failedJobs.length === 0 ? (
              <Card className="bg-card/50 border-border/50">
                <CardContent className="flex flex-col items-center justify-center py-8">
                  <AlertCircle className="w-12 h-12 text-muted-foreground mb-4" />
                  <p className="text-muted-foreground">{t("label.no_failed_jobs")}</p>
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {failedJobs.map(job => (
                  <JobCard key={job.id} job={job} />
                ))}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
};

export default VisualFactory;