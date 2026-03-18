import { motion } from "framer-motion";
import virtualInfluencerHero from "@/assets/virtual-influencer-hero-v5.png";

export function PioneerBadge() {
  return (
    <motion.div
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, delay: 0.1 }}
      className="flex flex-col items-center mb-8"
    >
      {/* Hero image conceitual */}
      <motion.img
        src={virtualInfluencerHero}
        alt="Transição do mundo real para o virtual - pessoa apertando a mão do seu influenciador digital"
        className="w-44 sm:w-56 h-auto mb-6 rounded-xl"
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.8, delay: 0.2 }}
      />
      
      <div className="text-center space-y-2">
        <h2 className="text-lg sm:text-xl font-semibold text-foreground">
          Bem-vindos a <span className="text-primary">Influencers Virtuais</span>!
        </h2>
        <p className="text-sm sm:text-base text-muted-foreground max-w-lg mx-auto">
          Somos a primeira agência de criação e gestão de{" "}
          <span className="text-foreground font-medium">Influenciadores Virtuais</span> e{" "}
          <span className="text-foreground font-medium">Gêmeos Digitais</span> do mundo!
        </p>
      </div>
    </motion.div>
  );
}
