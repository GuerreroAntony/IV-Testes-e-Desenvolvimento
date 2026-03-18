import { useParams, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useBrandClientAuth } from "@/contexts/BrandClientAuthContext";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { InfluencerAvatar } from "@/components/ui/InfluencerAvatar";
import { ClientPortalHeader } from "@/components/client/ClientPortalHeader";
import { ArrowLeft, Eye, BookOpen, MessageSquare, Bot, Shield } from "lucide-react";

export default function ClientInfluencerBehavior() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { brandClient } = useBrandClientAuth();

  // Only show if influencer belongs to this brand client
  const { data: influencer, isLoading } = useQuery({
    queryKey: ["client-behavior-influencer", id, brandClient?.id],
    queryFn: async () => {
      if (!brandClient?.id || !id) return null;
      // Verify influencer is linked to this brand client via N:N
      const { data: link } = await supabase
        .from("influencer_clients")
        .select("influencer_id")
        .eq("client_id", brandClient.id)
        .eq("influencer_id", id)
        .maybeSingle();
      if (!link) return null;
      const { data } = await supabase
        .from("influencers")
        .select("id, name, handle, profile_photo_url, niche, language")
        .eq("id", id)
        .maybeSingle();
      return data;
    },
    enabled: !!brandClient?.id && !!id,
  });

  // Get brand guide applied
  const { data: brandGuide } = useQuery({
    queryKey: ["client-behavior-guide", id],
    queryFn: async () => {
      if (!id) return null;
      const { data: agent } = await (supabase as any)
        .from("influencer_agents")
        .select("active_brand_guide_id, mode, autonomy_level")
        .eq("influencer_id", id)
        .maybeSingle();

      if (!agent?.active_brand_guide_id) return { agent, guide: null };

      const { data: guide } = await supabase
        .from("brand_guides")
        .select("raw_text, tone_profile_json, version")
        .eq("id", agent.active_brand_guide_id)
        .maybeSingle();

      return { agent, guide };
    },
    enabled: !!id,
  });

  // Get simulated responses examples
  const { data: sampleDecisions } = useQuery({
    queryKey: ["client-behavior-decisions", id],
    queryFn: async () => {
      if (!id) return [];
      const { data } = await (supabase as any)
        .from("influencer_decision_logs")
        .select("decision, justification, suggested_action, metadata_json, created_at")
        .eq("influencer_id", id)
        .eq("simulated", true)
        .order("created_at", { ascending: false })
        .limit(5);
      return data || [];
    },
    enabled: !!id,
  });

  if (isLoading) {
    return (
      <main className="min-h-screen bg-background p-4">
        <Skeleton className="h-10 w-48 mb-4" />
        <Skeleton className="h-64 w-full" />
      </main>
    );
  }

  if (!influencer) {
    return (
      <main className="min-h-screen bg-background p-4">
        <Button variant="ghost" onClick={() => navigate("/client")}>
          <ArrowLeft className="h-4 w-4 mr-2" />
          Voltar
        </Button>
        <Card className="mt-4">
          <CardContent className="py-12 text-center text-muted-foreground">
            <Eye className="h-10 w-10 mx-auto mb-3 opacity-30" />
            <p>Influenciador não encontrado ou não associado ao seu perfil.</p>
          </CardContent>
        </Card>
      </main>
    );
  }

  const agent = brandGuide?.agent;
  const guide = brandGuide?.guide;
  const tone = guide?.tone_profile_json as any;

  return (
    <main className="min-h-screen bg-background">
      <ClientPortalHeader />

      <div className="max-w-4xl mx-auto px-4 py-6 space-y-6">
        {/* Profile */}
        <div className="flex items-center gap-4">
          <InfluencerAvatar photoUrl={influencer.profile_photo_url} name={influencer.name} size="lg" />
          <div>
            <h1 className="text-xl font-bold">Comportamento de {influencer.name}</h1>
            <p className="text-sm text-muted-foreground">
              @{influencer.handle} • {influencer.niche}
            </p>
          </div>
        </div>

        {/* Brand Guide Applied */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <BookOpen className="h-4 w-4" />
              Brand Guide Aplicado
            </CardTitle>
            <CardDescription className="text-xs">
              Regras e tom de comunicação que o influenciador segue.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {agent?.mode === "assigned" && guide ? (
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <Badge variant="default">Assigned</Badge>
                  <Badge variant="outline">v{guide.version}</Badge>
                  <Badge variant="outline">Autonomia: {agent.autonomy_level}%</Badge>
                </div>

                {tone && (
                  <div className="grid grid-cols-2 gap-3">
                    {Object.entries(tone).map(([key, value]) => (
                      <div key={key} className="p-3 rounded-lg bg-muted/50">
                        <p className="text-xs font-medium text-muted-foreground capitalize">{key.replace(/_/g, " ")}</p>
                        <p className="text-sm font-medium mt-0.5">{String(value)}</p>
                      </div>
                    ))}
                  </div>
                )}

                {guide.raw_text && (
                  <div className="p-3 rounded-lg bg-muted/30 border">
                    <p className="text-xs font-medium text-muted-foreground mb-1">Texto do Guide</p>
                    <p className="text-sm whitespace-pre-wrap line-clamp-6">{guide.raw_text}</p>
                  </div>
                )}
              </div>
            ) : (
              <div className="text-center py-6 text-muted-foreground">
                <Shield className="h-8 w-8 mx-auto mb-2 opacity-30" />
                <p className="text-sm">Nenhum Brand Guide ativo para este influenciador.</p>
                <p className="text-xs mt-1">O influenciador opera em modo livre.</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Example Responses */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <MessageSquare className="h-4 w-4" />
              Exemplos de Respostas Simuladas
            </CardTitle>
            <CardDescription className="text-xs">
              Como o influenciador se comportaria em diferentes situações.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {!sampleDecisions || sampleDecisions.length === 0 ? (
              <div className="text-center py-6 text-muted-foreground">
                <Bot className="h-8 w-8 mx-auto mb-2 opacity-30" />
                <p className="text-sm">Nenhuma simulação disponível ainda.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {sampleDecisions.map((d: any, i: number) => (
                  <div key={i} className="p-3 rounded-lg border bg-card space-y-1">
                    <div className="flex items-center gap-2">
                      <Bot className="h-4 w-4 text-primary" />
                      <p className="font-medium text-sm">{d.decision}</p>
                    </div>
                    {d.justification && (
                      <p className="text-xs text-muted-foreground ml-6">{d.justification}</p>
                    )}
                    {d.suggested_action && (
                      <p className="text-xs bg-primary/5 p-2 rounded ml-6 mt-1">{d.suggested_action}</p>
                    )}
                    {d.metadata_json?.mood && (
                      <Badge variant="outline" className="text-[10px] ml-6">
                        Mood: {d.metadata_json.mood}
                      </Badge>
                    )}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
