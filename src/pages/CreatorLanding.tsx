import { useMemo, useState } from "react";
import { Helmet } from "react-helmet-async";
import { motion } from "framer-motion";
import { 
  Upload, Sparkles, DollarSign, ChevronDown, Check, 
  Calendar, Zap, TrendingUp, CheckCircle2, XCircle,
  Rocket, Eye, Users, ArrowRight, Loader2, MessageCircle
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useNavigate } from "react-router-dom";
import { usePublicInfluencers } from "@/hooks/useInfluencers";
import { useSimMetrics } from "@/hooks/useRealtimeSimMetrics";
import { LiveContentWall } from "@/components/ads/LiveContentWall";
import { InstagramProfileCard } from "@/components/ads/InstagramProfileCard";
import { VirtualInfluencerModal } from "@/components/ads/VirtualInfluencerModal";
import { AdsCampaignShowcase } from "@/components/ads/AdsCampaignShowcase";
import { AdsContentFactoryLiveGrid } from "@/components/ads/AdsContentFactoryLiveGrid";
import { CrossNavigationCards } from "@/components/ads/CrossNavigationCards";
import { PioneerBadge } from "@/components/ads/PioneerBadge";
import { useSubscriptionPlans, formatPricePerMonth } from "@/hooks/useSubscriptionPlans";

// Hero Section - Dark style matching /ads
const HeroSection = () => {
  const navigate = useNavigate();

  return (
    <section className="relative min-h-screen flex items-center justify-center overflow-hidden bg-background">
      <LiveContentWall />

      {/* Dark gradient overlay for readability */}
      <div className="absolute inset-0 z-10 pointer-events-none bg-gradient-to-b from-background/90 via-background/70 to-background" />

      <div className="relative z-20 text-center px-4 max-w-5xl mx-auto pb-24">
        <motion.div initial={{ opacity: 0, y: 28 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8 }}>
          <PioneerBadge />
          <motion.h1
            className="text-5xl md:text-7xl lg:text-8xl font-bold tracking-tight mb-7 leading-tight text-foreground"
            initial={{ opacity: 0, y: 22 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.15 }}
          >
            <span className="text-foreground">Crie seu </span>
            <span className="bg-clip-text text-transparent bg-gradient-to-r from-primary via-primary to-primary">Influenciador Virtual </span>
            <span className="text-foreground">ou </span>
            <span className="bg-clip-text text-transparent bg-gradient-to-r from-primary via-primary to-primary">Gêmeo Digital</span>
            <br />
            <span>e transforme audiência em renda</span>
          </motion.h1>
        </motion.div>

        {/* Chevron positioned below the content */}
        <motion.div 
          className="mt-8 flex justify-center" 
          animate={{ y: [0, 10, 0] }} 
          transition={{ duration: 2, repeat: Infinity }}
        >
          <ChevronDown className="h-10 w-10 text-primary/70" />
        </motion.div>
      </div>
    </section>
  );
};

// How It Works - 3 Steps
const HowItWorksSection = () => {
  const steps = [
    {
      step: 1,
      title: "Envie uma foto e defina a persona",
      description: "Faça upload de uma foto âncora e descreva quem é seu influenciador. A Nossa IA entende e complementa.",
      icon: Upload,
    },
    {
      step: 2,
      title: "A Nossa IA cria e mantém vivo",
      description: "Seu Influenciador Virtual ganha vida própria, postando conteúdo continuamente sem você precisar fazer nada.",
      icon: Sparkles,
    },
    {
      step: 3,
      title: "Campanhas escolhem, você ganha",
      description: "Quando marcas selecionam seu influenciador para campanhas, você aprova e recebe uma parte da receita.",
      icon: DollarSign,
    },
  ];

  return (
    <section id="how-it-works" className="py-20 md:py-24 px-4 bg-background">
      <div className="max-w-6xl mx-auto">
        <motion.div 
          initial={{ opacity: 0, y: 16 }} 
          whileInView={{ opacity: 1, y: 0 }} 
          viewport={{ once: true }} 
          className="text-center mb-12"
        >
          <h2 className="text-3xl md:text-5xl font-bold text-foreground">Como funciona</h2>
          <p className="mt-3 text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto">
            Três passos simples para criar seu Influenciador Virtual ou Gêmeo Digital
          </p>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {steps.map((s, i) => (
            <motion.div 
              key={s.step} 
              initial={{ opacity: 0, y: 16 }} 
              whileInView={{ opacity: 1, y: 0 }} 
              viewport={{ once: true }} 
              transition={{ delay: i * 0.1 }}
            >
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

// Uses the same content grid as /ads page

// Monetization Section - CLARIFIED explanation
const MonetizationSection = () => {
  return (
    <section className="py-20 md:py-24 px-4 bg-background">
      <div className="max-w-6xl mx-auto">
        <motion.div 
          initial={{ opacity: 0, y: 16 }} 
          whileInView={{ opacity: 1, y: 0 }} 
          viewport={{ once: true }} 
          className="text-center mb-12"
        >
          <Badge variant="secondary" className="mb-4">
            <DollarSign className="h-4 w-4 mr-2" />
            Monetização
          </Badge>
          <h2 className="text-3xl md:text-5xl font-bold text-foreground">Ganhe dinheiro com campanhas de marcas</h2>
          <p className="mt-3 text-lg md:text-xl text-muted-foreground max-w-3xl mx-auto">
            Marcas pagam para seus produtos ou serviços aparecerem nos posts ou vídeos do seu influenciador. 
            Você aprova e recebe <span className="text-foreground font-semibold">% do valor</span>.
          </p>
        </motion.div>

        {/* Step-by-step explanation */}
        <div className="max-w-2xl mx-auto mb-16">
          <motion.div 
            initial={{ opacity: 0, y: 16 }} 
            whileInView={{ opacity: 1, y: 0 }} 
            viewport={{ once: true }}
            className="space-y-6"
          >
            <div className="flex gap-4 items-start">
              <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0 text-primary font-bold">
                1
              </div>
              <div>
                <h3 className="font-bold text-foreground text-lg mb-1">Marcas criam campanhas</h3>
                <p className="text-muted-foreground">Empresas como Pizza Hut, Volkswagen ou lojas locais pagam para aparecer em posts de influenciadores virtuais.</p>
              </div>
            </div>
            
            <div className="flex gap-4 items-start">
              <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0 text-primary font-bold">
                2
              </div>
              <div>
                <h3 className="font-bold text-foreground text-lg mb-1">Seu influenciador é selecionado</h3>
                <p className="text-muted-foreground">Quanto maior e mais engajado for o perfil do seu influenciador, mais campanhas ele atrai.</p>
              </div>
            </div>
            
            <div className="flex gap-4 items-start">
              <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0 text-primary font-bold">
                3
              </div>
              <div>
                <h3 className="font-bold text-foreground text-lg mb-1">Você recebe uma proposta</h3>
                <p className="text-muted-foreground">Veja o briefing, os conteúdos gerados e quanto você vai ganhar. Tudo transparente.</p>
              </div>
            </div>
            
            <div className="flex gap-4 items-start">
              <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0 text-primary font-bold">
                4
              </div>
              <div>
                <h3 className="font-bold text-foreground text-lg mb-1">Aprove e receba</h3>
                <p className="text-muted-foreground">Se fizer sentido para seu influenciador, aprove. Os tokens são creditados imediatamente na sua carteira.</p>
              </div>
            </div>
          </motion.div>
        </div>

        {/* Key benefits */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <motion.div 
            initial={{ opacity: 0, y: 16 }} 
            whileInView={{ opacity: 1, y: 0 }} 
            viewport={{ once: true }}
          >
            <Card className="border-border bg-card h-full">
              <CardContent className="p-6 text-center">
                <div className="w-14 h-14 rounded-xl bg-primary/10 flex items-center justify-center mx-auto mb-4">
                  <TrendingUp className="h-7 w-7 text-primary" />
                </div>
                <h3 className="font-bold text-foreground text-lg mb-2">Mais seguidores = mais campanhas</h3>
                <p className="text-muted-foreground text-sm">Divulgue seu influenciador nas redes. Quanto maior o perfil, mais marcas vão querer anunciar.</p>
              </CardContent>
            </Card>
          </motion.div>
          
          <motion.div 
            initial={{ opacity: 0, y: 16 }} 
            whileInView={{ opacity: 1, y: 0 }} 
            viewport={{ once: true }}
            transition={{ delay: 0.1 }}
          >
            <Card className="border-border bg-card h-full">
              <CardContent className="p-6 text-center">
                <div className="w-14 h-14 rounded-xl bg-primary/10 flex items-center justify-center mx-auto mb-4">
                  <Zap className="h-7 w-7 text-primary" />
                </div>
                <h3 className="font-bold text-foreground text-lg mb-2">Zero trabalho de produção</h3>
                <p className="text-muted-foreground text-sm">A Nossa IA cria todo o conteúdo. Você só decide quais campanhas fazem sentido aprovar.</p>
              </CardContent>
            </Card>
          </motion.div>
          
          <motion.div 
            initial={{ opacity: 0, y: 16 }} 
            whileInView={{ opacity: 1, y: 0 }} 
            viewport={{ once: true }}
            transition={{ delay: 0.2 }}
          >
            <Card className="border-border bg-card h-full">
              <CardContent className="p-6 text-center">
                <div className="w-14 h-14 rounded-xl bg-primary/10 flex items-center justify-center mx-auto mb-4">
                  <Eye className="h-7 w-7 text-primary" />
                </div>
                <h3 className="font-bold text-foreground text-lg mb-2">Controle total</h3>
                <p className="text-muted-foreground text-sm">Você vê exatamente o que será postado antes de aprovar. Nada é publicado sem sua autorização.</p>
              </CardContent>
            </Card>
          </motion.div>
        </div>
      </div>
    </section>
  );
};

// Influencers Showcase - Same as /ads
const InfluencersShowcase = () => {
  const { data: influencers } = usePublicInfluencers();
  const { data: simMetrics } = useSimMetrics();
  const [selectedInfluencer, setSelectedInfluencer] = useState<any>(null);

  const showcase = useMemo(() => {
    if (!influencers) return [];

    return influencers
      .filter((inf) => inf.status === "Active" || inf.status === "Paused")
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
    <section className="py-20 md:py-24 px-4 bg-background">
      <div className="max-w-7xl mx-auto">
        <motion.div 
          initial={{ opacity: 0, y: 16 }} 
          whileInView={{ opacity: 1, y: 0 }} 
          viewport={{ once: true }} 
          className="text-center mb-12"
        >
          <Badge variant="secondary" className="mb-4">
            <Users className="h-4 w-4 mr-2" />
            Influenciadores Ativos
          </Badge>
          <h2 className="text-3xl md:text-5xl font-bold text-foreground">Conheça quem já está na plataforma</h2>
          <p className="mt-3 text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto">
            Esses influenciadores virtuais já estão gerando conteúdo e participando de campanhas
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

      <VirtualInfluencerModal 
        influencer={selectedInfluencer} 
        open={!!selectedInfluencer} 
        onOpenChange={(open) => !open && setSelectedInfluencer(null)} 
      />
    </section>
  );
};

// Subscription Plans Section - Updated with Foto/Video/Pacote structure
const SubscriptionSection = () => {
  const navigate = useNavigate();
  const { data: dbPlans, isLoading } = useSubscriptionPlans();

  // Tier configuration with all pricing options
  const tiers = [
    {
      id: "basic",
      name: "Starter",
      campaignShare: 40,
      popular: false,
      color: "text-blue-500",
      foto: {
        label: "(Foto/Imagem)",
        weeklyPosts: 3,
        weeklyStories: 3,
        monthlyPosts: 12,
        monthlyStories: 12,
        price: "R$ 149",
      },
      video: {
        label: "(Vídeo/Reels)",
        monthlyVideos: 10,
        price: "R$ 1200",
      },
      pacote: {
        label: "Pacote completo",
        sublabel: "Starter Foto/Imagem + Vídeo",
        price: "R$ 1349",
      },
    },
    {
      id: "intermediate",
      name: "Growth",
      campaignShare: 45,
      popular: true,
      color: "text-amber-500",
      foto: {
        label: "(Foto/Imagem)",
        weeklyPosts: 5,
        weeklyStories: 5,
        monthlyPosts: 20,
        monthlyStories: 20,
        price: "R$ 299",
      },
      video: {
        label: "(Vídeo/Reels)",
        monthlyVideos: 20,
        price: "R$ 1900",
      },
      pacote: {
        label: "Pacote completo",
        sublabel: "Growth Foto/Imagem + Vídeo",
        price: "R$ 2199",
      },
    },
    {
      id: "advanced",
      name: "Pro",
      campaignShare: 50,
      popular: false,
      color: "text-primary",
      foto: {
        label: "(Foto/Imagem)",
        weeklyPosts: 7,
        weeklyStories: 7,
        monthlyPosts: 30,
        monthlyStories: 30,
        price: "R$ 399",
      },
      video: {
        label: "(Vídeo/Reels)",
        monthlyVideos: 30,
        price: "R$ 2600",
      },
      pacote: {
        label: "Pacote completo",
        sublabel: "Pro Foto/Imagem + Vídeo",
        price: "R$ 2999",
      },
    },
  ];

  if (isLoading) {
    return (
      <section className="py-20 md:py-24 px-4 bg-background">
        <div className="flex items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      </section>
    );
  }

  return (
    <section className="py-20 md:py-24 px-4 bg-background">
      <div className="max-w-6xl mx-auto">
        <motion.div 
          initial={{ opacity: 0, y: 16 }} 
          whileInView={{ opacity: 1, y: 0 }} 
          viewport={{ once: true }} 
          className="text-center mb-12"
        >
          <Badge variant="secondary" className="mb-4">
            <Calendar className="h-4 w-4 mr-2" />
            Planos
          </Badge>
          <h2 className="text-3xl md:text-5xl font-bold text-foreground">Escolha a frequência de conteúdo</h2>
          <p className="mt-3 text-lg md:text-xl text-muted-foreground max-w-3xl mx-auto">
            Seu influenciador precisa postar continuamente, mesmo sem campanhas. Dessa forma seu perfil cresce e gera engajamento. Mais engajamento, mais campanhas. A mensalidade mantém ele ativo e recebendo conteúdo para postar com a frequência que você escolher.
          </p>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {tiers.map((tier, i) => (
            <motion.div 
              key={tier.id} 
              initial={{ opacity: 0, y: 16 }} 
              whileInView={{ opacity: 1, y: 0 }} 
              viewport={{ once: true }} 
              transition={{ delay: i * 0.1 }}
            >
              <Card className={`border-border bg-card relative ${tier.popular ? 'ring-2 ring-amber-500' : ''}`}>
                {tier.popular && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                    <Badge className="bg-amber-500 text-white shadow-lg">
                      Mais popular
                    </Badge>
                  </div>
                )}
                <CardContent className="p-5 pt-10">
                  {/* Foto/Imagem Option */}
                  <div className="text-center mb-4">
                    <h3 className="text-lg font-bold text-foreground">{tier.name} {tier.foto.label}</h3>
                    <div className="space-y-1 my-3">
                      <p className={`text-sm font-medium ${tier.color}`}>
                        {tier.foto.weeklyPosts} posts + {tier.foto.weeklyStories} Stories/semana
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {tier.foto.monthlyPosts} posts + {tier.foto.monthlyStories} Stories/mês
                      </p>
                    </div>
                    <div>
                      <span className="text-2xl font-bold text-foreground">{tier.foto.price}</span>
                      <span className="text-muted-foreground text-sm">/mês</span>
                    </div>
                  </div>

                  {/* Video/Reels Option */}
                  <div className="text-center mb-4 mt-4 pt-4 border-t border-border">
                    <h3 className="text-lg font-bold text-foreground">{tier.name} {tier.video.label}</h3>
                    <p className={`text-sm font-medium my-2 ${tier.color}`}>
                      {tier.video.monthlyVideos} Videos/mês*
                    </p>
                    <div>
                      <span className="text-2xl font-bold text-foreground">{tier.video.price}</span>
                      <span className="text-muted-foreground text-sm">/mês</span>
                    </div>
                  </div>

                  <div className="flex items-center justify-center gap-3 my-4">
                    <div className="h-px bg-border flex-1" />
                    <span className="text-xs text-muted-foreground font-medium">OU</span>
                    <div className="h-px bg-border flex-1" />
                  </div>

                  {/* Pacote Completo Option */}
                  <div className="text-center mb-4 bg-primary/5 rounded-lg p-3">
                    <h3 className="text-lg font-bold text-foreground">{tier.pacote.label}</h3>
                    <p className="text-xs text-muted-foreground my-1">{tier.pacote.sublabel}</p>
                    <div>
                      <span className="text-2xl font-bold text-primary">{tier.pacote.price}</span>
                    </div>
                  </div>
                  
                  {/* Features */}
                  <ul className="text-left space-y-2 border-t border-border pt-4 mt-4">
                    <li className="flex items-center gap-2 text-xs text-muted-foreground">
                      <CheckCircle2 className="h-3.5 w-3.5 text-green-500 flex-shrink-0" />
                      Conteúdo gerado pela Nossa IA
                    </li>
                    <li className="flex items-center gap-2 text-xs text-muted-foreground">
                      <CheckCircle2 className="h-3.5 w-3.5 text-green-500 flex-shrink-0" />
                      Área administrativa
                    </li>
                    <li className="flex items-center gap-2 text-xs text-muted-foreground">
                      <CheckCircle2 className="h-3.5 w-3.5 text-green-500 flex-shrink-0" />
                      Elegível para campanhas pagas
                    </li>
                    <li className="flex items-center gap-2 text-xs font-medium text-foreground">
                      <CheckCircle2 className="h-3.5 w-3.5 text-primary flex-shrink-0" />
                      Você fica com {tier.campaignShare}% das campanhas
                    </li>
                  </ul>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>

        {/* Video Disclaimer */}
        <p className="text-xs text-muted-foreground text-center mt-8 max-w-2xl mx-auto">
          *Videos "cinema" de até 8s e/ou vídeos "talking head" de até 30s. Fale com nossa equipe para maiores detalhes ou projetos especiais.
        </p>
      </div>
    </section>
  );
};

// Final CTA
const FinalCTA = () => {
  const navigate = useNavigate();

  return (
    <section className="py-20 md:py-24 px-4 bg-background">
      <div className="max-w-5xl mx-auto">
        <Card className="border-border bg-card overflow-hidden">
          <CardContent className="p-10 md:p-14 text-center relative">
            <div className="absolute inset-0 bg-gradient-to-br from-primary/10 via-transparent to-primary/5" />
            
            <div className="relative z-10">
              <motion.div
                initial={{ opacity: 0, scale: 0.9 }}
                whileInView={{ opacity: 1, scale: 1 }}
                viewport={{ once: true }}
              >
                <div className="w-20 h-20 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto mb-6">
                  <Rocket className="h-10 w-10 text-primary" />
                </div>
                <h2 className="text-3xl md:text-5xl font-bold text-foreground mb-4">
                  Pronto para criar o seu?
                </h2>
                <p className="text-lg text-muted-foreground mb-8 max-w-2xl mx-auto">
                  Comece agora e tenha seu Influenciador Virtual gerando conteúdo e ganhando dinheiro com campanhas.
                </p>
                <div className="flex flex-col sm:flex-row gap-4 justify-center">
                  <Button 
                    size="lg" 
                    className="text-lg px-10 py-7"
                    onClick={() => navigate("/waitlist?source=creator")}
                  >
                    <Sparkles className="h-5 w-5 mr-2" />
                    Criar Influenciador Virtual
                  </Button>
                </div>
                
                <CrossNavigationCards variant="creator" />
                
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
              </motion.div>
            </div>
          </CardContent>
        </Card>
      </div>
    </section>
  );
};

export default function CreatorLanding() {
  return (
    <>
      <Helmet>
        <title>Crie seu Influenciador Virtual | InfluencerOS</title>
        <meta 
          name="description" 
          content="Crie seu Influenciador Virtual com IA. A Nossa IA gera conteúdo continuamente. Ganhe dinheiro quando campanhas escolherem seu influenciador." 
        />
      </Helmet>

      <div className="min-h-screen bg-background text-foreground">
        <HeroSection />
        <HowItWorksSection />
        <AdsContentFactoryLiveGrid />
        <AdsCampaignShowcase />
        <MonetizationSection />
        <InfluencersShowcase />
        <SubscriptionSection />
        <FinalCTA />
      </div>
    </>
  );
}
