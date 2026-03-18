import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Archive, Play, Pause, CheckCircle, Loader2, Settings2 } from "lucide-react";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";

interface BacklogPanelProps {
  influencerId: string;
  influencerName: string;
}

export function BacklogPanel({ influencerId, influencerName }: BacklogPanelProps) {
  const queryClient = useQueryClient();
  const [confirmAction, setConfirmAction] = useState<"start" | "finish" | null>(null);
  const [showSettings, setShowSettings] = useState(false);

  // Fetch backlog count
  const { data: backlogCount = 0 } = useQuery({
    queryKey: ["backlog-count", influencerId],
    queryFn: async () => {
      const { count, error } = await supabase
        .from("content_items")
        .select("id", { count: "exact", head: true })
        .eq("influencer_id", influencerId)
        .eq("is_backlog", true)
        .not("status", "in", '("Published","Failed")');
      if (error) throw error;
      return count || 0;
    },
  });

  // Fetch posting rules for this influencer
  const { data: postingRule } = useQuery({
    queryKey: ["posting-rule-backlog", influencerId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("posting_rules")
        .select("*")
        .eq("influencer_id", influencerId)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  // Check shareboost link
  const { data: hasShareboost } = useQuery({
    queryKey: ["shareboost-link-check", influencerId],
    queryFn: async () => {
      const { count, error } = await supabase
        .from("influencer_shareboost_links")
        .select("id", { count: "exact", head: true })
        .eq("influencer_id", influencerId)
        .eq("enabled", true);
      if (error) throw error;
      return (count || 0) > 0;
    },
  });

  const isBacklogActive = postingRule?.backlog_mode_enabled ?? false;
  const isBacklogOnly = postingRule?.backlog_only ?? false;

  const toggleBacklogMutation = useMutation({
    mutationFn: async (action: "start" | "pause" | "finish") => {
      const updates: Record<string, any> = { updated_at: new Date().toISOString() };

      if (action === "start") {
        updates.backlog_mode_enabled = true;
        updates.backlog_only = true;
      } else if (action === "pause") {
        updates.backlog_mode_enabled = false;
      } else if (action === "finish") {
        updates.backlog_mode_enabled = false;
        updates.backlog_only = false;
      }

      // Upsert posting_rules
      if (postingRule) {
        const { error } = await supabase
          .from("posting_rules")
          .update(updates)
          .eq("influencer_id", influencerId);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("posting_rules")
          .insert({ influencer_id: influencerId, ...updates });
        if (error) throw error;
      }
    },
    onSuccess: (_, action) => {
      queryClient.invalidateQueries({ queryKey: ["posting-rule-backlog", influencerId] });
      queryClient.invalidateQueries({ queryKey: ["posting-rules"] });
      const msgs = {
        start: "Modo Backlog iniciado",
        pause: "Backlog pausado",
        finish: "Backlog finalizado — novos conteúdos liberados",
      };
      toast.success(msgs[action]);
    },
    onError: (err: any) => toast.error(err.message),
  });

  const updateSettingsMutation = useMutation({
    mutationFn: async (updates: Record<string, any>) => {
      updates.updated_at = new Date().toISOString();
      if (postingRule) {
        const { error } = await supabase
          .from("posting_rules")
          .update(updates)
          .eq("influencer_id", influencerId);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["posting-rule-backlog", influencerId] });
      toast.success("Configurações de backlog atualizadas");
    },
  });

  // Always show the panel when an influencer is selected (even with 0 backlog items, show status)

  const backlogCompleted = backlogCount === 0 && isBacklogActive;

  return (
    <Card className="border-amber-500/30 bg-amber-500/5">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm flex items-center gap-2">
          <Archive className="h-4 w-4 text-amber-500" />
          Modo Backlog — {influencerName}
          {isBacklogActive && (
            <Badge variant="outline" className="text-xs bg-amber-500/10 text-amber-600 border-amber-500/30">
              Ativo
            </Badge>
          )}
          {backlogCompleted && (
            <Badge variant="outline" className="text-xs bg-green-500/10 text-green-600 border-green-500/30">
              Concluído!
            </Badge>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-sm text-muted-foreground">
            Backlog pendente: <strong className="text-foreground">{backlogCount} itens</strong>
          </span>
          <div className="flex items-center gap-2">
            {!isBacklogActive && backlogCount > 0 && (
              <Button
                size="sm"
                variant="outline"
                className="gap-1 text-xs"
                disabled={!hasShareboost}
                onClick={() => setConfirmAction("start")}
              >
                <Play className="h-3 w-3" />
                Iniciar Backlog
              </Button>
            )}
            {isBacklogActive && !backlogCompleted && (
              <>
                <Button
                  size="sm"
                  variant="outline"
                  className="gap-1 text-xs"
                  onClick={() => toggleBacklogMutation.mutate("pause")}
                  disabled={toggleBacklogMutation.isPending}
                >
                  <Pause className="h-3 w-3" />
                  Pausar
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="gap-1 text-xs"
                  onClick={() => setConfirmAction("finish")}
                  disabled={toggleBacklogMutation.isPending}
                >
                  <CheckCircle className="h-3 w-3" />
                  Finalizar
                </Button>
              </>
            )}
            {backlogCompleted && (
              <Button
                size="sm"
                className="gap-1 text-xs"
                onClick={() => setConfirmAction("finish")}
                disabled={toggleBacklogMutation.isPending}
              >
                <CheckCircle className="h-3 w-3" />
                Liberar novos conteúdos
              </Button>
            )}
          </div>
        </div>

        {!hasShareboost && backlogCount > 0 && !isBacklogActive && (
          <p className="text-xs text-red-400">
            ⚠️ Conecte a conta do Instagram e vincule o canal Shareboost antes de iniciar o backlog.
          </p>
        )}

        {/* Settings collapsible */}
        {(isBacklogActive || postingRule) && (
          <Collapsible open={showSettings} onOpenChange={setShowSettings}>
            <CollapsibleTrigger asChild>
              <Button variant="ghost" size="sm" className="gap-1 text-xs h-6 px-2">
                <Settings2 className="h-3 w-3" />
                {showSettings ? "Ocultar" : "Configurações"}
              </Button>
            </CollapsibleTrigger>
            <CollapsibleContent className="pt-2">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <Label className="text-xs">Posts/dia</Label>
                  <Input
                    type="number"
                    min={0}
                    max={5}
                    value={postingRule?.backlog_posts_per_day ?? 1}
                    onChange={(e) =>
                      updateSettingsMutation.mutate({ backlog_posts_per_day: parseInt(e.target.value) || 0 })
                    }
                    className="h-8 text-xs"
                  />
                </div>
                <div>
                  <Label className="text-xs">Stories/dia</Label>
                  <Input
                    type="number"
                    min={0}
                    max={5}
                    value={postingRule?.backlog_stories_per_day ?? 1}
                    onChange={(e) =>
                      updateSettingsMutation.mutate({ backlog_stories_per_day: parseInt(e.target.value) || 0 })
                    }
                    className="h-8 text-xs"
                  />
                </div>
                <div>
                  <Label className="text-xs">Reels/semana</Label>
                  <Input
                    type="number"
                    min={0}
                    max={7}
                    value={postingRule?.backlog_reels_per_week ?? 0}
                    onChange={(e) =>
                      updateSettingsMutation.mutate({ backlog_reels_per_week: parseInt(e.target.value) || 0 })
                    }
                    className="h-8 text-xs"
                  />
                </div>
                <div>
                  <Label className="text-xs">Janela</Label>
                  <div className="flex gap-1">
                    <Input
                      type="time"
                      value={postingRule?.backlog_window_start ?? "09:00"}
                      onChange={(e) =>
                        updateSettingsMutation.mutate({ backlog_window_start: e.target.value })
                      }
                      className="h-8 text-xs"
                    />
                    <Input
                      type="time"
                      value={postingRule?.backlog_window_end ?? "21:00"}
                      onChange={(e) =>
                        updateSettingsMutation.mutate({ backlog_window_end: e.target.value })
                      }
                      className="h-8 text-xs"
                    />
                  </div>
                </div>
              </div>
            </CollapsibleContent>
          </Collapsible>
        )}

        {/* Confirm dialog */}
        <AlertDialog open={!!confirmAction} onOpenChange={() => setConfirmAction(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>
                {confirmAction === "start" ? "Iniciar Modo Backlog?" : "Finalizar Backlog?"}
              </AlertDialogTitle>
              <AlertDialogDescription>
                {confirmAction === "start"
                  ? `O scheduler passará a publicar apenas conteúdos de backlog para ${influencerName} (${backlogCount} itens pendentes), respeitando os limites diários configurados.`
                  : `Isso desligará o modo backlog e liberará a publicação de novos conteúdos para ${influencerName}.`}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancelar</AlertDialogCancel>
              <AlertDialogAction
                onClick={() => {
                  if (confirmAction) toggleBacklogMutation.mutate(confirmAction);
                  setConfirmAction(null);
                }}
              >
                {toggleBacklogMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  "Confirmar"
                )}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </CardContent>
    </Card>
  );
}
