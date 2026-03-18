import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useDailyTasks } from "@/hooks/useInfluencerLife";
import { useSimulateDecision } from "@/hooks/useInfluencerAgent";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import {
  Calendar,
  CheckCircle2,
  Clock,
  Sparkles,
  Loader2,
  ListChecks,
} from "lucide-react";

interface Props {
  influencerId: string;
  readOnly?: boolean;
}

export function DailyTasksList({ influencerId, readOnly = false }: Props) {
  const { data: tasks, isLoading } = useDailyTasks(influencerId);
  const [isGenerating, setIsGenerating] = useState(false);
  const queryClient = useQueryClient();
  const taskDate = new Date().toISOString().split("T")[0];

  const handleGenerate = async () => {
    setIsGenerating(true);
    try {
      const { data, error } = await supabase.functions.invoke("generate-daily-tasks", {
        body: { influencer_id: influencerId },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      toast.success(`${data.tasks_created || 0} tarefas geradas!`);
      // Refetch tasks immediately so the UI updates
      await queryClient.invalidateQueries({ queryKey: ["daily-tasks", influencerId, taskDate] });
    } catch (e: any) {
      toast.error(`Erro: ${e.message}`);
    } finally {
      setIsGenerating(false);
    }
  };

  if (isLoading) return <Skeleton className="h-32 w-full" />;

  return (
    <div className="space-y-3">
      {!readOnly && (
        <div className="flex items-center justify-between">
          <p className="text-xs text-muted-foreground">{tasks?.length || 0} tarefas hoje</p>
          <Button size="sm" variant="outline" onClick={handleGenerate} disabled={isGenerating}>
            {isGenerating ? <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5 mr-1.5" />}
            Gerar Tarefas
          </Button>
        </div>
      )}

      {!tasks || tasks.length === 0 ? (
        <div className="text-center py-8 text-muted-foreground">
          <Calendar className="h-8 w-8 mx-auto mb-2 opacity-30" />
          <p className="text-sm">Nenhuma tarefa para hoje.</p>
          {!readOnly && <p className="text-xs mt-1">Clique em "Gerar Tarefas" para criar sugestões.</p>}
        </div>
      ) : (
        <div className="space-y-2">
          {tasks.map(task => (
            <div key={task.id} className="flex items-start gap-3 p-3 rounded-lg border bg-card">
              <div className="mt-0.5">
                {task.status === "done" ? (
                  <CheckCircle2 className="h-4 w-4 text-primary" />
                ) : (
                  <Clock className="h-4 w-4 text-muted-foreground" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-medium text-sm">{task.title}</p>
                {task.description && (
                  <p className="text-xs text-muted-foreground mt-0.5">{task.description}</p>
                )}
                <div className="flex gap-1.5 mt-1.5">
                  {task.channel && <Badge variant="outline" className="text-[10px]">{task.channel}</Badge>}
                  <Badge variant={task.mode === "assigned" ? "default" : "secondary"} className="text-[10px]">{task.mode}</Badge>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
