import { useState, useEffect, useCallback } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { InfluencerAvatar } from "@/components/ui/InfluencerAvatar";
import { displayHandle } from "@/lib/handleUtils";
import { AgentConfigPanel } from "@/components/influencer-life/AgentConfigPanel";
import { MemoryShortTab } from "@/components/influencer-life/MemoryShortTab";
import { MemoryLongTab } from "@/components/influencer-life/MemoryLongTab";
import { DecisionLogsTab } from "@/components/influencer-life/DecisionLogsTab";
import { ChannelInboxTab } from "@/components/influencer-life/ChannelInboxTab";
import { DailyTasksList } from "@/components/influencer-life/DailyTasksList";
import { AutomationFlowVisual } from "@/components/influencer-life/AutomationFlowVisual";
import {
  useAdminFeatureFlags,
  useToggleAdminFlag,
  useInfluencerAgent,
} from "@/hooks/useInfluencerAgent";
import { toast } from "sonner";
import {
  Heart,
  Bot,
  Brain,
  ScrollText,
  MessageSquare,
  ListChecks,
  Shield,
  Settings,
  Zap,
  Pause,
  Info,
  ShieldCheck,
  Sparkles,
  Workflow,
} from "lucide-react";

// ─── Status config ──────────────────────────────────────────────
const AGENT_STATUS_CONFIG: Record<
  string,
  { label: string; variant: "default" | "secondary" | "destructive" | "outline"; icon: typeof Zap }
> = {
  active: { label: "Ativo", variant: "default", icon: Zap },
  inactive: { label: "Inativo", variant: "secondary", icon: Pause },
  dormant: { label: "Dormant", variant: "outline", icon: Pause },
  paused: { label: "Pausado", variant: "outline", icon: Pause },
  error: { label: "Erro", variant: "destructive", icon: Pause },
};

// ─── Flag display config ────────────────────────────────────────
const FLAG_DISPLAY: Record<string, { label: string; description: string }> = {
  feature_influencer_agents: {
    label: "Agentes de Influenciadores",
    description: "Habilita criação de agentes e geração de tarefas diárias",
  },
  feature_influencer_simulation: {
    label: "Motor de Decisão",
    description: "Permite simular decisões com IA para os agentes",
  },
  feature_influencer_channels: {
    label: "Canais Simulados",
    description: "WhatsApp e Instagram simulados para demo",
  },
};

export default function InfluencerLifePage() {
  const [selectedId, setSelectedId] = useState<string>("");
  const queryClient = useQueryClient();

  // ── Fetch influencers ─────────────────────────────────────────
  const { data: influencers, isLoading: loadingInf } = useQuery({
    queryKey: ["admin-life-influencers"],
    queryFn: async () => {
      const { data } = await supabase
        .from("influencers")
        .select("id, name, handle, profile_photo_url, niche, brand_client_id, status")
        .is("deleted_at", null)
        .order("name");
      return data || [];
    },
  });

  // ── Admin feature flags ───────────────────────────────────────
  const { data: flags, isLoading: loadingFlags } = useAdminFeatureFlags();
  const toggleFlag = useToggleAdminFlag();

  // ── Agent for selected influencer ─────────────────────────────
  const { data: selectedAgent, isLoading: loadingAgent } = useInfluencerAgent(selectedId || undefined);

  // ── All agents for list badges ────────────────────────────────
  const { data: allAgents } = useQuery({
    queryKey: ["admin-all-agents"],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("influencer_agents")
        .select("influencer_id, status, mode");
      if (error) throw error;
      return (data || []) as Array<{ influencer_id: string; status: string; mode: string }>;
    },
  });

  const agentMap = new Map(allAgents?.map((a) => [a.influencer_id, a]) || []);

  // ── Resolve flags ─────────────────────────────────────────────
  const getFlag = (key: string) => flags?.find((f) => f.flag_key === key);
  const agentsEnabled = getFlag("feature_influencer_agents")?.enabled ?? false;
  const simulationEnabled = getFlag("feature_influencer_simulation")?.enabled ?? false;
  const channelsEnabled = getFlag("feature_influencer_channels")?.enabled ?? false;

  // ── Auto-bootstrap agent on select ────────────────────────────
  const [bootstrapping, setBootstrapping] = useState(false);
  const [justBootstrapped, setJustBootstrapped] = useState(false);

  const bootstrapAgent = useCallback(
    async (influencerId: string) => {
      setBootstrapping(true);
      setJustBootstrapped(false);
      try {
        // Check if agent already exists
        const { data: existing } = await (supabase as any)
          .from("influencer_agents")
          .select("id")
          .eq("influencer_id", influencerId)
          .maybeSingle();

        if (!existing) {
          const { error } = await (supabase as any)
            .from("influencer_agents")
            .insert({
              influencer_id: influencerId,
              status: "dormant",
              autonomy_level: 30,
              mode: "free",
            });
          if (error) throw error;

          // Invalidate queries so UI reflects new agent
          queryClient.invalidateQueries({ queryKey: ["influencer-agent", influencerId] });
          queryClient.invalidateQueries({ queryKey: ["admin-all-agents"] });
          setJustBootstrapped(true);
          toast.success("Agente criado automaticamente!");
        }
      } catch (e: any) {
        console.error("Bootstrap agent error:", e);
        toast.error(`Erro ao criar agente: ${e.message}`);
      } finally {
        setBootstrapping(false);
      }
    },
    [queryClient]
  );

  useEffect(() => {
    if (selectedId && !loadingAgent && selectedAgent === null && !bootstrapping) {
      bootstrapAgent(selectedId);
    }
    if (selectedId && selectedAgent) {
      setJustBootstrapped(false);
    }
  }, [selectedId, selectedAgent, loadingAgent, bootstrapAgent, bootstrapping]);

  // ── Loading state ─────────────────────────────────────────────
  if (loadingInf) {
    return (
      <DashboardLayout>
        <div className="space-y-6">
          <Skeleton className="h-10 w-64" />
          <Skeleton className="h-96 w-full" />
        </div>
      </DashboardLayout>
    );
  }

  const selectedInf = influencers?.find((i) => i.id === selectedId);

  return (
    <DashboardLayout>
    <div className="space-y-4">
      {/* ── Simulation Banner ──────────────────────────────────── */}
      <div className="flex items-center gap-3 px-4 py-3 rounded-lg border border-primary/30 bg-primary/5">
        <ShieldCheck className="h-5 w-5 text-primary shrink-0" />
        <div className="flex-1">
          <p className="text-sm font-medium text-foreground">
            Módulo em modo SIMULADO
          </p>
        </div>
        <Badge variant="outline" className="shrink-0 text-[10px] border-primary/40 text-primary">
          SEGURO
        </Badge>
      </div>

      {/* ── Header ─────────────────────────────────────────────── */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold flex items-center gap-2">
            <Heart className="h-5 w-5 text-primary" />
            Central da Vida do Influencer
          </h1>
          <p className="text-sm text-muted-foreground">
            Gerencie agentes, memória, decisões e canais simulados.
          </p>
        </div>
      </div>

      {/* ── Interactive Feature Flags ──────────────────────────── */}
      <Card>
        <CardHeader className="py-3">
          <CardTitle className="text-sm flex items-center gap-2">
            <Settings className="h-4 w-4" />
            Feature Flags (Admin)
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {["feature_influencer_agents", "feature_influencer_simulation", "feature_influencer_channels"].map(
              (flagKey) => {
                const flag = getFlag(flagKey);
                const display = FLAG_DISPLAY[flagKey];
                const isOn = flag?.enabled ?? false;
                const isToggling = toggleFlag.isPending;

                return (
                  <div
                    key={flagKey}
                    className={`p-3 rounded-lg border-2 transition-all ${
                      isOn
                        ? "border-primary/40 bg-primary/5"
                        : "border-border bg-muted/30"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <Label className="text-xs font-medium cursor-pointer">
                        {display?.label || flagKey}
                      </Label>
                      <Switch
                        checked={isOn}
                        disabled={!flag || isToggling}
                        onCheckedChange={(enabled) => {
                          if (flag) toggleFlag.mutate({ id: flag.id, enabled });
                        }}
                      />
                    </div>
                    <p className="text-[10px] text-muted-foreground leading-tight">
                      {display?.description}
                    </p>
                    <Badge
                      variant={isOn ? "default" : "secondary"}
                      className="mt-2 text-[10px]"
                    >
                      {isOn ? "✓ Ativado" : "Desativado (modo seguro)"}
                    </Badge>
                  </div>
                );
              }
            )}
          </div>
        </CardContent>
      </Card>

      {/* ── Main Layout ────────────────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* ── Influencer List ──────────────────────────────────── */}
        <div className="lg:col-span-4 xl:col-span-3 space-y-2">
          <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide px-1">
            Influenciadores ({influencers?.length || 0})
          </h2>
          <div className="space-y-1 max-h-[calc(100vh-380px)] overflow-y-auto">
            {influencers?.map((inf) => {
              const ag = agentMap.get(inf.id);
              const stCfg = ag
                ? AGENT_STATUS_CONFIG[ag.status] || AGENT_STATUS_CONFIG.inactive
                : null;
              return (
                <button
                  key={inf.id}
                  onClick={() => setSelectedId(inf.id)}
                  className={`w-full flex items-center gap-3 p-3 rounded-lg text-left transition-all ${
                    selectedId === inf.id
                      ? "bg-primary/10 border-2 border-primary"
                      : "border-2 border-transparent hover:bg-muted/50"
                  }`}
                >
                  <InfluencerAvatar photoUrl={inf.profile_photo_url} name={inf.name} size="sm" />
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-sm truncate">{inf.name}</p>
                    <p className="text-xs text-muted-foreground truncate">
                      {displayHandle(inf.handle)} • {inf.niche || "—"}
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    {stCfg ? (
                      <Badge variant={stCfg.variant} className="text-[10px]">
                        {stCfg.label}
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="text-[10px]">
                        Sem agente
                      </Badge>
                    )}
                    {ag?.mode === "assigned" && (
                      <Badge variant="outline" className="text-[10px]">
                        <Shield className="h-2.5 w-2.5 mr-0.5" />
                        B2B
                      </Badge>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* ── Detail Panel ─────────────────────────────────────── */}
        <div className="lg:col-span-8 xl:col-span-9 space-y-4">
          {!selectedId ? (
            <Card>
              <CardContent className="py-16 text-center text-muted-foreground">
                <Bot className="h-12 w-12 mx-auto mb-3 opacity-30" />
                <p className="font-medium">Selecione um influenciador</p>
                <p className="text-sm mt-1">
                  Escolha um influenciador à esquerda para gerenciar seu agente.
                </p>
              </CardContent>
            </Card>
          ) : (
            <>
              {/* ── Bootstrap banner ─────────────────────────────── */}
              {bootstrapping && (
                <div className="flex items-center gap-2 px-4 py-2.5 rounded-lg border bg-muted/50 animate-pulse">
                  <Sparkles className="h-4 w-4 text-primary" />
                  <p className="text-sm text-muted-foreground">Criando agente automaticamente...</p>
                </div>
              )}
              {justBootstrapped && (
                <div className="flex items-center gap-2 px-4 py-2.5 rounded-lg border border-primary/30 bg-primary/5">
                  <Sparkles className="h-4 w-4 text-primary" />
                  <p className="text-sm font-medium text-primary">
                    Agente criado com sucesso! Status: dormant • Autonomia: 30%
                  </p>
                </div>
              )}

              {/* ── Selected influencer header ───────────────────── */}
              {selectedInf && (
                <Card className="bg-gradient-to-r from-primary/5 to-transparent">
                  <CardContent className="py-3 flex items-center gap-4">
                    <InfluencerAvatar
                      photoUrl={selectedInf.profile_photo_url}
                      name={selectedInf.name}
                      size="lg"
                    />
                    <div>
                      <h2 className="font-bold text-lg">{selectedInf.name}</h2>
                      <p className="text-sm text-muted-foreground">
                        {displayHandle(selectedInf.handle)} • {selectedInf.niche}
                      </p>
                    </div>
                    {selectedAgent && (
                      <div className="ml-auto flex items-center gap-2">
                        <Badge
                          variant={
                            AGENT_STATUS_CONFIG[selectedAgent.status]?.variant || "secondary"
                          }
                        >
                          {AGENT_STATUS_CONFIG[selectedAgent.status]?.label ||
                            selectedAgent.status}
                        </Badge>
                        <Badge variant="outline">{selectedAgent.mode}</Badge>
                        <Badge variant="outline">{selectedAgent.autonomy_level}%</Badge>
                      </div>
                    )}
                  </CardContent>
                </Card>
              )}

              <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
                {/* ── Agent Config (sidebar) ─────────────────────── */}
                <div className="xl:col-span-1">
                  {agentsEnabled ? (
                    <AgentConfigPanel influencerId={selectedId} />
                  ) : (
                    <Card>
                      <CardContent className="py-8 text-center text-muted-foreground">
                        <Shield className="h-8 w-8 mx-auto mb-2 opacity-30" />
                        <p className="text-sm font-medium">Agentes desativados</p>
                        <p className="text-xs mt-1">
                          Ative "Agentes de Influenciadores" acima para configurar.
                        </p>
                      </CardContent>
                    </Card>
                  )}
                </div>

                {/* ── Tabs ───────────────────────────────────────── */}
                <div className="xl:col-span-2">
                  <Card>
                    <CardContent className="pt-4">
                      <Tabs defaultValue="tasks">
                        <TabsList className="w-full grid grid-cols-6 h-9">
                          <TabsTrigger value="tasks" className="text-xs gap-1">
                            <ListChecks className="h-3.5 w-3.5" />
                            <span className="hidden sm:inline">Tarefas</span>
                          </TabsTrigger>
                          <TabsTrigger value="short" className="text-xs gap-1">
                            <Brain className="h-3.5 w-3.5" />
                            <span className="hidden sm:inline">Mem. Curta</span>
                          </TabsTrigger>
                          <TabsTrigger value="long" className="text-xs gap-1">
                            <Brain className="h-3.5 w-3.5" />
                            <span className="hidden sm:inline">Mem. Longa</span>
                          </TabsTrigger>
                          <TabsTrigger value="decisions" className="text-xs gap-1">
                            <ScrollText className="h-3.5 w-3.5" />
                            <span className="hidden sm:inline">Decisões</span>
                          </TabsTrigger>
                          <TabsTrigger value="channels" className="text-xs gap-1">
                            <MessageSquare className="h-3.5 w-3.5" />
                            <span className="hidden sm:inline">Canais</span>
                          </TabsTrigger>
                          <TabsTrigger value="automations" className="text-xs gap-1">
                            <Workflow className="h-3.5 w-3.5" />
                            <span className="hidden sm:inline">Automações</span>
                          </TabsTrigger>
                        </TabsList>

                        {/* ── Tasks Tab ─────────────────────────── */}
                        <TabsContent value="tasks" className="mt-3">
                          {agentsEnabled ? (
                            <DailyTasksList influencerId={selectedId} />
                          ) : (
                            <BlockingState
                              icon={ListChecks}
                              title="Geração de tarefas desativada"
                              description="Ative 'Agentes de Influenciadores' acima para gerar tarefas diárias."
                            />
                          )}
                        </TabsContent>

                        {/* ── Short Memory Tab ─────────────────── */}
                        <TabsContent value="short" className="mt-3">
                          <MemoryShortTab influencerId={selectedId} />
                        </TabsContent>

                        {/* ── Long Memory Tab ──────────────────── */}
                        <TabsContent value="long" className="mt-3">
                          <MemoryLongTab influencerId={selectedId} />
                        </TabsContent>

                        {/* ── Decisions Tab ─────────────────────── */}
                        <TabsContent value="decisions" className="mt-3">
                          {simulationEnabled ? (
                            <DecisionLogsTab influencerId={selectedId} />
                          ) : (
                            <BlockingState
                              icon={ScrollText}
                              title="Motor de decisão desativado"
                              description="Ative 'Motor de Decisão' acima para simular decisões com IA."
                            />
                          )}
                        </TabsContent>

                        {/* ── Channels Tab ──────────────────────── */}
                        <TabsContent value="channels" className="mt-3">
                          {channelsEnabled ? (
                            <ChannelInboxTab influencerId={selectedId} />
                          ) : (
                            <BlockingState
                              icon={MessageSquare}
                              title="Canais simulados desativados"
                              description="Ative 'Canais Simulados' acima para testar WhatsApp e Instagram."
                            />
                          )}
                        </TabsContent>

                        {/* ── Automations Tab ───────────────────── */}
                        <TabsContent value="automations" className="mt-3">
                          <AutomationFlowVisual />
                        </TabsContent>
                      </Tabs>
                    </CardContent>
                  </Card>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
    </DashboardLayout>
  );
}

// ─── Blocking State Component ───────────────────────────────────
function BlockingState({
  icon: Icon,
  title,
  description,
}: {
  icon: typeof Info;
  title: string;
  description: string;
}) {
  return (
    <div className="py-10 text-center text-muted-foreground">
      <div className="inline-flex items-center justify-center h-12 w-12 rounded-full bg-muted/50 mb-3">
        <Icon className="h-6 w-6 opacity-40" />
      </div>
      <p className="text-sm font-medium">{title}</p>
      <p className="text-xs mt-1.5 max-w-sm mx-auto">{description}</p>
      <Badge variant="secondary" className="mt-3 text-[10px]">
        Desativado (modo seguro)
      </Badge>
    </div>
  );
}
