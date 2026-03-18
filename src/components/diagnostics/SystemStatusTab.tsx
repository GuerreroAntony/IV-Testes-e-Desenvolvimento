import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { RefreshCw, ExternalLink, CheckCircle, AlertTriangle, XCircle, Wrench, Plus, Image, Power } from "lucide-react";
import { useNavigate } from "react-router-dom";
import {
  useRunSchemaCheck,
  useRunSeedCheck,
  useRunPersonaCheck,
  useRunContentCheck,
  useRunSchedulerCheck,
  useRunLanguageCheck,
  useRunLogsCheck,
  useRunVisualFactoryCheck,
  useRunCostControlsCheck,
  DiagnosticsResult,
  useSaveDiagnosticsRun,
  useGenerateTodayContent,
  useCreateTestLog,
} from "@/hooks/useDiagnostics";
import { useQueueVisualsForToday, useProcessQueueNow } from "@/hooks/useVisualFactory";
import { useSettings } from "@/hooks/useSettings";
import { getTodayKey } from "@/lib/dateUtils";
import { formatDistanceToNow } from "date-fns";

const moduleLinks: Record<string, string> = {
  'Database Schema': '/settings',
  'Seed Data': '/',
  'Persona Engine': '/persona-engine',
  'Content Factory': '/content-factory',
  'Visual Factory': '/visual-factory',
  'Cost Controls': '/settings',
  'Scheduler': '/scheduler',
  'Language System': '/settings',
  'Logs & Auditability': '/diagnostics',
  'Automation State': '/automation',
};

export function SystemStatusTab() {
  const navigate = useNavigate();
  const [results, setResults] = useState<DiagnosticsResult[]>([]);
  const [isRunning, setIsRunning] = useState(false);

  const { data: settings } = useSettings();
  const schemaCheck = useRunSchemaCheck();
  const seedCheck = useRunSeedCheck();
  const personaCheck = useRunPersonaCheck();
  const contentCheck = useRunContentCheck();
  const visualFactoryCheck = useRunVisualFactoryCheck();
  const costControlsCheck = useRunCostControlsCheck();
  const schedulerCheck = useRunSchedulerCheck();
  const languageCheck = useRunLanguageCheck();
  const logsCheck = useRunLogsCheck();
  const saveDiagnostics = useSaveDiagnosticsRun();
  const generateContent = useGenerateTodayContent();
  const createTestLog = useCreateTestLog();
  const queueVisuals = useQueueVisualsForToday();
  const processQueue = useProcessQueueNow();

  // Create automation state result
  const getAutomationResult = (): DiagnosticsResult | null => {
    if (!settings) return null;
    
    const isPaused = !settings.automation_enabled;
    const pausedDuration = settings.paused_at 
      ? formatDistanceToNow(new Date(settings.paused_at), { addSuffix: false })
      : null;
    
    return {
      module: 'Automation State',
      status: isPaused ? 'WARN' : 'PASS',
      details: isPaused 
        ? `PAUSED for ${pausedDuration}${settings.pause_reason ? ` - Reason: ${settings.pause_reason}` : ''}\n\nModules:\n- Content Factory: ${settings.content_factory_enabled ? 'enabled' : 'disabled'}\n- Visual Factory: ${settings.visual_factory_enabled ? 'enabled' : 'disabled'}\n- Scheduler: ${settings.scheduler_enabled ? 'enabled' : 'disabled'}`
        : `All automation systems active\n\nModules:\n- Content Factory: ${settings.content_factory_enabled ? 'enabled' : 'disabled'}\n- Visual Factory: ${settings.visual_factory_enabled ? 'enabled' : 'disabled'}\n- Scheduler: ${settings.scheduler_enabled ? 'enabled' : 'disabled'}`,
      lastChecked: new Date().toISOString(),
    };
  };

  const runAllChecks = async () => {
    setIsRunning(true);
    const newResults: DiagnosticsResult[] = [];

    try {
      // Add automation state first
      const automationResult = getAutomationResult();
      if (automationResult) {
        newResults.push(automationResult);
      }

      newResults.push(await schemaCheck.mutateAsync());
      newResults.push(await seedCheck.mutateAsync());
      newResults.push(await personaCheck.mutateAsync());
      newResults.push(await contentCheck.mutateAsync());
      newResults.push(await visualFactoryCheck.mutateAsync());
      newResults.push(await costControlsCheck.mutateAsync());
      newResults.push(await schedulerCheck.mutateAsync());
      newResults.push(await languageCheck.mutateAsync());
      newResults.push(await logsCheck.mutateAsync());

      setResults(newResults);
      await saveDiagnostics.mutateAsync(newResults);
    } catch (error) {
      console.error('Diagnostics error:', error);
    } finally {
      setIsRunning(false);
    }
  };

  const handleFixContent = async () => {
    await generateContent.mutateAsync();
    // Re-run content check after fixing
    const newContentResult = await contentCheck.mutateAsync();
    setResults(prev => prev.map(r => r.module === 'Content Factory' ? newContentResult : r));
  };

  const handleCreateTestLog = async () => {
    await createTestLog.mutateAsync();
    // Re-run logs check after creating test log
    const newLogsResult = await logsCheck.mutateAsync();
    setResults(prev => prev.map(r => r.module === 'Logs & Auditability' ? newLogsResult : r));
  };

  const handleFixVisuals = async () => {
    await queueVisuals.mutateAsync();
    await processQueue.mutateAsync();
    // Re-run visual factory check
    const newVisualResult = await visualFactoryCheck.mutateAsync();
    setResults(prev => prev.map(r => r.module === 'Visual Factory' ? newVisualResult : r));
  };

  const getStatusIcon = (status: 'PASS' | 'WARN' | 'FAIL') => {
    switch (status) {
      case 'PASS':
        return <CheckCircle className="h-5 w-5 text-green-500" />;
      case 'WARN':
        return <AlertTriangle className="h-5 w-5 text-yellow-500" />;
      case 'FAIL':
        return <XCircle className="h-5 w-5 text-red-500" />;
    }
  };

  const getStatusBadge = (status: 'PASS' | 'WARN' | 'FAIL') => {
    const variants: Record<string, 'default' | 'secondary' | 'destructive' | 'outline'> = {
      PASS: 'default',
      WARN: 'secondary',
      FAIL: 'destructive',
    };
    return (
      <Badge variant={variants[status]} className={status === 'PASS' ? 'bg-green-500' : status === 'WARN' ? 'bg-yellow-500' : ''}>
        {status}
      </Badge>
    );
  };

  const todayKey = getTodayKey();

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold">Module Status</h2>
          <p className="text-sm text-muted-foreground">Today's key: {todayKey} (America/Sao_Paulo)</p>
        </div>
        <Button onClick={runAllChecks} disabled={isRunning}>
          <RefreshCw className={`h-4 w-4 mr-2 ${isRunning ? 'animate-spin' : ''}`} />
          {isRunning ? 'Running checks...' : 'Re-run all checks'}
        </Button>
      </div>

      {results.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center">
            <p className="text-muted-foreground">
              Click "Re-run all checks" to validate system modules
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {results.map((result) => (
            <Card key={result.module}>
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base flex items-center gap-2">
                    {getStatusIcon(result.status)}
                    {result.module}
                  </CardTitle>
                  {getStatusBadge(result.status)}
                </div>
                <CardDescription className="text-xs">
                  Last checked: {new Date(result.lastChecked).toLocaleString()}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <pre className="text-xs bg-muted p-2 rounded-md whitespace-pre-wrap max-h-32 overflow-auto">
                  {result.details}
                </pre>
                <div className="flex gap-2 flex-wrap">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => navigate(moduleLinks[result.module] || '/')}
                  >
                    <ExternalLink className="h-3 w-3 mr-1" />
                    Open module
                  </Button>
                  
                  {/* Fix Now button for Content Factory */}
                  {result.module === 'Content Factory' && result.status !== 'PASS' && (
                    <Button
                      variant="default"
                      size="sm"
                      onClick={handleFixContent}
                      disabled={generateContent.isPending}
                    >
                      <Wrench className={`h-3 w-3 mr-1 ${generateContent.isPending ? 'animate-spin' : ''}`} />
                      {generateContent.isPending ? 'Generating...' : 'Fix Now: Generate Today'}
                    </Button>
                  )}
                  
                  {/* Create Test Log button for Logs */}
                  {result.module === 'Logs & Auditability' && result.status !== 'PASS' && (
                    <Button
                      variant="default"
                      size="sm"
                      onClick={handleCreateTestLog}
                      disabled={createTestLog.isPending}
                    >
                      <Plus className={`h-3 w-3 mr-1 ${createTestLog.isPending ? 'animate-spin' : ''}`} />
                      {createTestLog.isPending ? 'Creating...' : 'Create Test Log'}
                    </Button>
                  )}

                  {/* Fix Now button for Visual Factory */}
                  {result.module === 'Visual Factory' && result.status !== 'PASS' && (
                    <Button
                      variant="default"
                      size="sm"
                      onClick={handleFixVisuals}
                      disabled={queueVisuals.isPending || processQueue.isPending}
                    >
                      <Image className={`h-3 w-3 mr-1 ${(queueVisuals.isPending || processQueue.isPending) ? 'animate-spin' : ''}`} />
                      {queueVisuals.isPending || processQueue.isPending ? 'Generating...' : 'Fix Now: Generate Visuals'}
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
