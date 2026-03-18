import { Heart, MessageCircle, Send, Bookmark, MoreHorizontal, Play } from "lucide-react";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface ContentPreviewMockProps {
  type: "feed" | "story";
  imageUrl: string | null;
  influencerName: string;
  handle: string;
  niche?: string;
  caption?: string;
  className?: string;
}

const PLACEHOLDER_CAPTIONS: Record<string, string> = {
  Food: "Momentos deliciosos que aquecem a alma 🍝✨ Quem mais ama uma boa refeição caseira?",
  Fitness: "Transformação começa com consistência 💪 Cada treino conta, cada passo importa.",
  Fashion: "Estilo é a forma mais simples de dizer quem você é sem precisar falar ✨👗",
  Beauty: "Beleza é atitude. E hoje a atitude está no máximo! 💄💕",
  Travel: "Explorando novos horizontes, colecionando memórias 🌍✈️ Qual seu próximo destino?",
  Lifestyle: "Vivendo cada momento com gratidão e intensidade 🌟 A vida é feita de pequenos detalhes.",
  Tech: "O futuro já chegou. Você está preparado? 🚀💡 #inovação #tecnologia",
  Parenthood: "Ser pai/mãe é descobrir um amor que não cabe no peito 💕👶",
  Pets: "Quem resiste a essa carinha? 🐾💕 Pets são família!",
  Gaming: "Level up! 🎮 Quando você joga com paixão, todo game vira aventura épica.",
  Humor: "Rir é o melhor remédio e eu sou a farmácia! 😂🤣",
  default: "Cada dia é uma nova oportunidade de brilhar ✨ O que você está criando hoje?"
};

const PLACEHOLDER_STORY_TEXTS: Record<string, string> = {
  Food: "Receita do dia 👨‍🍳",
  Fitness: "Treino do dia 💪",
  Fashion: "Look do dia ✨",
  Beauty: "Rotina de skincare 💕",
  Travel: "Diário de viagem 🌍",
  Lifestyle: "Momento zen 🧘",
  Tech: "Tech tip 💡",
  Parenthood: "Momento família 💕",
  Pets: "Pet do dia 🐾",
  Gaming: "Gaming time 🎮",
  Humor: "Meme do dia 😂",
  default: "Novo post! 📸"
};

export function ContentPreviewMock({
  type,
  imageUrl,
  influencerName,
  handle,
  niche = "default",
  caption,
  className
}: ContentPreviewMockProps) {
  const displayCaption = caption || PLACEHOLDER_CAPTIONS[niche] || PLACEHOLDER_CAPTIONS.default;
  const storyText = PLACEHOLDER_STORY_TEXTS[niche] || PLACEHOLDER_STORY_TEXTS.default;
  
  if (type === "story") {
    return (
      <div className={cn("relative w-full max-w-[180px] mx-auto", className)}>
        {/* Story Container */}
        <div className="relative aspect-[9/16] rounded-2xl overflow-hidden bg-gradient-to-b from-black/20 to-black/60 shadow-xl">
          {/* Background Image */}
          {imageUrl ? (
            <img 
              src={imageUrl} 
              alt="Story preview"
              className="absolute inset-0 w-full h-full object-cover"
            />
          ) : (
            <div className="absolute inset-0 bg-gradient-to-br from-primary/30 to-primary/60" />
          )}
          
          {/* Overlay gradient */}
          <div className="absolute inset-0 bg-gradient-to-b from-black/30 via-transparent to-black/60" />
          
          {/* Top bar */}
          <div className="absolute top-0 left-0 right-0 p-3">
            {/* Progress bar */}
            <div className="h-0.5 bg-white/30 rounded-full mb-2">
              <div className="h-full w-1/3 bg-white rounded-full" />
            </div>
            
            {/* User info */}
            <div className="flex items-center gap-2">
              <Avatar className="h-8 w-8 border-2 border-white">
                <AvatarImage src={imageUrl || undefined} />
                <AvatarFallback className="bg-primary text-primary-foreground text-xs">
                  {influencerName.charAt(0)}
                </AvatarFallback>
              </Avatar>
              <div className="flex-1">
                <p className="text-white text-xs font-semibold truncate">{handle}</p>
                <p className="text-white/70 text-[10px]">2h</p>
              </div>
            </div>
          </div>
          
          {/* Center content */}
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="text-center px-4">
              <p className="text-white text-lg font-bold drop-shadow-lg">{storyText}</p>
            </div>
          </div>
          
          {/* Bottom actions */}
          <div className="absolute bottom-0 left-0 right-0 p-3">
            <div className="flex items-center gap-2">
              <div className="flex-1 h-8 rounded-full border border-white/50 flex items-center px-3">
                <span className="text-white/70 text-xs">Enviar mensagem</span>
              </div>
              <Heart className="h-6 w-6 text-white" />
              <Send className="h-6 w-6 text-white" />
            </div>
          </div>
        </div>
        
        {/* Example label */}
        <Badge 
          variant="secondary" 
          className="absolute -top-2 left-1/2 -translate-x-1/2 bg-amber-500/90 text-white border-0 text-[10px] whitespace-nowrap"
        >
          Exemplo
        </Badge>
      </div>
    );
  }
  
  // Feed Post
  return (
    <div className={cn("relative w-full max-w-[280px] mx-auto", className)}>
      <div className="bg-card border border-border rounded-xl overflow-hidden shadow-lg">
        {/* Header */}
        <div className="flex items-center gap-3 p-3">
          <Avatar className="h-9 w-9 border-2 border-primary/20">
            <AvatarImage src={imageUrl || undefined} />
            <AvatarFallback className="bg-primary/10 text-primary text-sm">
              {influencerName.charAt(0)}
            </AvatarFallback>
          </Avatar>
          <div className="flex-1 min-w-0">
            <p className="font-semibold text-sm text-foreground truncate">{handle}</p>
            <p className="text-xs text-muted-foreground">Patrocinado</p>
          </div>
          <MoreHorizontal className="h-5 w-5 text-muted-foreground" />
        </div>
        
        {/* Image */}
        <div className="relative aspect-square bg-muted">
          {imageUrl ? (
            <img 
              src={imageUrl} 
              alt="Post preview"
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-primary/20 to-primary/40 flex items-center justify-center">
              <Play className="h-12 w-12 text-primary/50" />
            </div>
          )}
        </div>
        
        {/* Actions */}
        <div className="p-3 space-y-2">
          <div className="flex items-center gap-4">
            <Heart className="h-6 w-6 text-foreground" />
            <MessageCircle className="h-6 w-6 text-foreground" />
            <Send className="h-6 w-6 text-foreground" />
            <Bookmark className="h-6 w-6 text-foreground ml-auto" />
          </div>
          
          {/* Likes */}
          <p className="text-sm font-semibold text-foreground">2.847 curtidas</p>
          
          {/* Caption */}
          <p className="text-sm text-foreground line-clamp-2">
            <span className="font-semibold">{handle}</span>{" "}
            {displayCaption}
          </p>
          
          {/* Comments */}
          <p className="text-xs text-muted-foreground">Ver todos os 48 comentários</p>
        </div>
      </div>
      
      {/* Example label */}
      <Badge 
        variant="secondary" 
        className="absolute -top-2 left-1/2 -translate-x-1/2 bg-amber-500/90 text-white border-0 text-xs whitespace-nowrap z-10"
      >
        Exemplo ilustrativo
      </Badge>
    </div>
  );
}
