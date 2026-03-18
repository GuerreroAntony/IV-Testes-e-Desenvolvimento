import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useInfluencerAgent, useUpsertAgent } from "@/hooks/useInfluencerAgent";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Shield, Sparkles, Loader2, Bot, Zap, Pause, AlertTriangle } from "lucide-react";

interface Props {
  influencerId: string;
}

const STATUS_OPTIONS = [
  { value: "inactive", label: "Inativo", icon: Pause, color: "text-muted-foreground" },
  { value: "active", label: "Ativo", icon: Zap, color: "text-green-500" },
  { value: "paused", label: "Pausado", icon: Pause, color: "text-yellow-500" },
  { value: "error", label: "Erro", icon: AlertTriangle, color: "text-destructive" },
];

export function AgentConfigPanel({ influencerId }: Props) {
  const { data: agent, isLoading } = useInfluencerAgent(influencerId);
  const upsert = useUpsertAgent();

  const [status, setStatus] = useState("inactive");
  const [mode, setMode] = useState<"free" | "assigned">("free");
  const [autonomy, setAutonomy] = useState(50);
  const [brandClientId, setBrandClientId] = useState("");
  const [brandGuideId, setBrandGuideId] = useState("");

  const { data: brandClients } = useQuery({
    queryKey: ["agent-brand-clients"],
    queryFn: async () => {
      const { data } = await supabase
        .from("brand_clients")
        .select("id, name")
        .eq("status", "active")
        .order("name");
      return data || [];
    },
  });

  const { data: brandGuides } = useQuery({
    queryKey: ["agent-brand-guides", brandClientId],
    queryFn: async () => {
      if (!brandClientId) return [];
      const { data } = await supabase
        .from("brand_guides")
        .select("id, version, status")
        .eq("brand_client_id", brandClientId)
        .eq("status", "active")
        .order("version", { ascending: false });
      return data || [];
    },
    enabled: !!brandClientId,
  });

  useEffect(() => {
    if (agent) {
      setStatus(agent.status);
      setMode(agent.mode as "free" | "assigned");
      setAutonomy(agent.autonomy_level);
      setBrandClientId(agent.brand_client_id || "");
      setBrandGuideId(agent.active_brand_guide_id || "");
    } else {
      setStatus("inactive");
      setMode("free");
      setAutonomy(50);
      setBrandClientId("");
      setBrandGuideId("");
    }
  }, [agent]);

  const handleSave = () => {
    upsert.mutate({
      influencer_id: influencerId,
      status,
      autonomy_level: autonomy,
      mode,
      brand_client_id: brandClientId || null,
      active_brand_guide_id: brandGuideId || null,
    });
  };

  const autonomyLabel = autonomy <= 25 ? "Conservador" : autonomy <= 50 ? "Moderado" : autonomy <= 75 ? "Ousado" : "Autônomo";

  const statusInfo = STATUS_OPTIONS.find(s => s.value === status) || STATUS_OPTIONS[0];

  if (isLoading) return <Skeleton className="h-64 w-full" />;

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <Bot className="h-4 w-4" />
          Configuração do Agente
        </CardTitle>
        <CardDescription className="text-xs">
          Controle o comportamento e modo de operação.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        {/* Status */}
        <div className="space-y-2">
          <Label className="text-xs">Status do Agente</Label>
          <Select value={status} onValueChange={setStatus}>
            <SelectTrigger className="h-9">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {STATUS_OPTIONS.map(s => (
                <SelectItem key={s.value} value={s.value}>
                  <span className="flex items-center gap-2">
                    <s.icon className={`h-3.5 w-3.5 ${s.color}`} />
                    {s.label}
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Mode */}
        <div className="space-y-2">
          <Label className="text-xs">Modo</Label>
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => setMode("free")}
              className={`p-3 rounded-lg border-2 text-left transition-all text-xs ${
                mode === "free" ? "border-primary bg-primary/5" : "border-border hover:border-primary/30"
              }`}
            >
              <Sparkles className="h-4 w-4 mb-1 text-primary" />
              <p className="font-medium">Free</p>
              <p className="text-muted-foreground text-[10px]">Persona + Nicho</p>
            </button>
            <button
              onClick={() => setMode("assigned")}
              className={`p-3 rounded-lg border-2 text-left transition-all text-xs ${
                mode === "assigned" ? "border-primary bg-primary/5" : "border-border hover:border-primary/30"
              }`}
            >
              <Shield className="h-4 w-4 mb-1 text-primary" />
              <p className="font-medium">Assigned</p>
              <p className="text-muted-foreground text-[10px]">Brand Guide</p>
            </button>
          </div>
        </div>

        {/* Brand assignment */}
        {mode === "assigned" && (
          <div className="space-y-3 p-3 bg-muted/50 rounded-lg">
            <div className="space-y-1.5">
              <Label className="text-xs">Cliente / Marca</Label>
              <Select value={brandClientId} onValueChange={setBrandClientId}>
                <SelectTrigger className="h-9">
                  <SelectValue placeholder="Selecionar..." />
                </SelectTrigger>
                <SelectContent>
                  {brandClients?.map(bc => (
                    <SelectItem key={bc.id} value={bc.id}>{bc.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {brandClientId && (
              <div className="space-y-1.5">
                <Label className="text-xs">Brand Guide</Label>
                {brandGuides && brandGuides.length > 0 ? (
                  <Select value={brandGuideId} onValueChange={setBrandGuideId}>
                    <SelectTrigger className="h-9">
                      <SelectValue placeholder="Selecionar..." />
                    </SelectTrigger>
                    <SelectContent>
                      {brandGuides.map(bg => (
                        <SelectItem key={bg.id} value={bg.id}>v{bg.version}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : (
                  <p className="text-xs text-muted-foreground">Nenhum guide ativo.</p>
                )}
              </div>
            )}
          </div>
        )}

        {/* Autonomy */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label className="text-xs">Autonomia</Label>
            <Badge variant="outline" className="text-[10px]">{autonomy}% — {autonomyLabel}</Badge>
          </div>
          <Slider value={[autonomy]} onValueChange={([v]) => setAutonomy(v)} max={100} step={5} />
        </div>

        <Button onClick={handleSave} disabled={upsert.isPending} size="sm" className="w-full">
          {upsert.isPending && <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />}
          Salvar Agente
        </Button>
      </CardContent>
    </Card>
  );
}
