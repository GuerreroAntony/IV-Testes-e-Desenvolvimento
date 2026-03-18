import { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useBrandClientAuth } from "@/contexts/BrandClientAuthContext";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { ClientPortalHeader } from "@/components/client/ClientPortalHeader";
import { AgencyBannerHeader } from "@/components/client/AgencyBannerHeader";
import ClientInternalCampaign from "@/pages/ClientInternalCampaign";
import { AgencyHome } from "@/components/agency/AgencyHome";
import { AgencyGallery } from "@/components/agency/AgencyGallery";
import { AgencyQuickCreation } from "@/components/agency/AgencyQuickCreation";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft,
  CreditCard,
  Sparkles,
  Home,
  Image as ImageIcon,
} from "lucide-react";

const pageTransition = {
  initial: { opacity: 0, y: 12 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -8 },
  transition: { duration: 0.25, ease: "easeOut" },
};

export default function ClientAgency() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { brandClient, creditBalance, isLoading } = useBrandClientAuth();

  const mode = searchParams.get("mode");
  const tabParam = searchParams.get("tab") || "home";
  const openBrandGuide = searchParams.get("open") === "brandguide";

  const [activeTab, setActiveTab] = useState(tabParam);

  useEffect(() => {
    setActiveTab(tabParam);
  }, [tabParam]);

  const handleTabChange = (tab: string) => {
    setActiveTab(tab);
    const newParams = new URLSearchParams();
    if (tab !== "home") newParams.set("tab", tab);
    setSearchParams(newParams, { replace: true });
  };

  const handleBackToHub = () => {
    setSearchParams({}, { replace: true });
  };

  const handleNavigateGallery = () => {
    const p = new URLSearchParams();
    p.set("tab", "galeria");
    setSearchParams(p, { replace: true });
  };

  const currentCredits = creditBalance.internal_asset;

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="flex flex-col items-center gap-4"
        >
          <Sparkles className="h-8 w-8 text-primary animate-pulse" />
          <Skeleton className="h-4 w-32" />
        </motion.div>
      </div>
    );
  }

  // === Advanced mode ===
  if (mode === "advanced") {
    return (
      <div className="min-h-screen bg-background">
        <ClientPortalHeader />
        <div className="border-b bg-card/80 backdrop-blur-sm">
          <div className="container max-w-4xl mx-auto px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Button variant="ghost" size="icon" onClick={handleBackToHub}>
                <ArrowLeft className="h-5 w-5" />
              </Button>
              <div>
                <h1 className="font-semibold text-lg">Campanha Avançada</h1>
                <p className="text-xs text-muted-foreground">Com influenciador</p>
              </div>
            </div>
            <Badge variant={currentCredits > 0 ? "secondary" : "destructive"} className="gap-1">
              <CreditCard className="h-3 w-3" />
              {currentCredits} conteúdo{currentCredits !== 1 ? "s" : ""}
            </Badge>
          </div>
        </div>
        <motion.main {...pageTransition} className="container max-w-4xl mx-auto py-8 px-4">
          <ClientInternalCampaign
            embedded
            onBack={handleBackToHub}
            onNavigateGallery={handleNavigateGallery}
          />
        </motion.main>
      </div>
    );
  }

  // === Quick mode ===
  if (mode === "quick") {
    return (
      <div className="min-h-screen bg-background">
        <ClientPortalHeader />
        <div className="border-b bg-card/80 backdrop-blur-sm">
          <div className="container max-w-5xl mx-auto px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Button variant="ghost" size="icon" onClick={handleBackToHub}>
                <ArrowLeft className="h-5 w-5" />
              </Button>
              <div>
                <h1 className="font-semibold text-lg">Criativo Rápido</h1>
                <p className="text-xs text-muted-foreground">Peça única com assistente criativo</p>
              </div>
            </div>
            <Badge variant={currentCredits > 0 ? "secondary" : "destructive"} className="gap-1">
              <CreditCard className="h-3 w-3" />
              {currentCredits} conteúdo{currentCredits !== 1 ? "s" : ""}
            </Badge>
          </div>
        </div>
        <motion.main {...pageTransition} className="container max-w-5xl mx-auto py-8 px-4">
          <AgencyQuickCreation onBack={handleBackToHub} onNavigateGallery={handleNavigateGallery} />
        </motion.main>
      </div>
    );
  }

  // === Hub view (Home + Galeria only) ===
  return (
    <div className="min-h-screen bg-background">
      <ClientPortalHeader />
      <div className="container max-w-6xl mx-auto px-4 pt-6">
        <div className="relative rounded-2xl overflow-hidden">
          <AgencyBannerHeader />
          <div className="absolute top-4 right-4 z-20">
            <Badge variant={currentCredits > 0 ? "secondary" : "destructive"} className="gap-1.5 backdrop-blur-sm">
              <Sparkles className="h-3 w-3" />
              {currentCredits} conteúdo{currentCredits !== 1 ? "s" : ""}
            </Badge>
          </div>
        </div>
      </div>

      <motion.main {...pageTransition} className="container max-w-6xl mx-auto py-8 px-4">
        <Tabs value={activeTab} onValueChange={handleTabChange}>
          <TabsList className="mb-6 bg-muted/50 p-1">
            <TabsTrigger value="home" className="gap-1.5 data-[state=active]:bg-card data-[state=active]:shadow-sm">
              <Home className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Criar</span>
            </TabsTrigger>
            <TabsTrigger value="galeria" className="gap-1.5 data-[state=active]:bg-card data-[state=active]:shadow-sm">
              <ImageIcon className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Galeria</span>
            </TabsTrigger>
          </TabsList>

          <AnimatePresence mode="wait">
            <TabsContent value="home" key="home" className="mt-0">
              <motion.div
                key="home-content"
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 10 }}
                transition={{ duration: 0.2 }}
              >
                <AgencyHome
                  onAdvanced={() => setSearchParams({ mode: "advanced" })}
                  onQuick={() => setSearchParams({ mode: "quick" })}
                  onNavigateDashboard={() => navigate("/client")}
                  brandGuideDefaultOpen={openBrandGuide}
                />
              </motion.div>
            </TabsContent>

            <TabsContent value="galeria" key="galeria" className="mt-0">
              <motion.div
                key="galeria-content"
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 10 }}
                transition={{ duration: 0.2 }}
              >
                <AgencyGallery />
              </motion.div>
            </TabsContent>
          </AnimatePresence>
        </Tabs>
      </motion.main>
    </div>
  );
}
