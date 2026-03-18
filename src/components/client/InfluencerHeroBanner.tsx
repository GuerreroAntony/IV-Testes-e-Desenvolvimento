import { motion, AnimatePresence } from "framer-motion";
import { Users, Check, Heart } from "lucide-react";
import { InfluencerAvatar } from "@/components/ui/InfluencerAvatar";
import { displayHandle } from "@/lib/handleUtils";
import { cn } from "@/lib/utils";

interface InfluencerItem {
  id: string;
  name: string;
  handle: string | null;
  profile_photo_url: string | null;
  niche: string | null;
  language: string | null;
}

interface InfluencerHeroBannerProps {
  influencers: InfluencerItem[];
  selectedInfluencerId: string | null;
  onSelectInfluencer: (id: string) => void;
}

// Playful float animation — each avatar gets a unique rhythm
const floatVariants = [
  { y: [0, -6, 0], rotate: [0, 3, 0] },
  { y: [0, -8, 0], rotate: [0, -2, 0] },
  { y: [0, -5, 0], rotate: [0, 4, -1, 0] },
  { y: [0, -7, 0], rotate: [0, -3, 1, 0] },
  { y: [0, -4, 0], rotate: [0, 2, 0] },
  { y: [0, -9, 0], rotate: [0, -4, 0] },
];

export function InfluencerHeroBanner({
  influencers,
  selectedInfluencerId,
  onSelectInfluencer,
}: InfluencerHeroBannerProps) {
  const selected = influencers.find((i) => i.id === selectedInfluencerId) || influencers[0];
  const hasMultiple = influencers.length > 1;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: "easeOut" }}
      className="relative w-full overflow-hidden rounded-2xl"
    >
      {/* Warm gradient background */}
      <div className="absolute inset-0 bg-gradient-to-br from-primary/8 via-card to-accent/30" />
      
      {/* Subtle organic shapes */}
      <div className="absolute -top-20 -right-20 w-64 h-64 rounded-full bg-primary/5 blur-3xl" />
      <div className="absolute -bottom-16 -left-16 w-48 h-48 rounded-full bg-primary/4 blur-2xl" />
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-80 h-40 rounded-full bg-primary/3 blur-3xl" />

      {/* Dotted pattern for texture */}
      <div
        className="absolute inset-0 opacity-[0.03]"
        style={{
          backgroundImage: "radial-gradient(circle, hsl(var(--foreground)) 1px, transparent 1px)",
          backgroundSize: "24px 24px",
        }}
      />

      <div className="relative z-10 p-5 sm:p-7">
        {/* Top label */}
        <motion.div
          initial={{ opacity: 0, x: -10 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.15 }}
          className="flex items-center gap-2 mb-5"
        >
          <div className="h-7 w-7 rounded-full bg-primary/15 flex items-center justify-center">
            <Heart className="h-3.5 w-3.5 text-primary" fill="currentColor" />
          </div>
          <span className="text-muted-foreground text-xs font-medium tracking-wide">
            {hasMultiple
              ? "Selecione o seu influencer"
              : "Seu influenciador"}
          </span>
        </motion.div>

        {/* Avatar playground — all influencers shown together */}
        <div className="flex flex-wrap items-end gap-3 sm:gap-4 mb-2">
          {influencers.map((influencer, index) => {
            const isSelected = influencer.id === selectedInfluencerId;
            const floatAnim = floatVariants[index % floatVariants.length];

            return (
              <motion.button
                key={influencer.id}
                initial={{ opacity: 0, scale: 0.5, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                transition={{
                  delay: 0.1 + index * 0.08,
                  type: "spring",
                  stiffness: 260,
                  damping: 20,
                }}
                whileHover={{ scale: 1.08, y: -4 }}
                whileTap={{ scale: 0.95 }}
                onClick={() => onSelectInfluencer(influencer.id)}
                className={cn(
                  "relative flex flex-col items-center gap-1.5 group cursor-pointer",
                  "focus:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-xl p-1.5"
                )}
              >
                {/* Floating avatar */}
                <motion.div
                  animate={floatAnim}
                  transition={{
                    duration: 3 + index * 0.4,
                    repeat: Infinity,
                    ease: "easeInOut",
                  }}
                  className="relative"
                >
                  {/* Glow ring for selected */}
                  {isSelected && (
                    <motion.div
                      layoutId="influencer-glow"
                      className="absolute -inset-1 rounded-full bg-primary/25 blur-md"
                      transition={{ type: "spring", stiffness: 300, damping: 25 }}
                    />
                  )}

                  {/* Avatar with ring */}
                  <div
                    className={cn(
                      "relative rounded-full transition-all duration-300",
                      isSelected
                        ? "ring-[2.5px] ring-primary ring-offset-2 ring-offset-card"
                        : "ring-2 ring-border/50 group-hover:ring-primary/40"
                    )}
                  >
                    <InfluencerAvatar
                      photoUrl={influencer.profile_photo_url}
                      name={influencer.name}
                      size="lg"
                      className={cn(
                        "transition-all duration-300",
                        !isSelected && "opacity-70 group-hover:opacity-100"
                      )}
                    />
                  </div>

                  {/* Selection indicator */}
                  {isSelected && (
                    <motion.div
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      className="absolute -bottom-0.5 -right-0.5 h-5 w-5 rounded-full bg-primary flex items-center justify-center shadow-lg shadow-primary/30"
                    >
                      <Check className="h-3 w-3 text-primary-foreground" strokeWidth={3} />
                    </motion.div>
                  )}
                </motion.div>

                {/* Name label */}
                <span
                  className={cn(
                    "text-[11px] font-medium text-center max-w-[72px] truncate transition-colors",
                    isSelected ? "text-foreground" : "text-muted-foreground group-hover:text-foreground"
                  )}
                >
                  {influencer.name.split(" ")[0]}
                </span>
              </motion.button>
            );
          })}
        </div>

        {/* Selected influencer detail — subtle, not dominant */}
        <AnimatePresence mode="wait">
          {selected && (
            <motion.div
              key={selected.id}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.25 }}
              className="mt-3 pt-3 border-t border-border/40"
            >
              <div className="flex items-center gap-2 flex-wrap">
                <p className="text-sm text-foreground font-medium">
                  {selected.name}
                </p>
                <span className="text-muted-foreground text-xs">
                  {displayHandle(selected.handle)}
                </span>
                {selected.niche && (
                  <span className="px-2 py-0.5 rounded-md bg-primary/8 text-primary text-[10px] font-medium border border-primary/15">
                    {selected.niche}
                  </span>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}
