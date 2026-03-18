import { useState, useEffect } from "react";
import { 
  Send, CheckCircle, AlertCircle, Loader2, Eye, EyeOff, RefreshCw, Save 
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useLanguage } from "@/contexts/LanguageContext";
import { getAdminSessionToken } from "@/lib/adminSession";

const useShareboostIntegrations = () => {
  return useQuery({
    queryKey: ["shareboost-integrations"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("shareboost_integrations")
        .select(`
          *,
          brand_clients(id, name)
        `);
      if (error) throw error;
      return data;
    },
  });
};

const useBrandClients = () => {
  return useQuery({
    queryKey: ["brand-clients-list"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("brand_clients")
        .select("id, name")
        .order("name");
      if (error) throw error;
      return data;
    },
  });
};

const useShareboostAccounts = (integrationId?: string) => {
  return useQuery({
    queryKey: ["shareboost-accounts", integrationId],
    queryFn: async () => {
      if (!integrationId) return [];
      const { data, error } = await supabase
        .from("shareboost_accounts")
        .select("*")
        .eq("integration_id", integrationId);
      if (error) throw error;
      return data;
    },
    enabled: !!integrationId,
  });
};

export function ShareboostIntegrationCard() {
  const { language } = useLanguage();
  const isPtBr = language === "pt-BR";
  const sessionToken = getAdminSessionToken();
  const queryClient = useQueryClient();

  const { data: integrations, isLoading } = useShareboostIntegrations();
  const { data: brandClients } = useBrandClients();

  const [selectedBrandClientId, setSelectedBrandClientId] = useState("");
  const [locationId, setLocationId] = useState("");
  const [accessToken, setAccessToken] = useState("");
  const [showToken, setShowToken] = useState(false);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [testStatus, setTestStatus] = useState<"idle" | "connected" | "error">("idle");
  const [expanded, setExpanded] = useState(false);

  // Auto-expand when no integrations are configured
  useEffect(() => {
    if (!isLoading && (!integrations || integrations.length === 0)) {
      setExpanded(true);
    }
  }, [isLoading, integrations]);

  // Find existing integration for selected brand
  const selectedIntegration = integrations?.find(
    (i: any) => i.brand_client_id === selectedBrandClientId
  );

  const { data: accounts } = useShareboostAccounts(selectedIntegration?.id);

  useEffect(() => {
    if (selectedIntegration) {
      setLocationId(selectedIntegration.location_id || "");
      setAccessToken(selectedIntegration.access_token || "");
    } else {
      setLocationId("");
      setAccessToken("");
    }
  }, [selectedIntegration]);

  const callManager = async (action: string, extra: Record<string, any> = {}) => {
    const { data, error } = await supabase.functions.invoke("shareboost-manager", {
      body: { action, ...extra },
      headers: { "x-session-token": sessionToken || "" },
    });
    if (error) throw error;
    return data;
  };

  const handleSave = async () => {
    if (!selectedBrandClientId || !locationId || !accessToken) {
      toast.error(isPtBr ? "Preencha todos os campos" : "Fill all fields");
      return;
    }
    setSaving(true);
    try {
      await callManager("save", {
        brandClientId: selectedBrandClientId,
        locationId,
        accessToken,
      });
      queryClient.invalidateQueries({ queryKey: ["shareboost-integrations"] });
      toast.success(isPtBr ? "Integração salva!" : "Integration saved!");
    } catch (err: any) {
      toast.error(err.message || "Error saving");
    } finally {
      setSaving(false);
    }
  };

  const handleTest = async () => {
    if (!selectedIntegration) {
      toast.error(isPtBr ? "Salve a integração primeiro" : "Save integration first");
      return;
    }
    setTesting(true);
    try {
      const result = await callManager("test", { integrationId: selectedIntegration.id });
      if (result.success) {
        setTestStatus("connected");
        toast.success(isPtBr ? `Conexão OK! ${result.count} conta(s) encontrada(s)` : `Connection OK! ${result.count} account(s) found`);
      } else {
        setTestStatus("error");
        toast.error(result.error || "Connection failed");
      }
    } catch (err: any) {
      setTestStatus("error");
      toast.error(err.message || "Test failed");
    } finally {
      setTesting(false);
    }
  };

  const handleSync = async () => {
    if (!selectedIntegration) return;
    setSyncing(true);
    try {
      const result = await callManager("sync", { integrationId: selectedIntegration.id });
      queryClient.invalidateQueries({ queryKey: ["shareboost-accounts"] });
      toast.success(isPtBr ? `${result.synced} conta(s) sincronizada(s)` : `${result.synced} account(s) synced`);
    } catch (err: any) {
      toast.error(err.message || "Sync failed");
    } finally {
      setSyncing(false);
    }
  };

  const configuredCount = integrations?.length || 0;

  return (
    <Collapsible open={expanded} onOpenChange={setExpanded}>
      <Card>
        <CollapsibleTrigger asChild>
          <CardHeader className="cursor-pointer hover:bg-muted/30 transition-colors pb-3">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-gradient-to-br from-blue-600 to-cyan-500">
                  <Send className="h-5 w-5 text-white" />
                </div>
                <div>
                  <CardTitle className="text-lg">Shareboost</CardTitle>
                  <CardDescription className="text-xs mt-1">
                    {isPtBr ? "Motor de publicação via LeadConnector" : "Publishing engine via LeadConnector"}
                  </CardDescription>
                </div>
              </div>
              <Badge variant="outline" className={
                testStatus === "connected"
                  ? "bg-green-500/10 text-green-600 border-green-500/30"
                  : testStatus === "error"
                  ? "bg-destructive/10 text-destructive border-destructive/30"
                  : configuredCount > 0
                  ? "bg-green-500/10 text-green-600 border-green-500/30"
                  : "bg-muted text-muted-foreground"
              }>
                {testStatus === "connected" && <CheckCircle className="h-3 w-3 mr-1" />}
                {testStatus === "error" && <AlertCircle className="h-3 w-3 mr-1" />}
                {testStatus === "idle" && configuredCount > 0 && <CheckCircle className="h-3 w-3 mr-1" />}
                {testStatus === "connected"
                  ? (isPtBr ? "Conectado" : "Connected")
                  : testStatus === "error"
                  ? (isPtBr ? "Erro de autenticação" : "Auth error")
                  : configuredCount > 0
                  ? `${configuredCount} ${isPtBr ? "configurado(s)" : "configured"}`
                  : (isPtBr ? "Não configurado" : "Not configured")
                }
              </Badge>
            </div>
          </CardHeader>
        </CollapsibleTrigger>

        <CollapsibleContent>
          <CardContent className="space-y-4 pt-0">
            {/* Brand Client selector */}
            <div className="space-y-2">
              <Label>{isPtBr ? "Cliente/Marca" : "Brand Client"}</Label>
              <Select value={selectedBrandClientId} onValueChange={setSelectedBrandClientId}>
                <SelectTrigger>
                  <SelectValue placeholder={isPtBr ? "Selecionar cliente..." : "Select client..."} />
                </SelectTrigger>
                <SelectContent>
                  {brandClients?.map((bc: any) => (
                    <SelectItem key={bc.id} value={bc.id}>{bc.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {selectedBrandClientId && (
              <>
                <div className="space-y-2">
                  <Label>Location ID</Label>
                  <Input
                    value={locationId}
                    onChange={(e) => setLocationId(e.target.value)}
                    placeholder="e.g. abc123XYZ"
                  />
                </div>

                <div className="space-y-2">
                  <Label>Access Token</Label>
                  <div className="flex gap-2">
                    <Input
                      type={showToken ? "text" : "password"}
                      value={accessToken}
                      onChange={(e) => setAccessToken(e.target.value)}
                      placeholder="Bearer token"
                      className="flex-1"
                    />
                    <Button variant="ghost" size="icon" onClick={() => setShowToken(!showToken)}>
                      {showToken ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </Button>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <Button onClick={handleSave} disabled={saving} size="sm" className="gap-1.5">
                    {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                    {isPtBr ? "Salvar" : "Save"}
                  </Button>
                  {selectedIntegration && (
                    <>
                      <Button onClick={handleTest} disabled={testing} variant="outline" size="sm" className="gap-1.5">
                        {testing ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle className="h-4 w-4" />}
                        {isPtBr ? "Testar Conexão" : "Test Connection"}
                      </Button>
                      <Button onClick={handleSync} disabled={syncing} variant="outline" size="sm" className="gap-1.5">
                        {syncing ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                        {isPtBr ? "Sincronizar Contas" : "Sync Accounts"}
                      </Button>
                    </>
                  )}
                </div>

                {/* Synced accounts list */}
                {accounts && accounts.length > 0 && (
                  <div className="space-y-2 mt-4">
                    <Label className="text-xs text-muted-foreground">
                      {isPtBr ? "Contas sincronizadas" : "Synced accounts"}
                    </Label>
                    <div className="space-y-1">
                      {accounts.map((acc: any) => (
                        <div key={acc.id} className="flex items-center justify-between p-2 bg-muted/30 rounded-lg text-sm">
                          <div className="flex items-center gap-2">
                            {acc.avatar_url && (
                              <img src={acc.avatar_url} alt="" className="h-6 w-6 rounded-full" />
                            )}
                            <span className="font-medium">{acc.display_name}</span>
                            <Badge variant="outline" className="text-xs">{acc.platform}</Badge>
                          </div>
                          <span className="text-xs text-muted-foreground font-mono">{acc.account_id.slice(0, 12)}...</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {selectedIntegration?.last_synced_at && (
                  <p className="text-xs text-muted-foreground">
                    {isPtBr ? "Última sincronização:" : "Last synced:"}{" "}
                    {new Date(selectedIntegration.last_synced_at).toLocaleString()}
                  </p>
                )}
              </>
            )}
          </CardContent>
        </CollapsibleContent>
      </Card>
    </Collapsible>
  );
}
