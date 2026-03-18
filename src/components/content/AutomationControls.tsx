import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { 
  Power, 
  Pause, 
  Play, 
  Factory, 
  Image, 
  Calendar,
  AlertTriangle 
} from "lucide-react";
import { useSettings, useUpdateSettings } from "@/hooks/useSettings";
import { toast } from "sonner";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";

export const AutomationControls = () => {
  const { data: settings, isLoading } = useSettings();
  const updateSettings = useUpdateSettings();
  const [pauseReason, setPauseReason] = useState("");
  const [isExpanded, setIsExpanded] = useState(false);

  if (isLoading || !settings) return null;

  const isPaused = !settings.automation_enabled;

  const handleToggle = async (field: keyof typeof settings, value: boolean) => {
    await updateSettings.mutateAsync({ [field]: value } as any);
  };

  const handlePauseAll = async () => {
    await updateSettings.mutateAsync({
      automation_enabled: false,
      content_factory_enabled: false,
      visual_factory_enabled: false,
      scheduler_enabled: false,
      pause_reason: pauseReason || "Manual pause",
      paused_at: new Date().toISOString(),
    } as any);
    toast.warning("All automation paused");
  };

  const handleResumeAll = async () => {
    await updateSettings.mutateAsync({
      automation_enabled: true,
      content_factory_enabled: true,
      visual_factory_enabled: true,
      scheduler_enabled: true,
      pause_reason: null,
      paused_at: null,
    } as any);
    toast.success("All automation resumed");
  };

  return (
    <Card className={isPaused ? "border-destructive/50 bg-destructive/5" : ""}>
      <Collapsible open={isExpanded} onOpenChange={setIsExpanded}>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className={`h-8 w-8 rounded-lg flex items-center justify-center ${isPaused ? 'bg-destructive/10' : 'bg-primary/10'}`}>
                <Power className={`h-4 w-4 ${isPaused ? 'text-destructive' : 'text-primary'}`} />
              </div>
              <div>
                <CardTitle className="text-base flex items-center gap-2">
                  Automation Controls
                  {isPaused && (
                    <Badge variant="destructive" className="animate-pulse">
                      PAUSED
                    </Badge>
                  )}
                </CardTitle>
                {settings.paused_at && (
                  <p className="text-xs text-muted-foreground">
                    Paused: {new Date(settings.paused_at).toLocaleString()}
                    {settings.pause_reason && ` - ${settings.pause_reason}`}
                  </p>
                )}
              </div>
            </div>
            
            <div className="flex items-center gap-2">
              {isPaused ? (
                <Button 
                  onClick={handleResumeAll} 
                  size="sm" 
                  className="gap-2"
                  disabled={updateSettings.isPending}
                >
                  <Play className="h-4 w-4" />
                  Resume All
                </Button>
              ) : (
                <Button 
                  onClick={handlePauseAll} 
                  size="sm" 
                  variant="destructive"
                  className="gap-2"
                  disabled={updateSettings.isPending}
                >
                  <Pause className="h-4 w-4" />
                  Pause All
                </Button>
              )}
              
              <CollapsibleTrigger asChild>
                <Button variant="ghost" size="sm">
                  {isExpanded ? "Hide" : "Details"}
                </Button>
              </CollapsibleTrigger>
            </div>
          </div>
        </CardHeader>
        
        <CollapsibleContent>
          <CardContent className="pt-0">
            <div className="space-y-4">
              {/* Module toggles */}
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {/* Global Toggle */}
                <div className="flex items-center justify-between p-3 rounded-lg border bg-card">
                  <div className="flex items-center gap-2">
                    <Power className="h-4 w-4 text-muted-foreground" />
                    <Label htmlFor="automation" className="text-sm font-medium">Global</Label>
                  </div>
                  <Switch
                    id="automation"
                    checked={settings.automation_enabled}
                    onCheckedChange={(v) => handleToggle("automation_enabled", v)}
                    disabled={updateSettings.isPending}
                  />
                </div>

                {/* Content Factory Toggle */}
                <div className="flex items-center justify-between p-3 rounded-lg border bg-card">
                  <div className="flex items-center gap-2">
                    <Factory className="h-4 w-4 text-muted-foreground" />
                    <Label htmlFor="content" className="text-sm font-medium">Content</Label>
                  </div>
                  <Switch
                    id="content"
                    checked={settings.content_factory_enabled}
                    onCheckedChange={(v) => handleToggle("content_factory_enabled", v)}
                    disabled={updateSettings.isPending || !settings.automation_enabled}
                  />
                </div>

                {/* Visual Factory Toggle */}
                <div className="flex items-center justify-between p-3 rounded-lg border bg-card">
                  <div className="flex items-center gap-2">
                    <Image className="h-4 w-4 text-muted-foreground" />
                    <Label htmlFor="visual" className="text-sm font-medium">Visual</Label>
                  </div>
                  <Switch
                    id="visual"
                    checked={settings.visual_factory_enabled}
                    onCheckedChange={(v) => handleToggle("visual_factory_enabled", v)}
                    disabled={updateSettings.isPending || !settings.automation_enabled}
                  />
                </div>

                {/* Scheduler Toggle */}
                <div className="flex items-center justify-between p-3 rounded-lg border bg-card">
                  <div className="flex items-center gap-2">
                    <Calendar className="h-4 w-4 text-muted-foreground" />
                    <Label htmlFor="scheduler" className="text-sm font-medium">Scheduler</Label>
                  </div>
                  <Switch
                    id="scheduler"
                    checked={settings.scheduler_enabled}
                    onCheckedChange={(v) => handleToggle("scheduler_enabled", v)}
                    disabled={updateSettings.isPending || !settings.automation_enabled}
                  />
                </div>
              </div>

              {/* Pause reason input */}
              <div className="flex items-center gap-3">
                <AlertTriangle className="h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Pause reason (optional)"
                  value={pauseReason}
                  onChange={(e) => setPauseReason(e.target.value)}
                  className="flex-1"
                />
              </div>

              {/* Status info */}
              <div className="text-xs text-muted-foreground p-2 rounded bg-muted/50">
                When paused, no automatic content or visual generation will occur, and no items will be scheduled.
                Manual actions that would consume credits are also blocked.
              </div>
            </div>
          </CardContent>
        </CollapsibleContent>
      </Collapsible>
    </Card>
  );
};