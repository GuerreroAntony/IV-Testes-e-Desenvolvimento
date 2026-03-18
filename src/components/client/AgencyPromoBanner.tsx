import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Sparkles, ArrowRight } from "lucide-react";
import agencyBannerVideo from "@/assets/agency-banner-video.mp4";
import agencyBannerImg from "@/assets/agency-banner.jpg";
import { useVideoAutoplay } from "@/hooks/useVideoAutoplay";

export function AgencyPromoBanner() {
  const navigate = useNavigate();
  const { videoRef, isPlaying } = useVideoAutoplay();

  return (
    <motion.button
      onClick={() => navigate("/client/agency")}
      whileHover={{ scale: 1.01, y: -2 }}
      whileTap={{ scale: 0.99 }}
      className="relative w-full overflow-hidden rounded-2xl group cursor-pointer text-left min-h-[140px] sm:min-h-[160px]"
    >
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
      <div className="relative z-10 flex items-center justify-between p-5 sm:p-6">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-lg bg-white/20 backdrop-blur-sm flex items-center justify-center">
              <Sparkles className="h-4 w-4 text-white" />
            </div>
            <span className="text-white/70 text-xs font-medium uppercase tracking-widest">
              Hub Criativo
            </span>
            <span className="px-2 py-0.5 rounded-full bg-white/20 backdrop-blur-sm text-white text-[10px] font-bold uppercase tracking-wider">
              Beta
            </span>
          </div>
          <h3 className="text-white text-xl sm:text-2xl font-bold">
            Sua Agência
          </h3>
          <p className="text-white/60 text-sm max-w-md">
            Crie peças digitais, impressas e campanhas com IA — tudo em um só lugar.
          </p>
        </div>
        <div className="flex items-center gap-2 text-white font-semibold text-sm bg-white/15 backdrop-blur-sm px-3 py-2 sm:px-4 sm:py-2.5 rounded-xl group-hover:bg-white/25 transition-colors">
          Acessar
          <ArrowRight className="h-4 w-4 group-hover:translate-x-1 transition-transform" />
        </div>
      </div>
    </motion.button>
  );
}
