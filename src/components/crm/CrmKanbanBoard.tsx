import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Search, Plus, GripVertical, Building2, Calendar, DollarSign, Phone } from "lucide-react";
import { useCrmLeads, useUpdateCrmLead, CRM_STAGES, ORIGIN_LABELS, type CrmLead, type CrmLeadStage } from "@/hooks/useCrmLeads";
import { useCreateCrmActivity } from "@/hooks/useCrmActivities";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

export function CrmKanbanBoard() {
  const navigate = useNavigate();
  const { data: leads, isLoading } = useCrmLeads();
  const updateLead = useUpdateCrmLead();
  const createActivity = useCreateCrmActivity();
  const [search, setSearch] = useState("");
  const [filterOrigin, setFilterOrigin] = useState<string>("all");
  const [draggedLeadId, setDraggedLeadId] = useState<string | null>(null);

  const filteredLeads = leads?.filter((lead) => {
    const matchSearch = !search || 
      lead.full_name.toLowerCase().includes(search.toLowerCase()) ||
      lead.company_name?.toLowerCase().includes(search.toLowerCase()) ||
      lead.email?.toLowerCase().includes(search.toLowerCase());
    const matchOrigin = filterOrigin === "all" || lead.origin === filterOrigin;
    return matchSearch && matchOrigin;
  }) || [];

  const handleDragStart = (e: React.DragEvent, leadId: string) => {
    setDraggedLeadId(leadId);
    e.dataTransfer.effectAllowed = "move";
  };

  const handleDrop = async (e: React.DragEvent, newStage: CrmLeadStage) => {
    e.preventDefault();
    if (!draggedLeadId) return;
    const lead = leads?.find(l => l.id === draggedLeadId);
    if (!lead || lead.stage === newStage) { setDraggedLeadId(null); return; }

    const oldStageLabel = CRM_STAGES.find(s => s.value === lead.stage)?.label || lead.stage;
    const newStageLabel = CRM_STAGES.find(s => s.value === newStage)?.label || newStage;

    await updateLead.mutateAsync({ id: draggedLeadId, stage: newStage });
    await createActivity.mutateAsync({
      lead_id: draggedLeadId,
      type: 'status_change',
      summary: `Status alterado de "${oldStageLabel}" para "${newStageLabel}"`,
      metadata: { from: lead.stage, to: newStage },
    });
    setDraggedLeadId(null);
  };

  const handleDragOver = (e: React.DragEvent) => { e.preventDefault(); e.dataTransfer.dropEffect = "move"; };

  const formatCurrency = (val: number | null) => {
    if (!val) return null;
    return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(val);
  };

  if (isLoading) {
    return <div className="text-center py-12 text-muted-foreground">Carregando pipeline...</div>;
  }

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Buscar leads..." value={search} onChange={e => setSearch(e.target.value)} className="pl-10" />
        </div>
        <Select value={filterOrigin} onValueChange={setFilterOrigin}>
          <SelectTrigger className="w-full sm:w-44">
            <SelectValue placeholder="Origem" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas origens</SelectItem>
            <SelectItem value="waitlist">Waitlist</SelectItem>
            <SelectItem value="manual">Manual</SelectItem>
            <SelectItem value="inbound">Inbound</SelectItem>
            <SelectItem value="referral">Indicação</SelectItem>
          </SelectContent>
        </Select>
        <Button onClick={() => navigate("/crm/new")}>
          <Plus className="h-4 w-4 mr-2" /> Novo Lead
        </Button>
      </div>

      {/* Kanban */}
      <div className="flex gap-3 overflow-x-auto pb-4" style={{ minHeight: '60vh' }}>
        {CRM_STAGES.map(stage => {
          const stageLeads = filteredLeads.filter(l => l.stage === stage.value);
          return (
            <div
              key={stage.value}
              className="flex-shrink-0 w-72"
              onDragOver={handleDragOver}
              onDrop={(e) => handleDrop(e, stage.value)}
            >
              <div className="flex items-center gap-2 mb-3 px-1">
                <div className={`w-3 h-3 rounded-full ${stage.color}`} />
                <span className="text-sm font-semibold">{stage.label}</span>
                <Badge variant="secondary" className="ml-auto text-xs">{stageLeads.length}</Badge>
              </div>
              <div className="space-y-2 min-h-[200px] p-2 rounded-lg bg-muted/30 border border-dashed border-border">
                {stageLeads.map(lead => (
                  <Card
                    key={lead.id}
                    className="cursor-pointer hover:shadow-md transition-shadow"
                    draggable
                    onDragStart={(e) => handleDragStart(e, lead.id)}
                    onClick={() => navigate(`/crm/${lead.id}`)}
                  >
                    <CardContent className="p-3 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-medium text-sm truncate">{lead.full_name}</p>
                          {lead.company_name && (
                            <p className="text-xs text-muted-foreground flex items-center gap-1 truncate">
                              <Building2 className="h-3 w-3 flex-shrink-0" /> {lead.company_name}
                            </p>
                          )}
                        </div>
                        <GripVertical className="h-4 w-4 text-muted-foreground flex-shrink-0 cursor-grab" />
                      </div>
                      {lead.estimated_value_brl && (
                        <p className="text-xs font-semibold text-primary flex items-center gap-1">
                          <DollarSign className="h-3 w-3" /> {formatCurrency(lead.estimated_value_brl)}
                        </p>
                      )}
                      <div className="flex items-center gap-1 flex-wrap">
                        <Badge variant="outline" className="text-[10px] px-1.5 py-0">{ORIGIN_LABELS[lead.origin]}</Badge>
                        {lead.tags?.slice(0, 2).map(tag => (
                          <Badge key={tag} variant="secondary" className="text-[10px] px-1.5 py-0">{tag}</Badge>
                        ))}
                      </div>
                      {(lead.last_contact_at || lead.next_followup_at) && (
                        <div className="text-[10px] text-muted-foreground space-y-0.5">
                          {lead.last_contact_at && (
                            <p>Último contato: {format(new Date(lead.last_contact_at), "dd/MM", { locale: ptBR })}</p>
                          )}
                          {lead.next_followup_at && (
                            <p className="flex items-center gap-1">
                              <Calendar className="h-2.5 w-2.5" />
                              Follow-up: {format(new Date(lead.next_followup_at), "dd/MM", { locale: ptBR })}
                            </p>
                          )}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
