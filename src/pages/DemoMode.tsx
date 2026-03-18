import { useState, useEffect } from "react";
import { Play, RefreshCw, CheckCircle, Clock, Image, Video, MessageSquare, Sparkles, Users, BarChart3, Zap } from "lucide-react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { useInfluencers } from "@/hooks/useInfluencers";
import { useLanguage } from "@/contexts/LanguageContext";
import { InfluencerAvatar } from "@/components/ui/InfluencerAvatar";
import { NicheBadge } from "@/components/ui/NicheBadge";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface DemoContent {
  type: "FeedPost" | "Story" | "ReelVideo";
  topic: string;
  caption: string;
  status: "pending" | "generating" | "ready";
  visualUrl?: string;
}

interface DemoInfluencer {
  id: string;
  name: string;
  handle: string;
  niche: string;
  profilePhoto?: string;
  content: DemoContent[];
}

export default function DemoMode() {
  const { t, language } = useLanguage();
  const isPtBr = language === "pt-BR";
  const { data: influencers } = useInfluencers();
  
  const [isRunning, setIsRunning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [currentStep, setCurrentStep] = useState("");
  const [demoInfluencers, setDemoInfluencers] = useState<DemoInfluencer[]>([]);
  const [campaignName, setCampaignName] = useState("");
  const [timeline, setTimeline] = useState<{ time: string; event: string; type: "info" | "success" | "warning" }[]>([]);

  // Select first 3 active influencers for demo
  useEffect(() => {
    if (influencers) {
      const activeInfluencers = influencers
        .filter(i => i.status === "Active")
        .slice(0, 3)
        .map(i => ({
          id: i.id,
          name: i.name,
          handle: i.handle,
          niche: i.niche,
          profilePhoto: (i as any).profile_photo_url,
          content: [] as DemoContent[],
        }));
      setDemoInfluencers(activeInfluencers);
    }
  }, [influencers]);

  const addTimelineEvent = (event: string, type: "info" | "success" | "warning" = "info") => {
    const time = new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
    setTimeline(prev => [{ time, event, type }, ...prev].slice(0, 20));
  };

  const runDemo = async () => {
    setIsRunning(true);
    setProgress(0);
    setTimeline([]);
    setCampaignName(isPtBr ? "Demo: Campanha Verão 2025" : "Demo: Summer 2025 Campaign");

    const contentTypes: ("FeedPost" | "Story" | "ReelVideo")[] = ["FeedPost", "Story", "ReelVideo"];
    const totalSteps = demoInfluencers.length * contentTypes.length;
    let completedSteps = 0;

    addTimelineEvent(isPtBr ? "🚀 Iniciando campanha demo..." : "🚀 Starting demo campaign...", "info");
    
    // Initialize content for each influencer
    setDemoInfluencers(prev => prev.map(inf => ({
      ...inf,
      content: contentTypes.map(type => ({
        type,
        topic: "",
        caption: "",
        status: "pending" as const,
      })),
    })));

    await sleep(500);

    for (const inf of demoInfluencers) {
      addTimelineEvent(`👤 ${isPtBr ? "Processando" : "Processing"} ${inf.name}...`, "info");

      for (const contentType of contentTypes) {
        setCurrentStep(`${inf.name} - ${contentType}`);

        // Update to generating
        setDemoInfluencers(prev => prev.map(i => 
          i.id === inf.id 
            ? {
                ...i,
                content: i.content.map(c => 
                  c.type === contentType 
                    ? { ...c, status: "generating" as const }
                    : c
                ),
              }
            : i
        ));

        // Simulate AI generation
        await sleep(800);

        // Generate demo content
        const demoTopics = {
          FeedPost: isPtBr ? "Tendências do verão 2025" : "Summer 2025 trends",
          Story: isPtBr ? "Behind the scenes" : "Behind the scenes",
          ReelVideo: isPtBr ? "Tutorial rápido" : "Quick tutorial",
        };

        const demoCaptions = {
          FeedPost: isPtBr 
            ? `O verão chegou e com ele as melhores tendências! 🌴 #verao2025 #${inf.niche.toLowerCase()}`
            : `Summer is here with the best trends! 🌴 #summer2025 #${inf.niche.toLowerCase()}`,
          Story: isPtBr 
            ? `Vocês pediram, eu mostro! ✨ Arrasta pra cima!`
            : `You asked, I show! ✨ Swipe up!`,
          ReelVideo: isPtBr 
            ? `3 dicas que você PRECISA saber 👆 Salva esse vídeo!`
            : `3 tips you NEED to know 👆 Save this video!`,
        };

        // Update to ready with content
        setDemoInfluencers(prev => prev.map(i => 
          i.id === inf.id 
            ? {
                ...i,
                content: i.content.map(c => 
                  c.type === contentType 
                    ? { 
                        ...c, 
                        status: "ready" as const,
                        topic: demoTopics[contentType],
                        caption: demoCaptions[contentType],
                        visualUrl: c.type === "ReelVideo" 
                          ? "https://via.placeholder.com/270x480/1a1a2e/ffffff?text=REEL"
                          : c.type === "Story"
                          ? "https://via.placeholder.com/270x480/2d2d44/ffffff?text=STORY"
                          : "https://via.placeholder.com/400x400/3d3d5c/ffffff?text=POST",
                      }
                    : c
                ),
              }
            : i
        ));

        completedSteps++;
        setProgress(Math.round((completedSteps / totalSteps) * 100));
        
        const contentLabel = contentType === "ReelVideo" ? "Reel" : contentType;
        addTimelineEvent(`✅ ${inf.name} - ${contentLabel} ${isPtBr ? "gerado" : "generated"}`, "success");
        
        await sleep(300);
      }
    }

    setCurrentStep("");
    addTimelineEvent(isPtBr ? "🎉 Campanha demo completa!" : "🎉 Demo campaign complete!", "success");
    toast.success(isPtBr ? "Demo concluída com sucesso!" : "Demo completed successfully!");
    setIsRunning(false);
  };

  const resetDemo = () => {
    setProgress(0);
    setCurrentStep("");
    setTimeline([]);
    setCampaignName("");
    setDemoInfluencers(prev => prev.map(inf => ({
      ...inf,
      content: [],
    })));
  };

  const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

  const getContentIcon = (type: string) => {
    switch (type) {
      case "ReelVideo": return <Video className="h-4 w-4" />;
      case "Story": return <MessageSquare className="h-4 w-4" />;
      default: return <Image className="h-4 w-4" />;
    }
  };

  const totalContent = demoInfluencers.reduce((acc, inf) => acc + inf.content.filter(c => c.status === "ready").length, 0);

  return (
    <DashboardLayout>
      <div className="space-y-6 animate-fade-in">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight flex items-center gap-2">
              <Sparkles className="h-6 w-6 text-primary" />
              {isPtBr ? "Modo Demo" : "Demo Mode"}
            </h1>
            <p className="text-muted-foreground text-sm mt-1">
              {isPtBr 
                ? "Demonstração completa para investidores - Simula geração de campanha multiplataforma"
                : "Complete demonstration for investors - Simulates multi-platform campaign generation"
              }
            </p>
          </div>
          <div className="flex gap-2">
            {progress > 0 && progress < 100 && !isRunning && (
              <Button variant="outline" onClick={resetDemo} className="gap-2">
                <RefreshCw className="h-4 w-4" />
                {isPtBr ? "Reiniciar" : "Reset"}
              </Button>
            )}
            <Button 
              onClick={runDemo} 
              disabled={isRunning || demoInfluencers.length === 0}
              className="gap-2"
            >
              {isRunning ? (
                <>
                  <RefreshCw className="h-4 w-4 animate-spin" />
                  {isPtBr ? "Gerando..." : "Generating..."}
                </>
              ) : (
                <>
                  <Play className="h-4 w-4" />
                  {isPtBr ? "Iniciar Demo" : "Start Demo"}
                </>
              )}
            </Button>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid gap-4 sm:grid-cols-3">
          <Card className="bg-gradient-to-br from-primary/10 to-primary/5">
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <div className="p-3 rounded-full bg-primary/20">
                  <Users className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{demoInfluencers.length}</p>
                  <p className="text-sm text-muted-foreground">{isPtBr ? "Influenciadores" : "Influencers"}</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card className="bg-gradient-to-br from-green-500/10 to-green-500/5">
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <div className="p-3 rounded-full bg-green-500/20">
                  <BarChart3 className="h-5 w-5 text-green-500" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{totalContent}</p>
                  <p className="text-sm text-muted-foreground">{isPtBr ? "Conteúdos gerados" : "Content generated"}</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card className="bg-gradient-to-br from-purple-500/10 to-purple-500/5">
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <div className="p-3 rounded-full bg-purple-500/20">
                  <Zap className="h-5 w-5 text-purple-500" />
                </div>
                <div>
                  <p className="text-2xl font-bold">3</p>
                  <p className="text-sm text-muted-foreground">{isPtBr ? "Plataformas" : "Platforms"}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Progress */}
        {(isRunning || progress > 0) && (
          <Card>
            <CardContent className="pt-6">
              <div className="space-y-3">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium">{campaignName}</span>
                  <span className="text-muted-foreground">{progress}%</span>
                </div>
                <Progress value={progress} className="h-2" />
                {currentStep && (
                  <p className="text-sm text-muted-foreground flex items-center gap-2">
                    <RefreshCw className="h-3 w-3 animate-spin" />
                    {isPtBr ? "Gerando" : "Generating"}: {currentStep}
                  </p>
                )}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Main Content Grid */}
        <div className="grid gap-6 lg:grid-cols-3">
          {/* Influencers Column */}
          <div className="lg:col-span-2 space-y-4">
            {demoInfluencers.map(inf => (
              <Card key={inf.id}>
                <CardHeader className="pb-3">
                  <div className="flex items-center gap-3">
                    <InfluencerAvatar 
                      photoUrl={inf.profilePhoto} 
                      name={inf.name} 
                      size="md" 
                    />
                    <div>
                      <CardTitle className="text-base">{inf.name}</CardTitle>
                      <CardDescription className="font-mono text-xs">@{inf.handle}</CardDescription>
                    </div>
                    <NicheBadge niche={inf.niche as any} />
                  </div>
                </CardHeader>
                <CardContent>
                  {inf.content.length === 0 ? (
                    <div className="text-center py-6 text-muted-foreground text-sm">
                      {isPtBr ? "Aguardando início do demo..." : "Waiting for demo to start..."}
                    </div>
                  ) : (
                    <div className="grid gap-3 sm:grid-cols-3">
                      {inf.content.map((content, idx) => (
                        <div 
                          key={idx} 
                          className={`
                            p-3 rounded-lg border transition-all
                            ${content.status === "ready" 
                              ? "bg-green-500/5 border-green-500/20" 
                              : content.status === "generating"
                              ? "bg-yellow-500/5 border-yellow-500/20 animate-pulse"
                              : "bg-muted/30 border-border"
                            }
                          `}
                        >
                          <div className="flex items-center gap-2 mb-2">
                            {getContentIcon(content.type)}
                            <span className="text-xs font-medium">
                              {content.type === "ReelVideo" ? "Reel" : content.type}
                            </span>
                            {content.status === "ready" && (
                              <CheckCircle className="h-3 w-3 text-green-500 ml-auto" />
                            )}
                            {content.status === "generating" && (
                              <Clock className="h-3 w-3 text-yellow-500 ml-auto animate-pulse" />
                            )}
                          </div>
                          {content.topic && (
                            <p className="text-xs text-muted-foreground line-clamp-2">
                              {content.topic}
                            </p>
                          )}
                          {content.visualUrl && (
                            <div 
                              className="mt-2 rounded overflow-hidden bg-muted aspect-square"
                              style={{ 
                                backgroundImage: `url(${content.visualUrl})`,
                                backgroundSize: "cover",
                                backgroundPosition: "center",
                              }}
                            />
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}

            {demoInfluencers.length === 0 && (
              <Card>
                <CardContent className="py-12 text-center text-muted-foreground">
                  {isPtBr 
                    ? "Nenhum influenciador ativo encontrado. Crie influenciadores primeiro."
                    : "No active influencers found. Create influencers first."
                  }
                </CardContent>
              </Card>
            )}
          </div>

          {/* Timeline Column */}
          <div>
            <Card className="sticky top-4">
              <CardHeader>
                <CardTitle className="text-base">{isPtBr ? "Timeline de Eventos" : "Event Timeline"}</CardTitle>
              </CardHeader>
              <CardContent>
                {timeline.length === 0 ? (
                  <div className="text-center py-6 text-muted-foreground text-sm">
                    {isPtBr ? "Aguardando eventos..." : "Waiting for events..."}
                  </div>
                ) : (
                  <div className="space-y-2 max-h-[500px] overflow-y-auto">
                    {timeline.map((event, idx) => (
                      <div 
                        key={idx} 
                        className={`
                          text-xs p-2 rounded border-l-2
                          ${event.type === "success" 
                            ? "bg-green-500/5 border-l-green-500" 
                            : event.type === "warning"
                            ? "bg-yellow-500/5 border-l-yellow-500"
                            : "bg-muted/30 border-l-primary"
                          }
                        `}
                      >
                        <span className="text-muted-foreground font-mono">{event.time}</span>
                        <p className="mt-0.5">{event.event}</p>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Integration Status */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{isPtBr ? "Status das Integrações" : "Integration Status"}</CardTitle>
            <CardDescription>
              {isPtBr 
                ? "Plataformas disponíveis para publicação automática"
                : "Platforms available for automatic publishing"
              }
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="flex items-center gap-3 p-3 rounded-lg bg-gradient-to-br from-pink-500/10 to-purple-500/10 border border-pink-500/20">
                <div className="p-2 rounded-full bg-pink-500/20">
                  <Image className="h-4 w-4 text-pink-500" />
                </div>
                <div>
                  <p className="font-medium text-sm">Instagram</p>
                  <Badge variant="outline" className="text-xs bg-green-500/10 text-green-600 border-green-500/30">
                    {isPtBr ? "Pronto" : "Ready"}
                  </Badge>
                </div>
              </div>
              <div className="flex items-center gap-3 p-3 rounded-lg bg-gradient-to-br from-red-500/10 to-orange-500/10 border border-red-500/20">
                <div className="p-2 rounded-full bg-red-500/20">
                  <Video className="h-4 w-4 text-red-500" />
                </div>
                <div>
                  <p className="font-medium text-sm">YouTube</p>
                  <Badge variant="outline" className="text-xs bg-yellow-500/10 text-yellow-600 border-yellow-500/30">
                    {isPtBr ? "Em breve" : "Coming Soon"}
                  </Badge>
                </div>
              </div>
              <div className="flex items-center gap-3 p-3 rounded-lg bg-gradient-to-br from-cyan-500/10 to-pink-500/10 border border-cyan-500/20">
                <div className="p-2 rounded-full bg-cyan-500/20">
                  <Video className="h-4 w-4 text-cyan-500" />
                </div>
                <div>
                  <p className="font-medium text-sm">TikTok</p>
                  <Badge variant="outline" className="text-xs bg-yellow-500/10 text-yellow-600 border-yellow-500/30">
                    {isPtBr ? "Em breve" : "Coming Soon"}
                  </Badge>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Disclaimer */}
        <div className="text-center text-xs text-muted-foreground p-4 bg-muted/30 rounded-lg">
          {isPtBr 
            ? "⚠️ Modo demonstração: Nenhum conteúdo é publicado. Todas as simulações são locais."
            : "⚠️ Demo mode: No content is published. All simulations are local."
          }
        </div>
      </div>
    </DashboardLayout>
  );
}
