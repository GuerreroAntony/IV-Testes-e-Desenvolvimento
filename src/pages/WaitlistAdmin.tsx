import { useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Clock, CheckCircle, XCircle, MessageSquare, Users, Search, RefreshCw, ExternalLink, Handshake } from "lucide-react";
import { getAdminSessionToken } from "@/lib/adminSession";
import { useAuthGate } from "@/contexts/AuthGateContext";
import { useCreateCrmLead } from "@/hooks/useCrmLeads";


interface WaitlistEntry {
  id: string;
  first_name: string;
  last_name: string;
  company_name: string | null;
  whatsapp: string;
  website: string | null;
  instagram: string | null;
  message: string | null;
  source: string;
  status: string;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

const statusConfig: Record<string, { label: string; color: string; icon: ReactNode }> = {
  pending: { label: "Pendente", color: "bg-yellow-500/10 text-yellow-600 border-yellow-500/20", icon: <Clock className="h-3 w-3" /> },
  contacted: { label: "Contatado", color: "bg-blue-500/10 text-blue-600 border-blue-500/20", icon: <MessageSquare className="h-3 w-3" /> },
  approved: { label: "Aprovado", color: "bg-green-500/10 text-green-600 border-green-500/20", icon: <CheckCircle className="h-3 w-3" /> },
  rejected: { label: "Rejeitado", color: "bg-red-500/10 text-red-600 border-red-500/20", icon: <XCircle className="h-3 w-3" /> },
};

const sourceLabels: Record<string, string> = {
  ads: "Landing Ads",
  creator: "Landing Creator",
  landing: "Landing Principal",
  "special-projects": "Projetos Especiais",
};

export default function WaitlistAdmin() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { logout } = useAuthGate();
  const createCrmLead = useCreateCrmLead();

  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [selectedEntry, setSelectedEntry] = useState<WaitlistEntry | null>(null);
  const [editNotes, setEditNotes] = useState("");
  const [editStatus, setEditStatus] = useState("");

  const {
    data: entries,
    isLoading,
    refetch,
    error: queryError,
  } = useQuery({
    queryKey: ["waitlist"],
    retry: false,
    queryFn: async () => {
      const sessionToken = getAdminSessionToken();
      if (!sessionToken) throw new Error("Sessão não encontrada. Faça login novamente.");

      const { data, error } = await supabase.functions.invoke("admin-waitlist", {
        body: { action: "list", sessionToken },
      });

      if (error) throw error;
      if (data?.error) {
        if (data.error === "Invalid session") {
          throw new Error("Sessão expirada. Faça login novamente.");
        }
        throw new Error(data.error);
      }

      return data.entries as WaitlistEntry[];
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, status, notes }: { id: string; status: string; notes: string }) => {
      const sessionToken = getAdminSessionToken();
      if (!sessionToken) throw new Error("Sessão não encontrada. Faça login novamente.");
      
      const { data, error } = await supabase.functions.invoke("admin-waitlist", {
        body: { action: "update", sessionToken, id, status, notes },
      });
      
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
    },
    onSuccess: () => {
      toast.success("Registro atualizado!");
      queryClient.invalidateQueries({ queryKey: ["waitlist"] });
      setSelectedEntry(null);
    },
    onError: (error) => {
      toast.error("Erro ao atualizar: " + error.message);
    },
  });

  const filteredEntries = entries?.filter((entry) => {
    const matchesSearch = 
      search === "" ||
      entry.first_name.toLowerCase().includes(search.toLowerCase()) ||
      entry.last_name.toLowerCase().includes(search.toLowerCase()) ||
      entry.company_name?.toLowerCase().includes(search.toLowerCase()) ||
      entry.whatsapp.includes(search);
    
    const matchesStatus = filterStatus === "all" || entry.status === filterStatus;
    
    return matchesSearch && matchesStatus;
  });

  const stats = {
    total: entries?.length || 0,
    pending: entries?.filter(e => e.status === "pending").length || 0,
    contacted: entries?.filter(e => e.status === "contacted").length || 0,
    approved: entries?.filter(e => e.status === "approved").length || 0,
  };

  const openDetail = (entry: WaitlistEntry) => {
    setSelectedEntry(entry);
    setEditNotes(entry.notes || "");
    setEditStatus(entry.status);
  };

  const handleSave = () => {
    if (!selectedEntry) return;
    updateMutation.mutate({
      id: selectedEntry.id,
      status: editStatus,
      notes: editNotes,
    });
  };

  const formatWhatsAppLink = (whatsapp: string) => {
    const cleaned = whatsapp.replace(/\D/g, "");
    const number = cleaned.startsWith("55") ? cleaned : `55${cleaned}`;
    return `https://wa.me/${number}`;
  };

  if (queryError) {
    const message = queryError instanceof Error ? queryError.message : "Erro ao carregar.";

    return (
      <DashboardLayout>
        <div className="p-6">
          <Card>
            <CardHeader>
              <CardTitle>Não foi possível carregar a lista</CardTitle>
              <CardDescription>{message}</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col sm:flex-row gap-2">
              <Button variant="outline" onClick={() => refetch()}>
                Tentar novamente
              </Button>
              <Button
                onClick={async () => {
                  await logout();
                  navigate("/influenceros", { replace: true, state: { from: "/waitlist-admin" } });
                }}
              >
                Fazer login novamente
              </Button>
            </CardContent>
          </Card>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <Users className="h-6 w-6 text-primary" />
              Lista de Espera
            </h1>
            <p className="text-muted-foreground">
              Gerencie inscrições da waiting list do lançamento
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={() => refetch()} className="gap-2">
            <RefreshCw className="h-4 w-4" />
            Atualizar
          </Button>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card>
            <CardContent className="p-4">
              <div className="text-2xl font-bold">{stats.total}</div>
              <div className="text-sm text-muted-foreground">Total</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="text-2xl font-bold text-yellow-600">{stats.pending}</div>
              <div className="text-sm text-muted-foreground">Pendentes</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="text-2xl font-bold text-blue-600">{stats.contacted}</div>
              <div className="text-sm text-muted-foreground">Contatados</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="text-2xl font-bold text-green-600">{stats.approved}</div>
              <div className="text-sm text-muted-foreground">Aprovados</div>
            </CardContent>
          </Card>
        </div>

        {/* Filters */}
        <Card>
          <CardContent className="p-4">
            <div className="flex flex-col sm:flex-row gap-4">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Buscar por nome, empresa ou WhatsApp..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-10"
                />
              </div>
              <Select value={filterStatus} onValueChange={setFilterStatus}>
                <SelectTrigger className="w-full sm:w-48">
                  <SelectValue placeholder="Filtrar por status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos os status</SelectItem>
                  <SelectItem value="pending">Pendentes</SelectItem>
                  <SelectItem value="contacted">Contatados</SelectItem>
                  <SelectItem value="approved">Aprovados</SelectItem>
                  <SelectItem value="rejected">Rejeitados</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        {/* Table */}
        <Card>
          <CardHeader>
            <CardTitle>Inscrições</CardTitle>
            <CardDescription>
              {filteredEntries?.length || 0} registro(s) encontrado(s)
            </CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="text-center py-8 text-muted-foreground">Carregando...</div>
            ) : filteredEntries?.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                Nenhum registro encontrado
              </div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Nome</TableHead>
                      <TableHead>Empresa</TableHead>
                      <TableHead>WhatsApp</TableHead>
                      <TableHead>Origem</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Data</TableHead>
                      <TableHead className="text-right">Ações</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredEntries?.map((entry) => (
                      <TableRow key={entry.id} className="cursor-pointer hover:bg-muted/50" onClick={() => openDetail(entry)}>
                        <TableCell className="font-medium">
                          {entry.first_name} {entry.last_name}
                        </TableCell>
                        <TableCell>{entry.company_name || "-"}</TableCell>
                        <TableCell>
                          <a
                            href={formatWhatsAppLink(entry.whatsapp)}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="text-primary hover:underline flex items-center gap-1"
                          >
                            {entry.whatsapp}
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className="text-xs">
                            {sourceLabels[entry.source] || entry.source}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Badge className={`${statusConfig[entry.status]?.color} gap-1`}>
                            {statusConfig[entry.status]?.icon}
                            {statusConfig[entry.status]?.label || entry.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-muted-foreground text-sm">
                          {format(new Date(entry.created_at), "dd/MM/yy HH:mm", { locale: ptBR })}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button variant="ghost" size="sm" onClick={() => openDetail(entry)}>
                            Ver
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Detail Dialog */}
      <Dialog open={!!selectedEntry} onOpenChange={() => setSelectedEntry(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {selectedEntry?.first_name} {selectedEntry?.last_name}
            </DialogTitle>
            <DialogDescription>
              Inscrito em {selectedEntry && format(new Date(selectedEntry.created_at), "dd 'de' MMMM 'de' yyyy 'às' HH:mm", { locale: ptBR })}
            </DialogDescription>
          </DialogHeader>
          
          {selectedEntry && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <span className="text-muted-foreground">Empresa:</span>
                  <p className="font-medium">{selectedEntry.company_name || "-"}</p>
                </div>
                <div>
                  <span className="text-muted-foreground">Origem:</span>
                  <p className="font-medium">{sourceLabels[selectedEntry.source] || selectedEntry.source}</p>
                </div>
                <div>
                  <span className="text-muted-foreground">WhatsApp:</span>
                  <a
                    href={formatWhatsAppLink(selectedEntry.whatsapp)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-medium text-primary hover:underline flex items-center gap-1"
                  >
                    {selectedEntry.whatsapp}
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
                <div>
                  <span className="text-muted-foreground">Website:</span>
                  <p className="font-medium">{selectedEntry.website || "-"}</p>
                </div>
                <div>
                  <span className="text-muted-foreground">Instagram:</span>
                  <p className="font-medium">{selectedEntry.instagram || "-"}</p>
                </div>
              </div>

              {selectedEntry.message && (
                <div>
                  <span className="text-sm text-muted-foreground">Mensagem:</span>
                  <p className="mt-1 p-3 bg-muted rounded-lg text-sm">{selectedEntry.message}</p>
                </div>
              )}

              <div className="space-y-2">
                <Label>Status</Label>
                <Select value={editStatus} onValueChange={setEditStatus}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="pending">Pendente</SelectItem>
                    <SelectItem value="contacted">Contatado</SelectItem>
                    <SelectItem value="approved">Aprovado</SelectItem>
                    <SelectItem value="rejected">Rejeitado</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Notas internas</Label>
                <Textarea
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  placeholder="Adicione observações sobre este lead..."
                  rows={3}
                />
              </div>

              <div className="flex justify-between gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={async () => {
                    if (!selectedEntry) return;
                    const lead = await createCrmLead.mutateAsync({
                      full_name: `${selectedEntry.first_name} ${selectedEntry.last_name}`.trim(),
                      company_name: selectedEntry.company_name || null,
                      phone_whatsapp: selectedEntry.whatsapp || null,
                      instagram_handle: selectedEntry.instagram || null,
                      notes: selectedEntry.message || null,
                      origin: 'waitlist' as const,
                      stage: 'novo' as const,
                    });
                    navigate(`/crm/${lead.id}`);
                  }}
                  disabled={createCrmLead.isPending}
                >
                  <Handshake className="h-4 w-4 mr-1" />
                  {createCrmLead.isPending ? "Enviando..." : "Enviar para CRM"}
                </Button>
                <div className="flex gap-2">
                  <Button variant="outline" onClick={() => setSelectedEntry(null)}>
                    Cancelar
                  </Button>
                  <Button onClick={handleSave} disabled={updateMutation.isPending}>
                    {updateMutation.isPending ? "Salvando..." : "Salvar"}
                  </Button>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
}
