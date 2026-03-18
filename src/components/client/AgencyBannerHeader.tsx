import { motion } from "framer-motion";
import { Sparkles } from "lucide-react";
import agencyBannerVideo from "@/assets/agency-banner-video.mp4";
import agencyBannerImg from "@/assets/agency-banner.jpg";
import { useVideoAutoplay } from "@/hooks/useVideoAutoplay";

interface AgencyBannerHeaderProps {
  title?: string;
  subtitle?: string;
}

export function AgencyBannerHeader({ 
  title = "Sua Agência", 
  subtitle = "Crie peças digitais, impressas e campanhas com IA — tudo em um só lugar." 
}: AgencyBannerHeaderProps) {
  const { videoRef, isPlaying } = useVideoAutoplay();

  return (
    <div className="relative w-full overflow-hidden min-h-[140px] sm:min-h-[160px]">
      {/* Layer 1 — Static image — always visible instantly */}
      <img
        src={agencyBannerImg}
        alt=""
        className="absolute inset-0 w-full h-full object-cover"
      />

      {/* Layer 2 — Video (opacity controlled, starts invisible) */}
      <div className="absolute inset-0 overflow-hidden" style={{ zIndex: 0 }}>
        <video
          ref={videoRef}
          src={agencyBannerVideo}
          autoPlay
          loop
          muted
          playsInline
          controls={false}
          preload="auto"
          disablePictureInPicture
          disableRemotePlayback
          controlsList="nodownload nofullscreen noremoteplayback noplaybackrate"
          className="w-full h-full object-cover"
          style={{
            opacity: isPlaying ? 1 : 0,
            transition: "opacity 0.6s ease-out",
            pointerEvents: "none",
            WebkitAppearance: "none",
          }}
        />
      </div>

      {/* Layer 3 — Gradient overlay */}
      <div className="absolute inset-0 z-[1] bg-gradient-to-r from-black/75 via-black/45 to-black/25" />

      {/* Layer 4 — Content */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: "easeOut" }}
        className="relative z-10 p-5 sm:p-6"
      >
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <div className="h-7 w-7 rounded-lg bg-white/20 backdrop-blur-sm flex items-center justify-center">
              <Sparkles className="h-3.5 w-3.5 text-white" />
            </div>
            <span className="text-white/70 text-[10px] font-medium uppercase tracking-widest">
              Hub Criativo
            </span>
            <span className="px-2 py-0.5 rounded-full bg-white/20 backdrop-blur-sm text-white text-[9px] font-bold uppercase tracking-wider">
              Beta
            </span>
          </div>
          <h1 className="text-white text-lg sm:text-xl font-bold">{title}</h1>
          <p className="text-white/50 text-xs sm:text-sm max-w-md">{subtitle}</p>
        </div>
      </motion.div>
    </div>
  );
}
