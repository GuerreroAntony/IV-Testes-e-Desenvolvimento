import { useMemo, useState } from "react";
import { Helmet } from "react-helmet-async";
import { motion } from "framer-motion";
import { Building2, Rocket, Sparkles, ChevronDown, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { usePublicInfluencers } from "@/hooks/useInfluencers";
import { useSimMetrics } from "@/hooks/useRealtimeSimMetrics";
import { useNavigate } from "react-router-dom";
import { LiveContentWall } from "@/components/ads/LiveContentWall";
import { AdsContentFactoryLiveGrid } from "@/components/ads/AdsContentFactoryLiveGrid";
import { VirtualInfluencerModal } from "@/components/ads/VirtualInfluencerModal";
import { AdsCampaignShowcase } from "@/components/ads/AdsCampaignShowcase";
import { InstagramProfileCard } from "@/components/ads/InstagramProfileCard";
import { CrossNavigationCards } from "@/components/ads/CrossNavigationCards";
import { PioneerBadge } from "@/components/ads/PioneerBadge";

const HeroSection = () => {
  return (
    <section className="relative min-h-screen flex items-center justify-center overflow-hidden bg-background">
      <LiveContentWall />

      {/* Dark gradient overlay for readability */}
      <div className="absolute inset-0 z-10 pointer-events-none bg-gradient-to-b from-background/90 via-background/70 to-background" />

      <div className="relative z-20 text-center px-4 max-w-5xl mx-auto">
        <motion.div initial={{ opacity: 0, y: 28 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8 }}>
          <PioneerBadge />
          <motion.h1
            className="text-5xl md:text-7xl lg:text-8xl font-bold tracking-tight mb-7 leading-tight text-foreground"
            initial={{ opacity: 0, y: 22 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.15 }}
          >
            <span className="bg-clip-text text-transparent bg-gradient-to-r from-primary via-primary to-primary">
              Campanhas que viram
            </span>
            <br />
            <span>conteúdo real em minutos</span>
          </motion.h1>

          <motion.p
            className="text-xl md:text-2xl text-muted-foreground max-w-3xl mx-auto mb-16"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.3 }}
          >
            Você descreve sua campanha. <span className="text-foreground font-semibold">A Nossa IA</span> cria, agenda e distribui
            conteúdos reais com <span className="text-foreground font-semibold">Influenciadores Virtuais</span> que já estão ativos agora.
          </motion.p>
        </motion.div>
      </div>

      <motion.div 
        className="absolute bottom-8 left-0 right-0 flex justify-center z-20" 
        animate={{ y: [0, 10, 0] }} 
        transition={{ duration: 2, repeat: Infinity }}
      >
        <ChevronDown className="h-10 w-10 text-primary/70" />
      </motion.div>
    </section>
  );
};

const HowItWorksSection = () => {
  const steps = [
    {
      step: 1,
      title: "Descreva sua campanha",
      description: "Explique seu negócio, envie fotos, vídeos e links. A Nossa IA entende sua marca.",
      icon: Building2,
    },
    {
      step: 2,
      title: "A Nossa IA cria o conteúdo",
      description: "A Nossa IA transforma sua descrição em posts, reels e stories com Influenciadores Virtuais compatíveis.",
      icon: Sparkles,
    },
    {
      step: 3,
      title: "Distribuição automática",
      description: "O conteúdo entra na Content Factory, respeita limites humanos e é agendado automaticamente.",
      icon: Rocket,
    },
  ];

  return (
    <section id="how-it-works" className="py-20 md:py-24 px-4 bg-background">
      <div className="max-w-6xl mx-auto">
        <motion.div initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="text-center mb-12">
          <h2 className="text-3xl md:text-5xl font-bold text-foreground">Como funciona</h2>
          <p className="mt-3 text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto">
            Inspirar primeiro. Depois, três passos simples.
          </p>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {steps.map((s, i) => (
            <motion.div key={s.step} initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.1 }}>
              <Card className="border-border bg-card">
                <CardContent className="p-7">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                      <s.icon className="h-6 w-6" />
                    </div>
                    <div className="flex-1">
                      <Badge variant="secondary" className="bg-secondary">{s.step}</Badge>
                      <p className="mt-2 text-lg font-semibold text-foreground">{s.title}</p>
                    </div>
                  </div>
                  <p className="mt-4 text-muted-foreground">{s.description}</p>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
};

const InfluencersShowcase = () => {
  const { data: influencers } = usePublicInfluencers();
  const { data: simMetrics } = useSimMetrics();
  const [selectedInfluencer, setSelectedInfluencer] = useState<any>(null);

  const showcase = useMemo(() => {
    if (!influencers) return [];

    // Mostrar influenciadores Active e Paused na página pública
    // Ordenar por created_at desc para mostrar os mais recentes primeiro (Eric, Bruno)
    return influencers
      .filter((inf) => inf.status === "Active" || inf.status === "Paused")
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      .slice(0, 6)
      .map((inf) => {
        const m = simMetrics?.find((x) => x.influencer_id === inf.id);
        return {
          ...inf,
          followers: m?.followers_count || 50000,
          reach: m?.reach_7d || 15000,
          tier: m?.tier || "medium",
          engagementRate: m?.engagement_rate || 4.2,
        };
      });
  }, [influencers, simMetrics]);

  if (!showcase.length) return null;

  return (
    <section id="influencers-showcase" className="py-20 md:py-24 px-4 bg-background">
      <div className="max-w-7xl mx-auto">
        <motion.div initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="text-center mb-12">
          <h2 className="text-3xl md:text-5xl font-bold text-foreground">Uma rede viva de Influenciadores Virtuais</h2>
          <p className="mt-3 text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto">
            Clique em qualquer perfil para ver conteúdos reais (incluindo vídeos) e métricas em movimento.
          </p>
        </motion.div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {showcase.map((inf, index) => (
            <motion.div 
              key={inf.id} 
              initial={{ opacity: 0, y: 16 }} 
              whileInView={{ opacity: 1, y: 0 }} 
              viewport={{ once: true }} 
              transition={{ delay: index * 0.08 }}
            >
              <InstagramProfileCard
                influencer={inf}
                onClick={() => setSelectedInfluencer(inf)}
              />
            </motion.div>
          ))}
        </div>
      </div>

      <VirtualInfluencerModal influencer={selectedInfluencer} open={!!selectedInfluencer} onOpenChange={(open) => !open && setSelectedInfluencer(null)} />
    </section>
  );
};

const FinalCTA = () => {
  const navigate = useNavigate();

  return (
    <section className="py-20 md:py-24 px-4 bg-background">
      <div className="max-w-5xl mx-auto">
        <Card className="border-border bg-card overflow-hidden">
          <CardContent className="p-10 md:p-14 text-center relative">
            <div className="absolute inset-0 pointer-events-none bg-gradient-to-br from-primary/10 via-transparent to-primary/5" />
            <div className="relative">
              <h2 className="text-3xl md:text-5xl font-bold text-foreground">Pronto para transformar sua campanha em conteúdo real?</h2>
              <p className="mt-3 text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto">
                A Nossa IA cria, agenda e distribui conteúdo com Influenciadores Virtuais em minutos.
              </p>
              <div className="mt-8">
                <div className="flex flex-col sm:flex-row gap-4 justify-center">
                  <Button size="lg" className="text-lg px-10 py-7" onClick={() => navigate("/waitlist?source=ads")}>
                    <Rocket className="h-5 w-5 mr-2" />
                    Criar campanha
                  </Button>
                </div>
                
                <CrossNavigationCards variant="ads" />
                
                {/* Special Projects CTA */}
                <div className="mt-10 pt-8 border-t border-border/50">
                  <h3 className="text-lg font-semibold mb-2">
                    Somos apaixonados por projetos especiais!
                  </h3>
                  <p className="text-muted-foreground text-sm mb-4 max-w-md mx-auto">
                    Para projetos especiais com influenciadores ou campanhas, entre em contato diretamente:
                  </p>
                  <Button size="lg" asChild className="gap-2">
                    <a
                      href="https://wa.me/5511974560800?text=Ol%C3%A1!%20Vim%20pelo%20site%20e%20tenho%20interesse!"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <MessageCircle className="h-5 w-5" />
                      Fale com a gente!
                    </a>
                  </Button>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </section>
  );
};

const Footer = () => (
  <footer className="py-10 px-4 border-t border-border bg-background">
    <div className="max-w-6xl mx-auto text-center">
      <p className="text-sm text-muted-foreground">2025 InfluencerOS. O ecossistema de Influenciadores Virtuais.</p>
    </div>
  </footer>
);

export default function AdsLanding() {
  return (
    <>
      <Helmet>
        <title>InfluencerOS | Campanhas com Influenciadores Virtuais</title>
        <meta
          name="description"
          content="Campanhas que viram conteúdo real em minutos. A Nossa IA cria, agenda e distribui conteúdos reais com Influenciadores Virtuais que já estão ativos agora."
        />
        <link rel="canonical" href="/ads" />
      </Helmet>

      <main className="min-h-screen bg-background text-foreground overflow-x-hidden">
        <h1 className="sr-only">InfluencerOS Ads</h1>
        <HeroSection />
        <div id="ads-live">
          <AdsContentFactoryLiveGrid />
        </div>
        <AdsCampaignShowcase />
        <HowItWorksSection />
        <InfluencersShowcase />
        <FinalCTA />
        <Footer />
      </main>
    </>
  );
}
