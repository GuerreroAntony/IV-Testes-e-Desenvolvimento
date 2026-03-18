import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Plus,
  Building2,
  Search,
  Calendar,
  User,
  Mail,
  MoreHorizontal,
  TestTube,
  Copy,
  Check,
  Loader2,
} from "lucide-react";
import {
  useBrandClients,
  calculateDaysRemaining,
} from "@/hooks/useBrandClients";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { InfluencerAvatar } from "@/components/ui/InfluencerAvatar";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { getAdminSessionToken } from "@/lib/adminSession";

const statusColors: Record<string, string> = {
  active: "bg-green-100 text-green-800",
  past_due: "bg-yellow-100 text-yellow-800",
  suspended: "bg-red-100 text-red-800",
  grace: "bg-orange-100 text-orange-800",
};

const statusLabels: Record<string, string> = {
  active: "Ativo",
  past_due: "Em Atraso",
  suspended: "Suspenso",
  grace: "Carência",
};

interface ClientListTabProps {
  onSelectClient: (clientId: string) => void;
}

export function ClientListTab({ onSelectClient }: ClientListTabProps) {
  const navigate = useNavigate();
  const { data: clients, isLoading, refetch } = useBrandClients();
  const [search, setSearch] = useState("");

  // Test client state
  const [isCreatingTest, setIsCreatingTest] = useState(false);
  const [showTestCredentials, setShowTestCredentials] = useState(false);
  const [testCredentials, setTestCredentials] = useState<{ email: string; password: string } | null>(null);
  const [copied, setCopied] = useState(false);

  const filteredClients = clients?.filter(
    (client) =>
      client.name.toLowerCase().includes(search.toLowerCase()) ||
      client.contact_email.toLowerCase().includes(search.toLowerCase())
  );

  const handleCreateTestClient = async () => {
    setIsCreatingTest(true);
    try {
      const sessionToken = getAdminSessionToken();
      if (!sessionToken) {
        toast.error("Sessão admin não encontrada");
        return;
      }

      const { data, error } = await supabase.functions.invoke("seed-test-brand-client", {
        body: { sessionToken },
      });

      if (error) {
        toast.error(`Erro: ${error.message}`);
        return;
      }

      if (data?.error) {
        toast.error(`Erro: ${data.error}`);
        return;
      }

      setTestCredentials({ email: data.email, password: data.password });
      setShowTestCredentials(true);
      toast.success(data.message || "Cliente de teste criado!");
      refetch();
    } catch (err: any) {
      toast.error(`Erro: ${err.message || "Erro desconhecido"}`);
    } finally {
      setIsCreatingTest(false);
    }
  };

  const handleCopyCredentials = async () => {
    if (!testCredentials) return;
    const text = `Email: ${testCredentials.email}\nSenha: ${testCredentials.password}`;
    await navigator.clipboard.writeText(text);
    setCopied(true);
    toast.success("Credenciais copiadas!");
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-6">
      {/* Actions */}
      <div className="flex items-center justify-between gap-4">
        <div className="relative max-w-sm flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Buscar por nome ou email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10"
          />
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={handleCreateTestClient} disabled={isCreatingTest}>
            {isCreatingTest ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <TestTube className="h-4 w-4 mr-2" />
            )}
            Cliente Teste
          </Button>
          <Button onClick={() => navigate("/brand-clients/new")}>
            <Plus className="h-4 w-4 mr-2" />
            Novo Cliente
          </Button>
        </div>
      </div>

      {/* Clients List */}
      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <Card key={i}>
              <CardHeader>
                <Skeleton className="h-6 w-3/4" />
                <Skeleton className="h-4 w-1/2" />
              </CardHeader>
              <CardContent>
                <Skeleton className="h-20 w-full" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : filteredClients?.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <Building2 className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-medium mb-2">Nenhum cliente encontrado</h3>
            <p className="text-muted-foreground text-center mb-4">
              {search ? "Nenhum resultado para sua busca." : "Comece adicionando seu primeiro cliente B2B."}
            </p>
            {!search && (
              <Button onClick={() => navigate("/brand-clients/new")}>
                <Plus className="h-4 w-4 mr-2" />
                Adicionar Cliente
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filteredClients?.map((client) => {
            const daysRemaining = client.subscription?.cycle_end
              ? calculateDaysRemaining(client.subscription.cycle_end)
              : null;

            return (
              <Card
                key={client.id}
                className="hover:shadow-md transition-shadow cursor-pointer"
                onClick={() => navigate(`/brand-clients/${client.id}`)}
              >
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3 flex-1 min-w-0">
                      {(client as any).logo_url ? (
                        <img
                          src={(client as any).logo_url}
                          alt={client.name}
                          className="h-10 w-10 object-contain rounded-lg border bg-white p-1 flex-shrink-0"
                        />
                      ) : (
                        <div className="h-10 w-10 rounded-lg border bg-muted flex items-center justify-center flex-shrink-0">
                          <Building2 className="h-5 w-5 text-muted-foreground" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <CardTitle className="text-lg truncate">{client.name}</CardTitle>
                        <CardDescription className="flex items-center gap-1 mt-1">
                          <Mail className="h-3 w-3" />
                          {client.contact_email}
                        </CardDescription>
                      </div>
                    </div>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                        <Button variant="ghost" size="icon" className="h-8 w-8">
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem
                          onClick={(e) => {
                            e.stopPropagation();
                            navigate(`/brand-clients/${client.id}`);
                          }}
                        >
                          Ver Detalhes
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={(e) => {
                            e.stopPropagation();
                            navigate(`/brand-clients/${client.id}/edit`);
                          }}
                        >
                          Editar
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Badge className={statusColors[client.status] || ""}>
                      {statusLabels[client.status] || client.status}
                    </Badge>
                    {client.subscription?.brand_plans && (
                      <Badge variant="outline">{client.subscription.brand_plans.name}</Badge>
                    )}
                  </div>

                  {daysRemaining !== null && (
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Calendar className="h-4 w-4" />
                      <span>{daysRemaining > 0 ? `${daysRemaining} dias restantes` : "Ciclo expirado"}</span>
                    </div>
                  )}

                  {client.influencers && client.influencers.length > 0 ? (
                    <div className="flex items-center gap-2 pt-2 border-t">
                      <div className="flex -space-x-2">
                        {client.influencers.slice(0, 3).map((inf, idx) => (
                          <InfluencerAvatar
                            key={inf.id}
                            photoUrl={inf.profile_photo_url}
                            name={inf.name}
                            size="sm"
                            className="ring-2 ring-background"
                          />
                        ))}
                        {client.influencers.length > 3 && (
                          <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center text-xs font-medium ring-2 ring-background">
                            +{client.influencers.length - 3}
                          </div>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        {client.influencers.length === 1 ? (
                          <>
                            <p className="text-sm font-medium truncate">{client.influencers[0].name}</p>
                            <p className="text-xs text-muted-foreground">@{client.influencers[0].handle}</p>
                          </>
                        ) : (
                          <p className="text-sm font-medium">{client.influencers.length} influenciadores</p>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 pt-2 border-t text-muted-foreground">
                      <User className="h-4 w-4" />
                      <span className="text-sm">Nenhum influenciador vinculado</span>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Test Credentials Modal */}
      <Dialog open={showTestCredentials} onOpenChange={setShowTestCredentials}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <TestTube className="h-5 w-5 text-primary" />
              Cliente de Teste
            </DialogTitle>
            <DialogDescription>
              Use estas credenciais para testar o portal do cliente.
            </DialogDescription>
          </DialogHeader>

          {testCredentials && (
            <div className="space-y-4">
              <div className="p-4 bg-muted rounded-lg space-y-3">
                <div>
                  <Label className="text-xs text-muted-foreground">Email</Label>
                  <p className="font-mono text-sm">{testCredentials.email}</p>
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground">Senha</Label>
                  <p className="font-mono text-sm">{testCredentials.password}</p>
                </div>
              </div>

              <div className="p-3 bg-muted border rounded-lg text-sm text-muted-foreground">
                💡 Acesse <strong>/client/login</strong> com estas credenciais.
              </div>

              <div className="flex gap-2">
                <Button variant="outline" className="flex-1" onClick={handleCopyCredentials}>
                  {copied ? <Check className="h-4 w-4 mr-2" /> : <Copy className="h-4 w-4 mr-2" />}
                  {copied ? "Copiado!" : "Copiar"}
                </Button>
                <Button className="flex-1" onClick={() => setShowTestCredentials(false)}>
                  Fechar
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
