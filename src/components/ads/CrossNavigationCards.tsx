import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronRight, User, Wallet } from "lucide-react";
import { usePublicInfluencers } from "@/hooks/useInfluencers";
import { useCreatorAuth } from "@/contexts/CreatorAuthContext";
import { AnimatePresence, motion } from "framer-motion";

// Demo campaign images - imported as ES6 modules
import gatoradeLeo from "@/assets/demo-campaigns/gatorade-leo.png";
import pizzahutLuca from "@/assets/demo-campaigns/pizzahut-luca.png";
import volkswagenDaniel from "@/assets/demo-campaigns/volkswagen-daniel.png";
import morumbiSofia from "@/assets/demo-campaigns/morumbi-sofia.png";
import krispykremeAna from "@/assets/demo-campaigns/krispykreme-ana.png";

const DEMO_CAMPAIGN_IMAGES = [
  gatoradeLeo,
  pizzahutLuca,
  volkswagenDaniel,
  morumbiSofia,
  krispykremeAna,
];

interface CrossNavigationCardsProps {
  variant: "ads" | "creator";
}

export function CrossNavigationCards({ variant }: CrossNavigationCardsProps) {
  const navigate = useNavigate();
  const { isAuthenticated } = useCreatorAuth();
  const { data: influencers } = usePublicInfluencers();
  const [currentInfluencerIndex, setCurrentInfluencerIndex] = useState(0);
  const [currentCampaignIndex, setCurrentCampaignIndex] = useState(0);

  // Get influencers with profile photos
  const influencersWithPhotos = useMemo(() => {
    return (influencers || [])
      .filter(inf => inf.profile_photo_url && (inf.status === "Active" || inf.status === "Paused"))
      .slice(0, 10);
  }, [influencers]);

  // Rotate influencer photos every 3 seconds
  useEffect(() => {
    if (influencersWithPhotos.length <= 1) return;
    
    const interval = setInterval(() => {
      setCurrentInfluencerIndex(prev => (prev + 1) % influencersWithPhotos.length);
    }, 3000);
    
    return () => clearInterval(interval);
  }, [influencersWithPhotos.length]);

  // Rotate campaign images every 3 seconds (offset by 1.5s for visual interest)
  useEffect(() => {
    const timeout = setTimeout(() => {
      const interval = setInterval(() => {
        setCurrentCampaignIndex(prev => (prev + 1) % DEMO_CAMPAIGN_IMAGES.length);
      }, 3000);
      
      return () => clearInterval(interval);
    }, 1500);
    
    return () => clearTimeout(timeout);
  }, []);

  const handleNavigate = (path: string) => {
    window.scrollTo(0, 0);
    navigate(path);
  };

  const handleAccountClick = () => {
    window.scrollTo(0, 0);
    if (isAuthenticated) {
      navigate("/account");
    } else {
      navigate("/minhaconta?returnTo=/account");
    }
  };

  const currentInfluencerPhoto = influencersWithPhotos[currentInfluencerIndex]?.profile_photo_url;
  const currentCampaignImage = DEMO_CAMPAIGN_IMAGES[currentCampaignIndex];

  if (variant === "ads") {
    // On /ads page: show influencer card (to /creator) and owner portal card
    return (
      <div className="flex flex-col sm:flex-row gap-4 justify-center mt-10">
        <button 
          onClick={() => handleNavigate("/creator")}
          className="group flex items-center gap-3 px-5 py-3 rounded-xl border border-border bg-card/50 hover:bg-card hover:border-primary/30 transition-all duration-300"
        >
          <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary/20 to-primary/5 flex items-center justify-center shrink-0 overflow-hidden relative">
            <AnimatePresence mode="wait">
              {currentInfluencerPhoto ? (
                <motion.img
                  key={currentInfluencerPhoto}
                  src={currentInfluencerPhoto}
                  alt="Influenciador"
                  className="w-full h-full object-cover"
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.8 }}
                  transition={{ duration: 0.3 }}
                />
              ) : (
                <User className="h-5 w-5 text-primary" />
              )}
            </AnimatePresence>
          </div>
          <div className="text-left">
            <p className="text-sm font-medium text-foreground">Criar seu Influencer</p>
            <p className="text-xs text-muted-foreground">Ganhe com campanhas</p>
          </div>
          <ChevronRight className="h-4 w-4 text-muted-foreground group-hover:text-primary transition-colors ml-2" />
        </button>
        
        <button 
          onClick={handleAccountClick}
          className="group flex items-center gap-3 px-5 py-3 rounded-xl border border-border bg-card/50 hover:bg-card hover:border-primary/30 transition-all duration-300"
        >
          <div className="w-10 h-10 rounded-full bg-gradient-to-br from-muted/50 to-muted/20 flex items-center justify-center shrink-0">
            <Wallet className="h-5 w-5 text-muted-foreground" />
          </div>
          <div className="text-left">
            <p className="text-sm font-medium text-foreground">Acessar Minha Conta</p>
          </div>
          <ChevronRight className="h-4 w-4 text-muted-foreground group-hover:text-primary transition-colors ml-2" />
        </button>
      </div>
    );
  }

  // On /creator page: show campaign card (to /ads) and owner portal card
  return (
    <div className="flex flex-col sm:flex-row gap-4 justify-center mt-10">
      <button 
        onClick={() => handleNavigate("/ads")}
        className="group flex items-center gap-3 px-5 py-3 rounded-xl border border-border bg-card/50 hover:bg-card hover:border-primary/30 transition-all duration-300"
      >
        <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-primary/20 to-primary/5 flex items-center justify-center shrink-0 overflow-hidden relative">
          <AnimatePresence mode="wait">
            <motion.img
              key={currentCampaignImage}
              src={currentCampaignImage}
              alt="Campanha"
              className="w-full h-full object-cover"
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              transition={{ duration: 0.3 }}
            />
          </AnimatePresence>
        </div>
        <div className="text-left">
          <p className="text-sm font-medium text-foreground">Criar Campanha</p>
          <p className="text-xs text-muted-foreground">Representa uma marca?</p>
        </div>
        <ChevronRight className="h-4 w-4 text-muted-foreground group-hover:text-primary transition-colors ml-2" />
      </button>
      
      <button 
        onClick={handleAccountClick}
        className="group flex items-center gap-3 px-5 py-3 rounded-xl border border-border bg-card/50 hover:bg-card hover:border-primary/30 transition-all duration-300"
      >
        <div className="w-10 h-10 rounded-full bg-gradient-to-br from-muted/50 to-muted/20 flex items-center justify-center shrink-0">
          <Wallet className="h-5 w-5 text-muted-foreground" />
        </div>
        <div className="text-left">
          <p className="text-sm font-medium text-foreground">Acessar Minha Conta</p>
        </div>
        <ChevronRight className="h-4 w-4 text-muted-foreground group-hover:text-primary transition-colors ml-2" />
      </button>
    </div>
  );
}
