import { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { ArrowLeft, Target, Sparkles, Check, Loader2, Users, FileText, Video, RefreshCw, Eye, Edit2, X, BarChart3, LayoutList, ZoomIn, Trash2 } from "lucide-react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { useCampaign, useCampaignInfluencers, useCampaignContent, useGenerateCampaign, useApproveCampaign } from "@/hooks/useCampaigns";
import { getAdminSessionToken } from "@/lib/adminSession";
import { useLanguage } from "@/contexts/LanguageContext";
import { format } from "date-fns";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { CampaignMetricsPanel } from "@/components/campaign/CampaignMetricsPanel";
import { InfluencerMetricsCard } from "@/components/campaign/InfluencerMetricsCard";

// Import demo campaign images for local assets
import pizzahutImage from "@/assets/demo-campaigns/pizzahut-luca.png";
import krispykremeImage from "@/assets/demo-campaigns/krispykreme-ana.png";
import morumbiImage from "@/assets/demo-campaigns/morumbi-sofia.png";
import volkswagenImage from "@/assets/demo-campaigns/volkswagen-daniel.png";
import gatoradeImage from "@/assets/demo-campaigns/gatorade-leo.png";

// Map demo content IDs to their imported images
const DEMO_IMAGE_MAP: Record<string, string> = {
  "b0000001-0001-4000-8000-000000000001": pizzahutImage,
  "b0000001-0002-4000-8000-000000000002": krispykremeImage,
  "b0000001-0003-4000-8000-000000000003": morumbiImage,
  "b0000001-0004-4000-8000-000000000004": volkswagenImage,
  "b0000001-0005-4000-8000-000000000005": gatoradeImage,
};

const CampaignDetail = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { language } = useLanguage();
  const isPtBr = language === 'pt-BR';

  const { data: campaign, isLoading: loadingCampaign } = useCampaign(id);
  const { data: campaignInfluencers, isLoading: loadingInfluencers } = useCampaignInfluencers(id);
  const { data: campaignContent, isLoading: loadingContent } = useCampaignContent(id);
  
  const generateCampaign = useGenerateCampaign();
  const approveCampaign = useApproveCampaign();

  const [editingContentId, setEditingContentId] = useState<string | null>(null);
  const [editedText, setEditedText] = useState("");
  const [activeView, setActiveView] = useState<'metrics' | 'content'>('metrics');
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const handleDeleteContent = async (contentId: string) => {
    try {
      setDeletingId(contentId);
      const sessionToken = getAdminSessionToken();
      if (!sessionToken) {
        toast.error("Sessão admin não encontrada");
        return;
      }
      const { error } = await supabase
        .from("content_items")
        .delete()
        .eq("id", contentId);
      if (error) throw error;
      toast.success("Conteúdo excluído com sucesso!");
      queryClient.invalidateQueries({ queryKey: ["campaign-content"] });
    } catch (err: any) {
      toast.error(`Erro ao excluir: ${err.message}`);
    } finally {
      setDeletingId(null);
    }
  };

  const handleGenerate = async () => {
    if (!id) return;
    await generateCampaign.mutateAsync(id);
  };

  const handleApproveAll = async () => {
    if (!id) return;
    await approveCampaign.mutateAsync({ campaignId: id });
  };

  const handleApproveInfluencer = async (influencerId: string) => {
    if (!id) return;
    await approveCampaign.mutateAsync({ campaignId: id, influencerId });
  };

  const startEditing = (contentId: string, currentText: string) => {
    setEditingContentId(contentId);
    setEditedText(currentText);
  };

  const saveEdit = async (contentId: string) => {
    const { error } = await supabase
      .from('content_items')
      .update({ caption_v1: editedText })
      .eq('id', contentId);

    if (error) {
      toast.error(isPtBr ? "Erro ao salvar" : "Failed to save");
    } else {
      toast.success(isPtBr ? "Conteúdo atualizado" : "Content updated");
      queryClient.invalidateQueries({ queryKey: ["campaign-content", id] });
    }
    setEditingContentId(null);
  };

  const getStatusColor = (status: string) => {
    switch (status?.toLowerCase()) {
      case 'draft': return 'secondary';
      case 'generated': return 'warning';
      case 'approved':
      case 'active': return 'default';
      case 'published': return 'default';
      default: return 'secondary';
    }
  };

  // Group content by influencer
  const contentByInfluencer = campaignContent?.reduce((acc, item) => {
    const infId = item.influencer_id;
    if (!acc[infId]) {
      acc[infId] = {
        influencer: item.influencer,
        items: []
      };
    }
    acc[infId].items.push(item);
    return acc;
  }, {} as Record<string, { influencer: any; items: any[] }>) || {};

  const isLoading = loadingCampaign || loadingInfluencers || loadingContent;
  const hasContent = campaignContent && campaignContent.length > 0;
  const hasInfluencers = campaignInfluencers && campaignInfluencers.length > 0;

  if (isLoading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center min-h-[400px]">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      </DashboardLayout>
    );
  }

  if (!campaign) {
    return (
      <DashboardLayout>
        <div className="space-y-6">
          <Button variant="ghost" onClick={() => navigate("/campaigns")} className="gap-2">
            <ArrowLeft className="h-4 w-4" />
            {isPtBr ? "Voltar" : "Back"}
          </Button>
          <Card>
            <CardContent className="py-12 text-center">
              <Target className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" />
              <p className="text-lg font-medium">{isPtBr ? "Campanha não encontrada" : "Campaign not found"}</p>
              <p className="text-sm text-muted-foreground mt-2">
                {isPtBr ? "A campanha solicitada não existe" : "The requested campaign does not exist"}
              </p>
            </CardContent>
          </Card>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-6 animate-fade-in">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="icon" onClick={() => navigate("/campaigns")}>
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <div>
              <div className="flex items-center gap-3">
                <h1 className="text-2xl font-semibold tracking-tight">{campaign.name}</h1>
                <Badge variant={getStatusColor(campaign.status) === 'default' ? 'default' : 'secondary'}>
                  {campaign.status}
                </Badge>
              </div>
              {campaign.brand_name && (
                <p className="text-muted-foreground text-sm mt-1">{campaign.brand_name}</p>
              )}
            </div>
          </div>
        {/* Hide action buttons for B2C campaigns - they use the wizard flow */}
          {campaign.campaign_type !== 'B2C' && (
            <div className="flex gap-2">
              {campaign.status === 'Draft' && hasInfluencers && (
                <Button onClick={handleGenerate} disabled={generateCampaign.isPending} className="gap-2">
                  {generateCampaign.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Sparkles className="h-4 w-4" />
                  )}
                  {isPtBr ? "Gerar Conteúdo" : "Generate Content"}
                </Button>
              )}
              {campaign.status === 'Generated' && hasContent && (
                <Button onClick={handleApproveAll} disabled={approveCampaign.isPending} className="gap-2">
                  {approveCampaign.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Check className="h-4 w-4" />
                  )}
                  {isPtBr ? "Aprovar Tudo" : "Approve All"}
                </Button>
              )}
            </div>
          )}
        </div>

        {/* View Toggle */}
        <div className="flex items-center gap-2">
          <Button
            variant={activeView === 'metrics' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setActiveView('metrics')}
            className="gap-2"
          >
            <BarChart3 className="h-4 w-4" />
            {isPtBr ? "Métricas" : "Metrics"}
          </Button>
          <Button
            variant={activeView === 'content' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setActiveView('content')}
            className="gap-2"
          >
            <LayoutList className="h-4 w-4" />
            {isPtBr ? "Conteúdos" : "Content"}
          </Button>
        </div>

        {/* Campaign Info Card */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">{isPtBr ? "Detalhes da Campanha" : "Campaign Details"}</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {campaign.objective && (
              <div>
                <p className="text-xs text-muted-foreground font-medium uppercase tracking-wider">{isPtBr ? "Objetivo" : "Objective"}</p>
                <p className="text-sm mt-1">{campaign.objective}</p>
              </div>
            )}
            {campaign.brand_name && (
              <div>
                <p className="text-xs text-muted-foreground font-medium uppercase tracking-wider">{isPtBr ? "Marca" : "Brand"}</p>
                <p className="text-sm mt-1">{campaign.brand_name}</p>
              </div>
            )}
            {campaign.cta && (
              <div>
                <p className="text-xs text-muted-foreground font-medium uppercase tracking-wider">CTA</p>
                <p className="text-sm mt-1">{campaign.cta}</p>
              </div>
            )}
            <div>
              <p className="text-xs text-muted-foreground font-medium uppercase tracking-wider">{isPtBr ? "Criada em" : "Created"}</p>
              <p className="text-sm mt-1">{format(new Date(campaign.created_at), "dd/MM/yyyy")}</p>
            </div>
          </CardContent>
        </Card>

        {/* Metrics View */}
        {activeView === 'metrics' && (
          <>
            <CampaignMetricsPanel
              campaign={campaign}
              influencers={campaignInfluencers || []}
              content={campaignContent || []}
              isPtBr={isPtBr}
            />

            {/* Influencer Metrics */}
            {hasContent && (
              <div className="space-y-4">
                <h3 className="text-lg font-semibold flex items-center gap-2">
                  <Users className="h-5 w-5 text-primary" />
                  {isPtBr ? "Por Influenciador" : "By Influencer"}
                </h3>
                {Object.entries(contentByInfluencer).map(([infId, { influencer, items }]) => (
                  <InfluencerMetricsCard
                    key={infId}
                    influencer={influencer}
                    content={items}
                    isPtBr={isPtBr}
                  />
                ))}
              </div>
            )}
          </>
        )}

        {/* Content View */}
        {activeView === 'content' && (
          <>
            {/* No Influencers */}
            {!hasInfluencers && (
              <Card>
                <CardContent className="py-12 text-center">
                  <Users className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" />
                  <p className="text-lg font-medium">{isPtBr ? "Nenhum influenciador selecionado" : "No influencers selected"}</p>
                  <p className="text-sm text-muted-foreground mt-2">
                    {isPtBr 
                      ? "Adicione influenciadores à campanha para gerar conteúdo" 
                      : "Add influencers to the campaign to generate content"}
                  </p>
                </CardContent>
              </Card>
            )}

            {/* Has Influencers but No Content */}
            {hasInfluencers && !hasContent && campaign.status === 'Draft' && (
              <Card>
                <CardContent className="py-12 text-center">
                  <Sparkles className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" />
                  <p className="text-lg font-medium">{isPtBr ? "Conteúdo ainda não gerado" : "Content not generated yet"}</p>
                  <p className="text-sm text-muted-foreground mt-2 mb-4">
                    {campaign.campaign_type === 'B2C' 
                      ? (isPtBr ? "O conteúdo será gerado pelo assistente de criação" : "Content will be generated by the creation wizard")
                      : (isPtBr 
                        ? "Clique em 'Gerar Conteúdo' para criar posts e reels para cada influenciador" 
                        : "Click 'Generate Content' to create posts and reels for each influencer")}
                  </p>
                  {campaign.campaign_type !== 'B2C' && (
                    <Button onClick={handleGenerate} disabled={generateCampaign.isPending} className="gap-2">
                      {generateCampaign.isPending ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Sparkles className="h-4 w-4" />
                      )}
                      {isPtBr ? "Gerar Conteúdo" : "Generate Content"}
                    </Button>
                  )}
                </CardContent>
              </Card>
            )}

            {/* Content by Influencer */}
            {hasContent && (
              <Tabs defaultValue="all" className="space-y-4">
                <TabsList>
                  <TabsTrigger value="all">{isPtBr ? "Todos" : "All"} ({campaignContent?.length || 0})</TabsTrigger>
                  {Object.keys(contentByInfluencer).map(infId => (
                    <TabsTrigger key={infId} value={infId}>
                      {contentByInfluencer[infId].influencer?.name || "—"}
                    </TabsTrigger>
                  ))}
                </TabsList>

                <TabsContent value="all" className="space-y-4">
                  {Object.entries(contentByInfluencer).map(([infId, { influencer, items }]) => (
                    <InfluencerContentSection
                      key={infId}
                      influencer={influencer}
                      items={items}
                      isPtBr={isPtBr}
                      editingContentId={editingContentId}
                      editedText={editedText}
                      setEditedText={setEditedText}
                      startEditing={startEditing}
                      saveEdit={saveEdit}
                      setEditingContentId={setEditingContentId}
                      onApprove={() => handleApproveInfluencer(infId)}
                      isApproving={approveCampaign.isPending}
                      onDeleteContent={handleDeleteContent}
                    />
                  ))}
                </TabsContent>

                {Object.entries(contentByInfluencer).map(([infId, { influencer, items }]) => (
                  <TabsContent key={infId} value={infId} className="space-y-4">
                    <InfluencerContentSection
                      influencer={influencer}
                      items={items}
                      isPtBr={isPtBr}
                      editingContentId={editingContentId}
                      editedText={editedText}
                      setEditedText={setEditedText}
                      startEditing={startEditing}
                      saveEdit={saveEdit}
                      setEditingContentId={setEditingContentId}
                      onApprove={() => handleApproveInfluencer(infId)}
                      isApproving={approveCampaign.isPending}
                      onDeleteContent={handleDeleteContent}
                    />
                  </TabsContent>
                ))}
              </Tabs>
            )}
          </>
        )}

      </div>
    </DashboardLayout>
  );
};

// Subcomponent for influencer content section
function InfluencerContentSection({
  influencer,
  items,
  isPtBr,
  editingContentId,
  editedText,
  setEditedText,
  startEditing,
  saveEdit,
  setEditingContentId,
  onApprove,
  isApproving,
  onDeleteContent
}: {
  influencer: any;
  items: any[];
  isPtBr: boolean;
  editingContentId: string | null;
  editedText: string;
  setEditedText: (text: string) => void;
  startEditing: (id: string, text: string) => void;
  saveEdit: (id: string) => void;
  setEditingContentId: (id: string | null) => void;
  onApprove: () => void;
  isApproving: boolean;
  onDeleteContent: (id: string) => void;
}) {
  const posts = items.filter(i => i.type === 'FeedPost' && i.format !== 'ReelVideo');
  const reels = items.filter(i => i.format === 'ReelVideo' || i.type === 'Reel');
  const stories = items.filter(i => i.type === 'Story');

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Avatar className="h-10 w-10">
              <AvatarImage src={influencer?.profile_photo_url || ""} />
              <AvatarFallback>{influencer?.name?.charAt(0) || "?"}</AvatarFallback>
            </Avatar>
            <div>
              <CardTitle className="text-base">{influencer?.name || isPtBr ? "Influenciador" : "Influencer"}</CardTitle>
              <CardDescription>@{influencer?.handle || "—"}</CardDescription>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="outline">{items.length} {isPtBr ? "itens" : "items"}</Badge>
            {items.some(i => i.status === 'Draft') && (
              <Button size="sm" onClick={onApprove} disabled={isApproving} className="gap-1">
                {isApproving ? <Loader2 className="h-3 w-3 animate-spin" /> : <Check className="h-3 w-3" />}
                {isPtBr ? "Aprovar" : "Approve"}
              </Button>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Posts */}
        {posts.length > 0 && (
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
              <FileText className="h-4 w-4" />
              {isPtBr ? "Posts" : "Posts"} ({posts.length})
            </div>
            {posts.map(post => (
              <ContentCard
                key={post.id}
                item={post}
                isPtBr={isPtBr}
                isEditing={editingContentId === post.id}
                editedText={editedText}
                setEditedText={setEditedText}
                onStartEdit={() => startEditing(post.id, post.caption_v1 || "")}
                onSave={() => saveEdit(post.id)}
                onCancel={() => setEditingContentId(null)}
                onDelete={() => onDeleteContent(post.id)}
              />
            ))}
          </div>
        )}

        {/* Reels */}
        {reels.length > 0 && (
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
              <Video className="h-4 w-4" />
              Reels ({reels.length})
            </div>
            {reels.map(reel => (
              <ContentCard
                key={reel.id}
                item={reel}
                isPtBr={isPtBr}
                isEditing={editingContentId === reel.id}
                editedText={editedText}
                setEditedText={setEditedText}
                onStartEdit={() => startEditing(reel.id, reel.caption_v1 || "")}
                onSave={() => saveEdit(reel.id)}
                onCancel={() => setEditingContentId(null)}
                onDelete={() => onDeleteContent(reel.id)}
              />
            ))}
          </div>
        )}

        {/* Stories */}
        {stories.length > 0 && (
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
              <Eye className="h-4 w-4" />
              Stories ({stories.length})
            </div>
            {stories.map(story => (
              <ContentCard
                key={story.id}
                item={story}
                isPtBr={isPtBr}
                isEditing={editingContentId === story.id}
                editedText={editedText}
                setEditedText={setEditedText}
                onStartEdit={() => startEditing(story.id, story.caption_v1 || "")}
                onSave={() => saveEdit(story.id)}
                onCancel={() => setEditingContentId(null)}
                onDelete={() => onDeleteContent(story.id)}
              />
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// Content card subcomponent with lightbox
function ContentCard({
  item,
  isPtBr,
  isEditing,
  editedText,
  setEditedText,
  onStartEdit,
  onSave,
  onCancel,
  onDelete,
}: {
  item: any;
  isPtBr: boolean;
  isEditing: boolean;
  editedText: string;
  setEditedText: (text: string) => void;
  onStartEdit: () => void;
  onSave: () => void;
  onCancel: () => void;
  onDelete: () => void;
}) {
  const [lightboxOpen, setLightboxOpen] = useState(false);

  const getStatusBadge = (status: string) => {
    switch (status?.toLowerCase()) {
      case 'draft': return <Badge variant="secondary">{isPtBr ? "Rascunho" : "Draft"}</Badge>;
      case 'approved': return <Badge variant="default">{isPtBr ? "Aprovado" : "Approved"}</Badge>;
      case 'scheduled': return <Badge>{isPtBr ? "Agendado" : "Scheduled"}</Badge>;
      case 'published': return <Badge variant="default">{isPtBr ? "Publicado" : "Published"}</Badge>;
      default: return <Badge variant="outline">{status}</Badge>;
    }
  };

  // Resolve visual: prefer real generated asset, fallback to local demo image
  const getImageUrl = () => {
    if (item.visual_asset_url) return item.visual_asset_url;
    if (DEMO_IMAGE_MAP[item.id]) return DEMO_IMAGE_MAP[item.id];
    return null;
  };

  const imageUrl = getImageUrl();

  return (
    <div className="rounded-lg border bg-muted/20 p-4 space-y-3">
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1 min-w-0">
          {item.topic && (
            <p className="text-sm font-medium">{item.topic}</p>
          )}
          {item.hook_a && (
            <p className="text-xs text-muted-foreground mt-1">🪝 {item.hook_a}</p>
          )}
        </div>
        <div className="flex items-center gap-2">
          {getStatusBadge(item.status)}
          <Badge variant="outline" className="text-xs">{item.format || item.type}</Badge>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive hover:text-destructive">
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>{isPtBr ? "Excluir conteúdo?" : "Delete content?"}</AlertDialogTitle>
                <AlertDialogDescription>
                  {isPtBr ? "Esta ação é irreversível." : "This action cannot be undone."}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>{isPtBr ? "Cancelar" : "Cancel"}</AlertDialogCancel>
                <AlertDialogAction onClick={onDelete}>
                  {isPtBr ? "Excluir" : "Delete"}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </div>

      {/* Visual Asset - Clickable with lightbox */}
      {imageUrl && (
        <div 
          className="relative group cursor-pointer rounded-lg overflow-hidden"
          onClick={() => setLightboxOpen(true)}
        >
          <img 
            src={imageUrl} 
            alt={item.topic || "Campaign visual"} 
            className="rounded-lg w-full max-h-64 object-cover transition-transform group-hover:scale-[1.02]"
          />
          <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors flex items-center justify-center">
            <ZoomIn className="w-8 h-8 text-white opacity-0 group-hover:opacity-100 transition-opacity drop-shadow-lg" />
          </div>
        </div>
      )}

      {isEditing ? (
        <div className="space-y-2">
          <Textarea
            value={editedText}
            onChange={(e) => setEditedText(e.target.value)}
            rows={4}
            className="resize-none"
          />
          <div className="flex gap-2 justify-end">
            <Button size="sm" variant="ghost" onClick={onCancel}>
              <X className="h-3 w-3 mr-1" />
              {isPtBr ? "Cancelar" : "Cancel"}
            </Button>
            <Button size="sm" onClick={onSave}>
              <Check className="h-3 w-3 mr-1" />
              {isPtBr ? "Salvar" : "Save"}
            </Button>
          </div>
        </div>
      ) : (
        <div className="group relative">
          <p className="text-sm whitespace-pre-wrap">{item.caption_v1 || (isPtBr ? "(Sem legenda)" : "(No caption)")}</p>
          <Button
            size="icon"
            variant="ghost"
            className="absolute top-0 right-0 opacity-0 group-hover:opacity-100 h-7 w-7"
            onClick={onStartEdit}
          >
            <Edit2 className="h-3 w-3" />
          </Button>
        </div>
      )}

      {item.hashtags && (
        <p className="text-xs text-primary/80">{item.hashtags}</p>
      )}

      {item.cta && (
        <p className="text-xs text-muted-foreground italic">CTA: {item.cta}</p>
      )}

      {/* Lightbox Dialog */}
      <Dialog open={lightboxOpen} onOpenChange={setLightboxOpen}>
        <DialogContent className="max-w-4xl p-0 bg-black/95 border-none">
          <div className="relative flex items-center justify-center min-h-[50vh]">
            {imageUrl && (
              <img 
                src={imageUrl} 
                alt={item.topic || "Campaign visual"} 
                className="max-w-full max-h-[85vh] object-contain"
              />
            )}
          </div>
          {item.topic && (
            <div className="absolute bottom-0 left-0 right-0 p-4 bg-gradient-to-t from-black/80 to-transparent">
              <p className="text-white text-sm font-medium">{item.topic}</p>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default CampaignDetail;
