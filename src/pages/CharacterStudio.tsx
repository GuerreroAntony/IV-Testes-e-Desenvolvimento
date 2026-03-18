import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { SidebarProvider } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/layout/AppSidebar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Plus, Search, Sparkles, Palette, BookOpen, Film } from "lucide-react";
import { useCharacterProfiles, CharacterWithInfluencer } from "@/hooks/useCharacterProfiles";

const CATEGORY_LABELS: Record<string, string> = {
  mascot: "Mascote",
  alien: "Alienígena",
  cartoon: "Cartoon",
  educational: "Educacional",
  kids: "Infantil",
  fantasy: "Fantasia",
  animal: "Animal",
  "sci-fi": "Sci-Fi",
  brand_character: "Personagem de Marca",
  custom: "Personalizado",
};

const CATEGORY_COLORS: Record<string, string> = {
  mascot: "bg-yellow-500/10 text-yellow-600 border-yellow-500/30",
  alien: "bg-green-500/10 text-green-600 border-green-500/30",
  cartoon: "bg-blue-500/10 text-blue-600 border-blue-500/30",
  educational: "bg-purple-500/10 text-purple-600 border-purple-500/30",
  kids: "bg-pink-500/10 text-pink-600 border-pink-500/30",
  fantasy: "bg-indigo-500/10 text-indigo-600 border-indigo-500/30",
  animal: "bg-amber-500/10 text-amber-600 border-amber-500/30",
  "sci-fi": "bg-cyan-500/10 text-cyan-600 border-cyan-500/30",
  brand_character: "bg-red-500/10 text-red-600 border-red-500/30",
  custom: "bg-gray-500/10 text-gray-600 border-gray-500/30",
};

function CharacterCard({ character }: { character: CharacterWithInfluencer }) {
  const navigate = useNavigate();

  return (
    <Card
      className="group cursor-pointer border-border/50 hover:border-primary/30 hover:shadow-lg transition-all duration-300 overflow-hidden"
      onClick={() => navigate(`/character-studio/${character.id}`)}
    >
      <div className="aspect-square bg-gradient-to-br from-muted to-muted/50 relative overflow-hidden">
        {character.influencer?.profile_photo_url ? (
          <img
            src={character.influencer.profile_photo_url}
            alt={character.character_name}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <Sparkles className="h-16 w-16 text-muted-foreground/30" />
          </div>
        )}
        <div className="absolute top-2 right-2">
          <Badge variant="outline" className={`text-[10px] ${CATEGORY_COLORS[character.category] || CATEGORY_COLORS.custom}`}>
            {CATEGORY_LABELS[character.category] || character.category}
          </Badge>
        </div>
        <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/70 to-transparent p-3">
          <p className="text-white font-semibold text-sm truncate">{character.character_name}</p>
          {character.universe_name && (
            <p className="text-white/70 text-[11px] truncate">{character.universe_name}</p>
          )}
        </div>
      </div>
      <CardContent className="p-3 space-y-2">
        <p className="text-xs text-muted-foreground line-clamp-2">
          {character.short_description || "Sem descrição"}
        </p>
        <div className="flex items-center gap-1.5">
          <Badge variant={character.status === "active" ? "default" : "secondary"} className="text-[10px]">
            {character.status === "active" ? "Ativo" : character.status === "draft" ? "Rascunho" : "Arquivado"}
          </Badge>
          {character.continuity_preset === "ultra_consistent" && (
            <Badge variant="outline" className="text-[10px] bg-primary/5 text-primary border-primary/20">
              Ultra Consistente
            </Badge>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

function CharacterStudioContent() {
  const navigate = useNavigate();
  const { data: characters, isLoading } = useCharacterProfiles();
  const [search, setSearch] = useState("");

  const filtered = (characters || []).filter(
    (c) =>
      c.character_name.toLowerCase().includes(search.toLowerCase()) ||
      (c.universe_name || "").toLowerCase().includes(search.toLowerCase()) ||
      (c.category || "").toLowerCase().includes(search.toLowerCase())
  );

  return (
    <SidebarProvider>
      <div className="flex min-h-screen w-full bg-background">
        <AppSidebar />
        <main className="flex-1 overflow-auto">
          <div className="p-6 max-w-7xl mx-auto space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div>
                <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
                  <Sparkles className="h-6 w-6 text-primary" />
                  Character Studio
                </h1>
                <p className="text-sm text-muted-foreground mt-1">
                  Crie e gerencie personagens fictícios, mascotes e cartoons
                </p>
              </div>
              <Button onClick={() => navigate("/character-studio/create")} className="gap-2">
                <Plus className="h-4 w-4" />
                Criar Personagem
              </Button>
            </div>

            {/* Quick Stats */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <Card className="p-4">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-primary" />
                  <span className="text-sm text-muted-foreground">Personagens</span>
                </div>
                <p className="text-2xl font-bold mt-1">{characters?.length || 0}</p>
              </Card>
              <Card className="p-4">
                <div className="flex items-center gap-2">
                  <Palette className="h-4 w-4 text-blue-500" />
                  <span className="text-sm text-muted-foreground">Ativos</span>
                </div>
                <p className="text-2xl font-bold mt-1">
                  {characters?.filter((c) => c.status === "active").length || 0}
                </p>
              </Card>
              <Card className="p-4">
                <div className="flex items-center gap-2">
                  <BookOpen className="h-4 w-4 text-purple-500" />
                  <span className="text-sm text-muted-foreground">Universos</span>
                </div>
                <p className="text-2xl font-bold mt-1">
                  {new Set(characters?.map((c) => c.universe_name).filter(Boolean)).size}
                </p>
              </Card>
              <Card className="p-4">
                <div className="flex items-center gap-2">
                  <Film className="h-4 w-4 text-amber-500" />
                  <span className="text-sm text-muted-foreground">Rascunhos</span>
                </div>
                <p className="text-2xl font-bold mt-1">
                  {characters?.filter((c) => c.status === "draft").length || 0}
                </p>
              </Card>
            </div>

            {/* Search */}
            <div className="relative max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Buscar personagens..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>

            {/* Grid */}
            {isLoading ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
                {[...Array(8)].map((_, i) => (
                  <Card key={i} className="animate-pulse">
                    <div className="aspect-square bg-muted" />
                    <CardContent className="p-3 space-y-2">
                      <div className="h-3 bg-muted rounded w-3/4" />
                      <div className="h-3 bg-muted rounded w-1/2" />
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : filtered.length === 0 ? (
              <Card className="p-12 text-center">
                <Sparkles className="h-12 w-12 text-muted-foreground/30 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-foreground mb-2">
                  {search ? "Nenhum personagem encontrado" : "Nenhum personagem criado"}
                </h3>
                <p className="text-sm text-muted-foreground mb-4">
                  {search
                    ? "Tente buscar com outros termos"
                    : "Crie seu primeiro personagem fictício, mascote ou cartoon"}
                </p>
                {!search && (
                  <Button onClick={() => navigate("/character-studio/create")} className="gap-2">
                    <Plus className="h-4 w-4" />
                    Criar Personagem
                  </Button>
                )}
              </Card>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
                {filtered.map((character) => (
                  <CharacterCard key={character.id} character={character} />
                ))}
              </div>
            )}
          </div>
        </main>
      </div>
    </SidebarProvider>
  );
}

export default function CharacterStudio() {
  return <CharacterStudioContent />;
}
