import { useParams, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCreatorAuth } from "@/contexts/CreatorAuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { InfluencerAvatar } from "@/components/ui/InfluencerAvatar";
import { DailyTasksList } from "@/components/influencer-life/DailyTasksList";
import { useDecisionLogs } from "@/hooks/useInfluencerAgent";
import { ArrowLeft, Heart, Bot, Clock, CheckCircle2, AlertTriangle } from "lucide-react";
import { format } from "date-fns";

export default function CreatorInfluencerLife() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useCreatorAuth();

  const { data: influencer, isLoading } = useQuery({
    queryKey: ["creator-life-influencer", id, user?.id],
    queryFn: async () => {
      if (!user || !id) return null;
      const { data } = await supabase
        .from("influencers")
        .select("id, name, handle, profile_photo_url, niche, status")
        .eq("id", id)
        .eq("created_by", user.id)
        .maybeSingle();
      return data;
    },
    enabled: !!user && !!id,
  });

  const { data: decisions } = useDecisionLogs(id);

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
        <Button variant="ghost" onClick={() => navigate(-1)}>
          <ArrowLeft className="h-4 w-4 mr-2" />
          Voltar
        </Button>
        <Card className="mt-4">
          <CardContent className="py-12 text-center text-muted-foreground">
            <AlertTriangle className="h-10 w-10 mx-auto mb-3" />
            <p>Influenciador não encontrado.</p>
          </CardContent>
        </Card>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b bg-card sticky top-0 z-50">
        <div className="max-w-4xl mx-auto px-4 py-3 flex items-center justify-between">
          <Button variant="ghost" size="sm" onClick={() => navigate(`/account/influencer/${id}`)}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            Voltar
          </Button>
          <Badge variant="secondary" className="flex items-center gap-1">
            <Bot className="h-3 w-3" />
            Modo Simulado
          </Badge>
        </div>
      </header>

      <div className="max-w-4xl mx-auto px-4 py-6 space-y-6">
        {/* Profile */}
        <div className="flex items-center gap-4">
          <InfluencerAvatar photoUrl={influencer.profile_photo_url} name={influencer.name} size="lg" />
          <div>
            <h1 className="text-xl font-bold flex items-center gap-2">
              <Heart className="h-5 w-5 text-primary" />
              Vida de {influencer.name}
            </h1>
            <p className="text-sm text-muted-foreground">
              @{influencer.handle} • {influencer.niche}
            </p>
          </div>
        </div>

        {/* Daily Tasks (read-only) */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Timeline do Dia</CardTitle>
          </CardHeader>
          <CardContent>
            <DailyTasksList influencerId={id!} readOnly />
          </CardContent>
        </Card>

        {/* Recent Decisions (read-only) */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Decisões Recentes</CardTitle>
          </CardHeader>
          <CardContent>
            {!decisions || decisions.length === 0 ? (
              <div className="text-center py-6 text-muted-foreground text-sm">
                <Bot className="h-8 w-8 mx-auto mb-2 opacity-30" />
                <p>Nenhuma decisão registrada ainda.</p>
              </div>
            ) : (
              <div className="space-y-2">
                {decisions.slice(0, 10).map(log => (
                  <div key={log.id} className="flex items-start gap-3 p-3 rounded-lg border bg-card text-sm">
                    <CheckCircle2 className="h-4 w-4 text-primary mt-0.5 shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="font-medium">{log.decision}</p>
                      {log.justification && (
                        <p className="text-xs text-muted-foreground mt-0.5">{log.justification}</p>
                      )}
                      <div className="flex items-center gap-2 mt-1">
                        <Badge variant="secondary" className="text-[10px]">Simulado</Badge>
                        <span className="text-[10px] text-muted-foreground">
                          {format(new Date(log.created_at), "dd/MM HH:mm")}
                        </span>
                      </div>
                    </div>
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
