import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Plus } from "lucide-react";
import { useCrmActivities, useCreateCrmActivity, ACTIVITY_TYPE_LABELS, ACTIVITY_TYPE_ICONS, type CrmActivityType } from "@/hooks/useCrmActivities";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

interface CrmTimelineTabProps {
  leadId: string;
}

export function CrmTimelineTab({ leadId }: CrmTimelineTabProps) {
  const { data: activities, isLoading } = useCrmActivities(leadId);
  const createActivity = useCreateCrmActivity();
  const [open, setOpen] = useState(false);
  const [type, setType] = useState<CrmActivityType>("note");
  const [summary, setSummary] = useState("");

  const handleCreate = async () => {
    if (!summary.trim()) return;
    await createActivity.mutateAsync({ lead_id: leadId, type, summary: summary.trim() });
    setSummary("");
    setType("note");
    setOpen(false);
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-lg">Timeline de Atividades</CardTitle>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button size="sm"><Plus className="h-4 w-4 mr-2" /> Atividade</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>Nova Atividade</DialogTitle></DialogHeader>
            <div className="space-y-4">
              <div>
                <Label>Tipo</Label>
                <Select value={type} onValueChange={v => setType(v as CrmActivityType)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {(Object.keys(ACTIVITY_TYPE_LABELS) as CrmActivityType[]).filter(t => t !== 'status_change').map(t => (
                      <SelectItem key={t} value={t}>{ACTIVITY_TYPE_ICONS[t]} {ACTIVITY_TYPE_LABELS[t]}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Resumo</Label>
                <Textarea value={summary} onChange={e => setSummary(e.target.value)} placeholder="Descreva a atividade..." rows={3} />
              </div>
              <Button onClick={handleCreate} disabled={!summary.trim() || createActivity.isPending} className="w-full">
                {createActivity.isPending ? "Salvando..." : "Registrar"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <p className="text-muted-foreground text-center py-8">Carregando...</p>
        ) : !activities?.length ? (
          <p className="text-muted-foreground text-center py-8">Nenhuma atividade registrada.</p>
        ) : (
          <div className="space-y-4">
            {activities.map(act => (
              <div key={act.id} className="flex gap-3 items-start">
                <div className="text-xl flex-shrink-0 mt-0.5">{ACTIVITY_TYPE_ICONS[act.type]}</div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-medium bg-muted px-2 py-0.5 rounded">{ACTIVITY_TYPE_LABELS[act.type]}</span>
                    <span className="text-xs text-muted-foreground">{format(new Date(act.created_at), "dd/MM/yy HH:mm", { locale: ptBR })}</span>
                  </div>
                  <p className="text-sm mt-1">{act.summary}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
