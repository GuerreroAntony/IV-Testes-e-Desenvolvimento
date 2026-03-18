import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { 
  DollarSign, 
  Lock, 
  Edit2, 
  Save, 
  X, 
  Image, 
  Video, 
  Sparkles,
  TrendingUp,
  Users,
  Eye,
  Heart,
  Shield,
  Info,
  Settings2
} from "lucide-react";
import { 
  useInfluencerPricing, 
  useUpdateCustomPricing, 
  useUpdatePricingMetrics,
  useInitializePricing,
  formatPrice,
  getTierFromFollowers,
  PricingWithEffective
} from "@/hooks/useInfluencerPricing";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

interface InfluencerPricingTableProps {
  influencerId: string;
  influencerNiche: string;
  ownerType: "platform" | "user" | null;
  isOwner?: boolean;
}

interface PriceRowProps {
  label: string;
  icon: React.ReactNode;
  suggestedPrice: number;
  customPrice: number | null;
  isEditing: boolean;
  isPremium?: boolean;
  isLocked: boolean;
  onCustomPriceChange: (value: number | null) => void;
  editValue: string;
  onEditValueChange: (value: string) => void;
}

const PriceRow = ({
  label,
  icon,
  suggestedPrice,
  customPrice,
  isEditing,
  isPremium,
  isLocked,
  editValue,
  onEditValueChange,
}: PriceRowProps) => {
  const effectivePrice = customPrice !== null ? customPrice : suggestedPrice;
  const hasCustomPrice = customPrice !== null;

  return (
    <TableRow>
      <TableCell>
        <div className="flex items-center gap-2">
          {icon}
          <span className="font-medium">{label}</span>
          {isPremium && (
            <Badge variant="secondary" className="text-xs bg-gradient-to-r from-purple-500/20 to-pink-500/20 text-purple-700 dark:text-purple-300">
              <Sparkles className="h-3 w-3 mr-1" />
              Premium
            </Badge>
          )}
        </div>
      </TableCell>
      <TableCell className="text-right text-muted-foreground">
        {formatPrice(suggestedPrice)}
      </TableCell>
      <TableCell className="text-right">
        {isEditing && !isLocked ? (
          <div className="flex items-center justify-end gap-2">
            <span className="text-muted-foreground text-sm">R$</span>
            <Input
              type="number"
              step="0.01"
              min="0"
              value={editValue}
              onChange={(e) => onEditValueChange(e.target.value)}
              className="w-24 text-right"
              placeholder={suggestedPrice.toFixed(2)}
            />
          </div>
        ) : (
          <div className="flex items-center justify-end gap-2">
            <span className={hasCustomPrice ? "font-semibold text-primary" : ""}>
              {formatPrice(effectivePrice)}
            </span>
            {hasCustomPrice && (
              <Badge variant="outline" className="text-xs bg-blue-500/10 text-blue-600 border-blue-500/30">
                Customizado
              </Badge>
            )}
            {isLocked && (
              <Lock className="h-3.5 w-3.5 text-muted-foreground" />
            )}
          </div>
        )}
      </TableCell>
    </TableRow>
  );
};

export const InfluencerPricingTable = ({
  influencerId,
  influencerNiche,
  ownerType,
  isOwner = false,
}: InfluencerPricingTableProps) => {
  const { data: pricing, isLoading } = useInfluencerPricing(influencerId);
  const updatePricing = useUpdateCustomPricing();
  const updateMetrics = useUpdatePricingMetrics();
  const initializePricing = useInitializePricing();
  
  const [isEditing, setIsEditing] = useState(false);
  const [isMetricsDialogOpen, setIsMetricsDialogOpen] = useState(false);
  const [editPrices, setEditPrices] = useState({
    feed_post: "",
    story: "",
    feed_stories_pack: "",
    video_short: "",
    video_medium: "",
    video_long: "",
  });
  const [editMetrics, setEditMetrics] = useState({
    followers_count: "",
    avg_reach_percentage: "",
    engagement_rate: "",
    credibility_score: "",
  });

  const isPlatformOwned = ownerType === "platform" || !ownerType;
  const canEdit = !isPlatformOwned && isOwner;

  // Initialize pricing if it doesn't exist
  useEffect(() => {
    if (!isLoading && !pricing) {
      initializePricing.mutate({
        influencerId,
        niche: influencerNiche,
        followersCount: 0,
      });
    }
  }, [isLoading, pricing, influencerId, influencerNiche]);

  // Initialize edit metrics when pricing loads
  useEffect(() => {
    if (pricing) {
      setEditMetrics({
        followers_count: pricing.followers_count.toString(),
        avg_reach_percentage: pricing.avg_reach_percentage.toString(),
        engagement_rate: pricing.engagement_rate.toString(),
        credibility_score: pricing.credibility_score.toString(),
      });
    }
  }, [pricing]);

  // Initialize edit values when pricing loads
  useEffect(() => {
    if (pricing) {
      setEditPrices({
        feed_post: pricing.custom_price_feed_post?.toString() || "",
        story: pricing.custom_price_story?.toString() || "",
        feed_stories_pack: pricing.custom_price_feed_stories_pack?.toString() || "",
        video_short: pricing.custom_price_video_short?.toString() || "",
        video_medium: pricing.custom_price_video_medium?.toString() || "",
        video_long: pricing.custom_price_video_long?.toString() || "",
      });
    }
  }, [pricing]);

  const handleSave = () => {
    const customPrices = {
      feed_post: editPrices.feed_post ? parseFloat(editPrices.feed_post) : undefined,
      story: editPrices.story ? parseFloat(editPrices.story) : undefined,
      feed_stories_pack: editPrices.feed_stories_pack ? parseFloat(editPrices.feed_stories_pack) : undefined,
      video_short: editPrices.video_short ? parseFloat(editPrices.video_short) : undefined,
      video_medium: editPrices.video_medium ? parseFloat(editPrices.video_medium) : undefined,
      video_long: editPrices.video_long ? parseFloat(editPrices.video_long) : undefined,
    };

    const hasAnyCustom = Object.values(customPrices).some(v => v !== undefined);

    updatePricing.mutate({
      influencerId,
      customPrices,
      isCustom: hasAnyCustom,
    });
    setIsEditing(false);
  };

  const handleCancel = () => {
    if (pricing) {
      setEditPrices({
        feed_post: pricing.custom_price_feed_post?.toString() || "",
        story: pricing.custom_price_story?.toString() || "",
        feed_stories_pack: pricing.custom_price_feed_stories_pack?.toString() || "",
        video_short: pricing.custom_price_video_short?.toString() || "",
        video_medium: pricing.custom_price_video_medium?.toString() || "",
        video_long: pricing.custom_price_video_long?.toString() || "",
      });
    }
    setIsEditing(false);
  };

  const handleSaveMetrics = () => {
    updateMetrics.mutate({
      influencerId,
      metrics: {
        followers_count: editMetrics.followers_count ? parseInt(editMetrics.followers_count) : undefined,
        avg_reach_percentage: editMetrics.avg_reach_percentage ? parseFloat(editMetrics.avg_reach_percentage) : undefined,
        engagement_rate: editMetrics.engagement_rate ? parseFloat(editMetrics.engagement_rate) : undefined,
        credibility_score: editMetrics.credibility_score ? parseInt(editMetrics.credibility_score) : undefined,
      },
    });
    setIsMetricsDialogOpen(false);
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-4 w-72" />
        </CardHeader>
        <CardContent>
          <Skeleton className="h-64 w-full" />
        </CardContent>
      </Card>
    );
  }

  if (!pricing) {
    return (
      <Card>
        <CardContent className="py-8 text-center text-muted-foreground">
          <DollarSign className="h-8 w-8 mx-auto mb-2 opacity-50" />
          <p>Inicializando tabela de preços...</p>
        </CardContent>
      </Card>
    );
  }

  const { tier, label: tierLabel } = getTierFromFollowers(pricing.followers_count);

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <DollarSign className="h-5 w-5 text-primary" />
              Tabela de Preços
            </CardTitle>
            <CardDescription>
              Valores para criação de conteúdo com este influenciador
            </CardDescription>
          </div>
          <div className="flex items-center gap-2">
            {isPlatformOwned ? (
              <Badge variant="outline" className="bg-green-500/10 text-green-600 border-green-500/30">
                <Lock className="h-3 w-3 mr-1" />
                Preços Oficiais
              </Badge>
            ) : (
              <Badge variant="outline" className="bg-blue-500/10 text-blue-600 border-blue-500/30">
                <Edit2 className="h-3 w-3 mr-1" />
                Customizável
              </Badge>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Metrics Summary with Edit Button */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-medium text-muted-foreground">Métricas do Influenciador</h4>
            <Dialog open={isMetricsDialogOpen} onOpenChange={setIsMetricsDialogOpen}>
              <DialogTrigger asChild>
                <Button variant="ghost" size="sm" className="gap-1 h-7">
                  <Settings2 className="h-3.5 w-3.5" />
                  Editar Métricas
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Editar Métricas</DialogTitle>
                  <DialogDescription>
                    Atualize os dados do influenciador. Os preços serão recalculados automaticamente.
                  </DialogDescription>
                </DialogHeader>
                <div className="grid gap-4 py-4">
                  <div className="grid gap-2">
                    <Label htmlFor="followers">Seguidores</Label>
                    <Input
                      id="followers"
                      type="number"
                      min="0"
                      value={editMetrics.followers_count}
                      onChange={(e) => setEditMetrics(prev => ({ ...prev, followers_count: e.target.value }))}
                      placeholder="Ex: 50000"
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="reach">Alcance Médio (%)</Label>
                    <Input
                      id="reach"
                      type="number"
                      step="0.1"
                      min="0"
                      max="100"
                      value={editMetrics.avg_reach_percentage}
                      onChange={(e) => setEditMetrics(prev => ({ ...prev, avg_reach_percentage: e.target.value }))}
                      placeholder="Ex: 15"
                    />
                    <p className="text-xs text-muted-foreground">Porcentagem dos seguidores que veem seus posts</p>
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="engagement">Taxa de Engajamento (%)</Label>
                    <Input
                      id="engagement"
                      type="number"
                      step="0.1"
                      min="0"
                      max="100"
                      value={editMetrics.engagement_rate}
                      onChange={(e) => setEditMetrics(prev => ({ ...prev, engagement_rate: e.target.value }))}
                      placeholder="Ex: 3.5"
                    />
                    <p className="text-xs text-muted-foreground">Média de curtidas e comentários / seguidores</p>
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="credibility">Score de Credibilidade (0-100)</Label>
                    <Input
                      id="credibility"
                      type="number"
                      min="0"
                      max="100"
                      value={editMetrics.credibility_score}
                      onChange={(e) => setEditMetrics(prev => ({ ...prev, credibility_score: e.target.value }))}
                      placeholder="Ex: 75"
                    />
                  </div>
                </div>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setIsMetricsDialogOpen(false)}>
                    Cancelar
                  </Button>
                  <Button onClick={handleSaveMetrics} disabled={updateMetrics.isPending}>
                    <Save className="h-4 w-4 mr-1" />
                    Salvar Métricas
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
          
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <div className="flex items-center gap-2 p-3 rounded-lg bg-muted/50">
                    <Users className="h-4 w-4 text-blue-500" />
                    <div>
                      <p className="text-xs text-muted-foreground">Seguidores</p>
                      <p className="font-semibold">{pricing.followers_count.toLocaleString()}</p>
                    </div>
                  </div>
                </TooltipTrigger>
                <TooltipContent>
                  <p>Tier: {tierLabel}</p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>

            <div className="flex items-center gap-2 p-3 rounded-lg bg-muted/50">
              <Eye className="h-4 w-4 text-green-500" />
              <div>
                <p className="text-xs text-muted-foreground">Alcance</p>
                <p className="font-semibold">{pricing.avg_reach_percentage}%</p>
              </div>
            </div>

            <div className="flex items-center gap-2 p-3 rounded-lg bg-muted/50">
              <Heart className="h-4 w-4 text-pink-500" />
              <div>
                <p className="text-xs text-muted-foreground">Engajamento</p>
                <p className="font-semibold">{pricing.engagement_rate}%</p>
              </div>
            </div>

            <div className="flex items-center gap-2 p-3 rounded-lg bg-muted/50">
              <Shield className="h-4 w-4 text-purple-500" />
              <div>
                <p className="text-xs text-muted-foreground">Credibilidade</p>
                <p className="font-semibold">{pricing.credibility_score}/100</p>
              </div>
            </div>

            <div className="flex items-center gap-2 p-3 rounded-lg bg-muted/50">
              <TrendingUp className="h-4 w-4 text-orange-500" />
              <div>
                <p className="text-xs text-muted-foreground">Tier</p>
                <p className="font-semibold text-sm">{tierLabel}</p>
              </div>
            </div>
          </div>
        </div>

        <Separator />

        {/* Pricing Table */}
        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Tipo de Conteúdo</TableHead>
                <TableHead className="text-right">Preço Sugerido</TableHead>
                <TableHead className="text-right">Preço Final</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {/* Standard Content */}
              <PriceRow
                label="Post Feed (Imagem)"
                icon={<Image className="h-4 w-4 text-blue-500" />}
                suggestedPrice={pricing.price_feed_post}
                customPrice={pricing.custom_price_feed_post}
                isEditing={isEditing}
                isLocked={isPlatformOwned}
                editValue={editPrices.feed_post}
                onEditValueChange={(v) => setEditPrices(prev => ({ ...prev, feed_post: v }))}
                onCustomPriceChange={() => {}}
              />
              <PriceRow
                label="Stories (Imagem)"
                icon={<Image className="h-4 w-4 text-pink-500" />}
                suggestedPrice={pricing.price_story}
                customPrice={pricing.custom_price_story}
                isEditing={isEditing}
                isLocked={isPlatformOwned}
                editValue={editPrices.story}
                onEditValueChange={(v) => setEditPrices(prev => ({ ...prev, story: v }))}
                onCustomPriceChange={() => {}}
              />
              <PriceRow
                label="Pacote Feed + Stories"
                icon={<Image className="h-4 w-4 text-purple-500" />}
                suggestedPrice={pricing.price_feed_stories_pack}
                customPrice={pricing.custom_price_feed_stories_pack}
                isEditing={isEditing}
                isLocked={isPlatformOwned}
                editValue={editPrices.feed_stories_pack}
                onEditValueChange={(v) => setEditPrices(prev => ({ ...prev, feed_stories_pack: v }))}
                onCustomPriceChange={() => {}}
              />

              {/* Premium Content - Videos */}
              <PriceRow
                label="Vídeo Curto (4-6s)"
                icon={<Video className="h-4 w-4 text-red-500" />}
                suggestedPrice={pricing.price_video_short}
                customPrice={pricing.custom_price_video_short}
                isEditing={isEditing}
                isPremium
                isLocked={isPlatformOwned}
                editValue={editPrices.video_short}
                onEditValueChange={(v) => setEditPrices(prev => ({ ...prev, video_short: v }))}
                onCustomPriceChange={() => {}}
              />
              <PriceRow
                label="Vídeo Médio (8-12s)"
                icon={<Video className="h-4 w-4 text-orange-500" />}
                suggestedPrice={pricing.price_video_medium}
                customPrice={pricing.custom_price_video_medium}
                isEditing={isEditing}
                isPremium
                isLocked={isPlatformOwned}
                editValue={editPrices.video_medium}
                onEditValueChange={(v) => setEditPrices(prev => ({ ...prev, video_medium: v }))}
                onCustomPriceChange={() => {}}
              />
              <PriceRow
                label="Vídeo Longo (15-25s)"
                icon={<Video className="h-4 w-4 text-yellow-500" />}
                suggestedPrice={pricing.price_video_long}
                customPrice={pricing.custom_price_video_long}
                isEditing={isEditing}
                isPremium
                isLocked={isPlatformOwned}
                editValue={editPrices.video_long}
                onEditValueChange={(v) => setEditPrices(prev => ({ ...prev, video_long: v }))}
                onCustomPriceChange={() => {}}
              />
            </TableBody>
          </Table>
        </div>

        {/* Edit Actions */}
        {canEdit && (
          <div className="flex items-center justify-between">
            <Alert className="flex-1 mr-4">
              <Info className="h-4 w-4" />
              <AlertDescription className="text-sm">
                Esses valores são sugestões baseadas em métricas reais utilizadas pela plataforma 
                para maximizar a conversão de campanhas. Você pode ajustar os valores conforme sua estratégia.
              </AlertDescription>
            </Alert>
            
            {isEditing ? (
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={handleCancel}>
                  <X className="h-4 w-4 mr-1" />
                  Cancelar
                </Button>
                <Button size="sm" onClick={handleSave} disabled={updatePricing.isPending}>
                  <Save className="h-4 w-4 mr-1" />
                  Salvar
                </Button>
              </div>
            ) : (
              <Button variant="outline" size="sm" onClick={() => setIsEditing(true)}>
                <Edit2 className="h-4 w-4 mr-1" />
                Editar Preços
              </Button>
            )}
          </div>
        )}

        {isPlatformOwned && (
          <Alert className="bg-green-500/5 border-green-500/20">
            <Lock className="h-4 w-4 text-green-600" />
            <AlertDescription className="text-sm text-green-700 dark:text-green-300">
              Este influenciador é gerenciado pela plataforma. Os preços são calculados automaticamente 
              com base nas métricas e não podem ser alterados.
            </AlertDescription>
          </Alert>
        )}
      </CardContent>
    </Card>
  );
};
