import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { formatMetricValue } from "@/hooks/useRealtimeSimMetrics";
import { Grid3X3, Film, Heart, MessageCircle, Play } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useMemo, useEffect, useRef } from "react";

// Separate component for video to handle autoplay properly
function AutoPlayVideo({ src }: { src: string }) {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    // Set properties and try to play
    video.muted = true;
    
    // Small delay to ensure video is ready
    const timeoutId = setTimeout(() => {
      video.play().catch(() => {
        // Browser blocked autoplay, ignore silently
      });
    }, 100);

    return () => clearTimeout(timeoutId);
  }, [src]);

  return (
    <video
      ref={videoRef}
      src={src}
      className="w-full h-full object-cover"
      autoPlay
      loop
      muted
      playsInline
      preload="metadata"
    />
  );
}

interface InstagramProfileCardProps {
  influencer: {
    id: string;
    name: string;
    handle: string;
    niche: string;
    profile_photo_url?: string | null;
    followers: number;
    reach: number;
    tier: string;
    engagementRate: number;
  };
  onClick: () => void;
}

export function InstagramProfileCard({ influencer, onClick }: InstagramProfileCardProps) {
  const initials = influencer.name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .substring(0, 2)
    .toUpperCase();

  // Fetch recent content items for this influencer (images and videos)
  const { data: contentItems } = useQuery({
    queryKey: ["influencer-content-grid", influencer.id],
    queryFn: async () => {
      // Fetch videos first
      const { data: videos } = await supabase
        .from("content_items")
        .select("id, visual_asset_url, video_asset_url, type, visual_seed")
        .eq("influencer_id", influencer.id)
        .not("video_asset_url", "is", null)
        .like("video_asset_url", "https://%")
        .order("created_at", { ascending: false })
        .limit(4);

      // Then fetch images
      const { data: images } = await supabase
        .from("content_items")
        .select("id, visual_asset_url, video_asset_url, type, visual_seed")
        .eq("influencer_id", influencer.id)
        .eq("visual_status", "VisualGenerated")
        .not("visual_asset_url", "is", null)
        .like("visual_asset_url", "https://%")
        .is("video_asset_url", null)
        .order("created_at", { ascending: false })
        .limit(9);

      // Combine and interleave videos with images
      const allVideos = videos || [];
      const allImages = images || [];
      const result: any[] = [];
      
      let vIdx = 0;
      let iIdx = 0;
      
      for (let i = 0; i < 9; i++) {
        // Place a video every 3rd position
        if (i % 3 === 0 && vIdx < allVideos.length) {
          result.push(allVideos[vIdx++]);
        } else if (iIdx < allImages.length) {
          result.push(allImages[iIdx++]);
        } else if (vIdx < allVideos.length) {
          result.push(allVideos[vIdx++]);
        }
      }
      
      return result;
    },
  });

  // Generate realistic stats
  const postsCount = useMemo(() => Math.floor(80 + Math.random() * 150), []);
  const followingCount = useMemo(() => Math.floor(200 + Math.random() * 400), []);

  // Generate random engagement for grid posts
  const gridStats = useMemo(() => 
    Array(9).fill(null).map(() => ({
      likes: Math.floor(500 + Math.random() * 3000),
      comments: Math.floor(10 + Math.random() * 200),
    })),
  []);

  // Get a bio based on niche
  const nichesBios: Record<string, string> = {
    Food: "🍕 Gastronomia | Receitas & Reviews\n📍 São Paulo, Brasil",
    Fitness: "💪 Treino & Lifestyle\n🏋️ Transformando vidas",
    Fashion: "👗 Moda & Estilo\n✨ Looks do dia | Tendências",
    Lifestyle: "🌟 Lifestyle & Bem-estar\n💫 Vivendo cada momento",
    Parenthood: "👨‍👩‍👧 Maternidade Real\n💕 Dicas & Experiências",
    Beauty: "💄 Beauty & Skincare\n✨ Tutoriais | Reviews",
    Travel: "✈️ Viagens & Aventuras\n🌍 Explorando o mundo",
    Tech: "💻 Tech & Inovação\n📱 Reviews | Tendências",
    Humor: "😂 Humor & Entretenimento\n🎭 Risadas garantidas",
    Education: "📚 Educação & Conhecimento\n🎓 Aprendendo sempre",
    Gaming: "🎮 Gaming & Streams\n🕹️ Gameplay | Reviews",
    Pets: "🐾 Pets & Animais\n🐕 Dicas | Momentos fofos",
    Religion: "🙏 Fé & Espiritualidade\n✨ Palavras de luz",
    Business: "💼 Negócios & Empreendedorismo\n📈 Dicas práticas",
    Wellness: "🧘 Bem-estar & Saúde Mental\n🌿 Equilíbrio & Paz",
  };

  const bio = nichesBios[influencer.niche] || "✨ Criador de conteúdo\n📍 Brasil";

  const gridItems = contentItems?.slice(0, 9) || [];
  const hasVideos = gridItems.some(item => item.type === "VideoShort");

  return (
    <div
      onClick={onClick}
      className="cursor-pointer group bg-white rounded-2xl overflow-hidden border border-zinc-200 hover:border-zinc-400 transition-all hover:scale-[1.02] shadow-lg"
    >
      {/* Instagram Header - iPhone style */}
      <div className="bg-white px-4 py-2.5 flex items-center justify-between border-b border-zinc-100">
        <div className="flex items-center gap-1">
          <svg className="w-4 h-4 text-zinc-900" viewBox="0 0 24 24" fill="currentColor">
            <path d="M12 2C6.477 2 2 6.477 2 12s4.477 10 10 10 10-4.477 10-10S17.523 2 12 2zm0 18c-4.411 0-8-3.589-8-8s3.589-8 8-8 8 3.589 8 8-3.589 8-8 8z"/>
          </svg>
          <span className="text-zinc-900 text-sm font-semibold">{influencer.name}</span>
          <svg className="w-4 h-4 text-blue-500" viewBox="0 0 24 24" fill="currentColor">
            <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41L9 16.17z"/>
          </svg>
        </div>
        <div className="flex items-center gap-3">
          <svg className="w-6 h-6 text-zinc-900" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          <svg className="w-6 h-6 text-zinc-900" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </div>
      </div>

      {/* Profile Section - Instagram layout */}
      <div className="px-4 pt-3 pb-3 bg-white">
        <div className="flex items-center gap-6">
          {/* Avatar with story ring */}
          <div className="relative flex-shrink-0">
            <div className="p-[3px] rounded-full bg-gradient-to-tr from-yellow-400 via-red-500 to-purple-600">
              <div className="p-[2px] rounded-full bg-white">
                <Avatar className="h-20 w-20">
                  <AvatarImage src={influencer.profile_photo_url || ""} alt={influencer.name} className="object-cover" />
                  <AvatarFallback className="bg-zinc-100 text-zinc-600 text-xl">{initials}</AvatarFallback>
                </Avatar>
              </div>
            </div>
          </div>

          {/* Stats - Instagram style */}
          <div className="flex-1 flex justify-around">
            <div className="text-center">
              <p className="text-zinc-900 font-bold text-lg">{postsCount}</p>
              <p className="text-zinc-500 text-xs">publicações</p>
            </div>
            <div className="text-center">
              <p className="text-zinc-900 font-bold text-lg">{formatMetricValue(influencer.followers)}</p>
              <p className="text-zinc-500 text-xs">seguidores</p>
            </div>
            <div className="text-center">
              <p className="text-zinc-900 font-bold text-lg">{followingCount}</p>
              <p className="text-zinc-500 text-xs">seguindo</p>
            </div>
          </div>
        </div>

        {/* Name and Bio */}
        <div className="mt-3">
          <p className="text-zinc-900 font-semibold text-sm">{influencer.name}</p>
          <p className="text-zinc-600 text-xs mt-0.5 whitespace-pre-line leading-relaxed">{bio}</p>
        </div>

        {/* Action Buttons - Instagram style */}
        <div className="mt-3 flex gap-1.5">
          <button className="flex-1 bg-blue-500 hover:bg-blue-600 text-white text-sm font-semibold py-1.5 px-4 rounded-lg transition-colors">
            Seguir
          </button>
          <button className="flex-1 bg-zinc-100 hover:bg-zinc-200 text-zinc-900 text-sm font-semibold py-1.5 px-4 rounded-lg transition-colors">
            Mensagem
          </button>
        </div>
      </div>

      {/* Tabs - Instagram style */}
      <div className="grid grid-cols-2 border-t border-zinc-200 bg-white">
        <div className="flex items-center justify-center py-2.5 border-b-2 border-zinc-900">
          <Grid3X3 className="w-6 h-6 text-zinc-900" />
        </div>
        <div className="flex items-center justify-center py-2.5">
          <Film className="w-6 h-6 text-zinc-300" />
        </div>
      </div>

      {/* Content Grid - Instagram 3x3 style with real content */}
      <div className="grid grid-cols-3 gap-[1px] bg-zinc-200">
        {gridItems.length > 0 ? (
          gridItems.map((item, i) => (
            <div
              key={item.id}
              className="aspect-square bg-zinc-100 relative overflow-hidden group/item"
            >
              {item.video_asset_url ? (
                <>
                  <AutoPlayVideo src={item.video_asset_url} />
                  <div className="absolute top-2 right-2">
                    <Play className="w-4 h-4 text-white drop-shadow-lg fill-white" />
                  </div>
                </>
              ) : (
                <img
                  src={item.visual_asset_url || ""}
                  alt=""
                  className="w-full h-full object-cover"
                  loading="lazy"
                />
              )}
              {/* Hover overlay with engagement */}
              <div className="absolute inset-0 bg-black/50 opacity-0 group-hover/item:opacity-100 transition-opacity flex items-center justify-center gap-4">
                <div className="flex items-center gap-1 text-white text-sm font-semibold">
                  <Heart className="w-4 h-4 fill-white" />
                  <span>{formatMetricValue(gridStats[i]?.likes || 0)}</span>
                </div>
                <div className="flex items-center gap-1 text-white text-sm font-semibold">
                  <MessageCircle className="w-4 h-4 fill-white" />
                  <span>{gridStats[i]?.comments || 0}</span>
                </div>
              </div>
            </div>
          ))
        ) : (
          // Fallback with profile photo variations if no content
          [...Array(6)].map((_, i) => (
            <div
              key={i}
              className="aspect-square bg-zinc-100 relative overflow-hidden"
            >
              {influencer.profile_photo_url && (
                <img
                  src={influencer.profile_photo_url}
                  alt=""
                  className="w-full h-full object-cover"
                  style={{ 
                    filter: `hue-rotate(${i * 40}deg) saturate(${0.8 + i * 0.1})`,
                    transform: `scale(${1 + i * 0.05})`
                  }}
                />
              )}
            </div>
          ))
        )}
      </div>

      {/* Bottom bar - engagement rate badge */}
      <div className="bg-gradient-to-r from-purple-500/10 to-pink-500/10 px-4 py-2 flex items-center justify-between border-t border-zinc-200">
        <span className="text-xs text-zinc-500">Taxa de engajamento</span>
        <span className="text-sm font-bold text-zinc-900">{influencer.engagementRate.toFixed(1)}%</span>
      </div>
    </div>
  );
}
