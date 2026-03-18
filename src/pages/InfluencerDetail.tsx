import { useState, useEffect } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { ArrowLeft, Power, PowerOff, Save, ImagePlus, Loader2, User, RefreshCw, CheckCircle, XCircle, AlertCircle, Plug, Image as ImageIcon, DollarSign, Volume2, Users, Brain } from "lucide-react";
import { PersonaExpandedTab } from "@/components/influencer/PersonaExpandedTab";
import { IntegrationsTab } from "@/components/influencer/IntegrationsTab";
import { AdminCredentialsTab } from "@/components/influencer/AdminCredentialsTab";
import { AnchorPhotoSection } from "@/components/influencer/AnchorPhotoSection";
import { VoiceConfigTab } from "@/components/influencer/VoiceConfigTab";
import { InfluencerClientsSection } from "@/components/influencer/InfluencerClientsSection";

import { ContentPlanTab } from "@/components/influencer/ContentPlanTab";
import { ContentQueueTab } from "@/components/influencer/ContentQueueTab";
import { ContentDetailDrawer } from "@/components/content/ContentDetailDrawer";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { OwnershipBadge } from "@/components/influencer/OwnershipBadge";
import { InfluencerPricingTable } from "@/components/pricing/InfluencerPricingTable";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { NicheBadge } from "@/components/ui/NicheBadge";
import { InfluencerAvatar } from "@/components/ui/InfluencerAvatar";
import { ProfilePhotoLightbox } from "@/components/ui/ProfilePhotoLightbox";
import { Badge } from "@/components/ui/badge";
import { useInfluencer, useUpdateInfluencerStatus, useUpdateInfluencerLanguage } from "@/hooks/useInfluencers";
import { usePersona, useUpdatePersona } from "@/hooks/usePersonas";
import { useSafetyRules, useUpdateSafetyRules } from "@/hooks/useSafetyRules";
import { useContentItems } from "@/hooks/useContentItems";
import { useSettings } from "@/hooks/useSettings";
import { Skeleton } from "@/components/ui/skeleton";
import { SUPPORTED_LANGUAGES, resolveInfluencerLanguage } from "@/lib/dateUtils";
import { formatTimezoneDisplay } from "@/lib/timezoneUtils";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { NicheType } from "@/types/database";
import { useLanguage } from "@/contexts/LanguageContext";
import { t } from "@/lib/i18n";
import { InfluencerMetricsDisplay } from "@/components/metrics/InfluencerMetricsDisplay";
import { ContentCardMetricsMini, ContentMetricsBatchProvider } from "@/components/metrics/ContentCardMetricsMini";
import { getAdminSessionToken } from "@/lib/adminSession";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const InfluencerDetail = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { language } = useLanguage();
  const isPtBr = language === "pt-BR";
  const { data: influencer, isLoading: loadingInfluencer, refetch } = useInfluencer(id || "");
  const { data: persona, isLoading: loadingPersona } = usePersona(id || "");
  const { data: safetyRules } = useSafetyRules(id || "");
  const { data: contentItems } = useContentItems(id);
  const { data: settings } = useSettings();
  const updateStatus = useUpdateInfluencerStatus();
  const updatePersona = useUpdatePersona();
  const updateSafetyRules = useUpdateSafetyRules();
  const updateLanguage = useUpdateInfluencerLanguage();
  const queryClient = useQueryClient();
  const [generatingPhoto, setGeneratingPhoto] = useState(false);
  const [photoLightboxOpen, setPhotoLightboxOpen] = useState(false);
  const [identityLightboxOpen, setIdentityLightboxOpen] = useState(false);
  const [selectedContentItem, setSelectedContentItem] = useState<any>(null);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);

  // Get current user ID for ownership check
  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      setCurrentUserId(data.user?.id || null);
    });
  }, []);

  const [personaForm, setPersonaForm] = useState({
    bio: "",
    voice_style: "",
    do_list: "",
    dont_list: "",
    forbidden_topics: "",
    hashtag_rules: "",
    cta_style: "",
    visual_guidelines: "",
  });

  const [safetyForm, setSafetyForm] = useState({
    max_posts_per_day: 1,
    max_replies_per_day: 10,
    reply_delay_min_seconds: 40,
    reply_delay_max_seconds: 220,
    cooldown_on_spike: true,
    spike_threshold_percent: 200,
    pause_reason: "",
  });

  const [selectedLanguage, setSelectedLanguage] = useState<string>("default");

  // Initialize forms when data loads
  useEffect(() => {
    if (persona) {
      setPersonaForm({
        bio: persona.bio || "",
        voice_style: persona.voice_style || "",
        do_list: persona.do_list || "",
        dont_list: persona.dont_list || "",
        forbidden_topics: persona.forbidden_topics || "",
        hashtag_rules: persona.hashtag_rules || "",
        cta_style: persona.cta_style || "",
        visual_guidelines: persona.visual_guidelines || "",
      });
    }
  }, [persona]);

  useEffect(() => {
    if (influencer) {
      setSelectedLanguage((influencer as any).language || "default");
    }
  }, [influencer]);

  if (loadingInfluencer) {
    return (
      <DashboardLayout>
        <div className="space-y-6">
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-96 w-full" />
        </div>
      </DashboardLayout>
    );
  }

  if (!influencer) {
    return (
      <DashboardLayout>
        <div className="text-center py-12">
          <h1 className="text-xl font-semibold">Influencer not found</h1>
          <Button variant="link" className="mt-4" onClick={() => navigate(-1)}>
            Back to list
          </Button>
        </div>
      </DashboardLayout>
    );
  }

  const handleToggleStatus = () => {
    const newStatus = influencer.status === "Active" ? "Paused" : "Active";
    updateStatus.mutate({ id: influencer.id, status: newStatus as "Active" | "Paused" });
  };

  const handleSavePersona = () => {
    updatePersona.mutate({
      influencerId: influencer.id,
      data: personaForm,
    });
  };

  const handleSaveSafety = () => {
    updateSafetyRules.mutate({
      influencerId: influencer.id,
      data: safetyForm,
    });
  };

  const handleLanguageChange = (value: string) => {
    setSelectedLanguage(value);
    const languageValue = value === "default" ? null : value;
    updateLanguage.mutate({ id: influencer.id, language: languageValue });
  };

  const handleGenerateProfilePhoto = async () => {
    setGeneratingPhoto(true);
    try {
      const { data, error } = await supabase.functions.invoke("generate-profile-photo", {
        body: { influencerId: influencer.id },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      toast.success("Profile photo generated!");
      refetch();
    } catch (error) {
      console.error("Error generating profile photo:", error);
      toast.error("Failed to generate profile photo");
    } finally {
      setGeneratingPhoto(false);
    }
  };

  // Identity Pack generation removed - now using anchor-only validation

  const resolvedLanguage = resolveInfluencerLanguage(
    (influencer as any).language,
    settings?.default_influencer_language
  );

  const recentContent = contentItems?.slice(0, 7) || [];

  return (
    <DashboardLayout>
      <div className="space-y-6 animate-fade-in">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="icon" onClick={() => navigate(-1)}>
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <div 
              className="relative cursor-pointer"
              onClick={() => (influencer as any).profile_photo_url && setPhotoLightboxOpen(true)}
            >
              <InfluencerAvatar
                photoUrl={(influencer as any).profile_photo_url}
                name={influencer.name}
                size="lg"
              />
            </div>
            <div>
              <div className="flex items-center gap-3 flex-wrap">
                <h1 className="text-2xl font-semibold tracking-tight">{influencer.name}</h1>
                <StatusBadge status={influencer.status.toLowerCase() as any} />
                <OwnershipBadge
                  influencerId={influencer.id}
                  influencerName={influencer.name}
                  influencerHandle={influencer.handle}
                  createdBy={(influencer as any).created_by}
                  ownerType={(influencer as any).owner_type}
                  subscriptionStatus={(influencer as any).subscription_status}
                  approvedAt={(influencer as any).approved_at}
                  approvedBy={(influencer as any).approved_by}
                  isAdmin={true} // TODO: Check actual admin status
                  onApproved={refetch}
                />
              </div>
              <p className="text-muted-foreground text-sm font-mono mt-1">
                @{influencer.handle}
              </p>
            </div>
          </div>
          <Button
            variant={influencer.status === "Active" ? "outline" : "default"}
            onClick={handleToggleStatus}
            className="gap-2"
          >
            {influencer.status === "Active" ? (
              <><PowerOff className="h-4 w-4" /> Pause Influencer</>
            ) : (
              <><Power className="h-4 w-4" /> Resume Influencer</>
            )}
          </Button>
        </div>

        {/* Tabs */}
        <Tabs defaultValue="overview" className="space-y-6">
          <TabsList className="bg-secondary/50 flex-wrap">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="pricing" className="gap-1.5">
              <DollarSign className="h-3.5 w-3.5" />
              {isPtBr ? "Preços" : "Pricing"}
            </TabsTrigger>
            <TabsTrigger value="persona">Persona</TabsTrigger>
            <TabsTrigger value="content-plan">Content Plan</TabsTrigger>
            <TabsTrigger value="queue">Queue</TabsTrigger>
            <TabsTrigger value="safety">Safety</TabsTrigger>
            <TabsTrigger value="voice" className="gap-1.5">
              <Volume2 className="h-3.5 w-3.5" />
              {isPtBr ? "Voz" : "Voice"}
            </TabsTrigger>
            <TabsTrigger value="integrations" className="gap-1.5">
              <Plug className="h-3.5 w-3.5" />
              {isPtBr ? "Integrações" : "Integrations"}
            </TabsTrigger>
            <TabsTrigger value="clients" className="gap-1.5">
              <Users className="h-3.5 w-3.5" />
              {isPtBr ? "Clientes" : "Clients"}
            </TabsTrigger>
            <TabsTrigger value="admin">{t("admin.tab", language)}</TabsTrigger>
            <TabsTrigger value="deep-persona" className="gap-1.5">
              <Brain className="h-3.5 w-3.5" />
              {isPtBr ? "Persona IA" : "Deep Persona"}
            </TabsTrigger>
          </TabsList>
          
          {/* Pricing Tab */}
          <TabsContent value="pricing">
            <InfluencerPricingTable
              influencerId={influencer.id}
              influencerNiche={influencer.niche}
              ownerType={(influencer as any).owner_type as "platform" | "user" | null}
              isOwner={currentUserId !== null && (influencer as any).created_by === currentUserId}
            />
          </TabsContent>

          {/* Voice Tab */}
          <TabsContent value="voice">
            <VoiceConfigTab 
              influencerId={influencer.id}
              influencerName={influencer.name}
              influencerLanguage={(influencer as any).language || settings?.default_influencer_language}
            />
          </TabsContent>

          <TabsContent value="overview" className="space-y-6">
            {/* Simulated Metrics Card - B2C Mode */}
            <InfluencerMetricsDisplay influencerId={influencer.id} variant="full" />

            <div className="grid gap-6 md:grid-cols-5">
              <Card>
                <CardHeader className="pb-2">
                  <CardDescription>Niche</CardDescription>
                </CardHeader>
                <CardContent>
                  <NicheBadge niche={influencer.niche} />
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <CardDescription>Gender</CardDescription>
                </CardHeader>
                <CardContent>
                  <Select 
                    value={(influencer as any).gender || "Unknown"} 
                    onValueChange={async (value) => {
                      const sessionToken = getAdminSessionToken();
                      const { error } = await supabase.functions.invoke("admin-influencers", {
                        body: { 
                          action: "update",
                          sessionToken,
                          influencerId: influencer.id,
                          updates: { gender: value }
                        },
                      });
                      if (error) {
                        toast.error("Failed to update gender");
                        return;
                      }
                      refetch();
                      toast.success("Gender updated");
                    }}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Male">Male</SelectItem>
                      <SelectItem value="Female">Female</SelectItem>
                      <SelectItem value="Unknown">Unknown</SelectItem>
                    </SelectContent>
                  </Select>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <CardDescription>Posting Frequency</CardDescription>
                </CardHeader>
                <CardContent>
                  <Select
                    value={influencer.posting_frequency}
                    onValueChange={async (value) => {
                      const sessionToken = getAdminSessionToken();
                      const { error } = await supabase.functions.invoke("admin-influencers", {
                        body: {
                          action: "update",
                          sessionToken,
                          influencerId: influencer.id,
                          updates: { posting_frequency: value }
                        },
                      });
                      if (error) {
                        toast.error("Failed to update posting frequency");
                        return;
                      }
                      refetch();
                      toast.success("Posting frequency updated");
                    }}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Daily">Daily</SelectItem>
                      <SelectItem value="5xWeek">5x Week</SelectItem>
                      <SelectItem value="3xWeek">3x Week</SelectItem>
                      <SelectItem value="Weekly">Weekly</SelectItem>
                    </SelectContent>
                  </Select>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <CardDescription>Risk Level</CardDescription>
                </CardHeader>
                <CardContent>
                  <StatusBadge status={influencer.risk_level.toLowerCase() as any} />
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <CardDescription>Language</CardDescription>
                </CardHeader>
                <CardContent>
                  <Select value={selectedLanguage} onValueChange={handleLanguageChange}>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Select language" />
                    </SelectTrigger>
                    <SelectContent>
                      {SUPPORTED_LANGUAGES.map(lang => (
                        <SelectItem key={lang.value} value={lang.value}>
                          {lang.label}
                        </SelectItem>
                      ))}
                      <SelectItem value="default">
                        Use Platform Default ({settings?.default_influencer_language || 'pt-BR'})
                      </SelectItem>
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground mt-1">
                    Resolved: {resolvedLanguage}
                  </p>
                </CardContent>
              </Card>
            </div>

            {/* Timezone and Posting Window */}
            <div className="grid gap-6 md:grid-cols-3">
              <Card>
                <CardHeader className="pb-2">
                  <CardDescription>Timezone (auto)</CardDescription>
                </CardHeader>
                <CardContent>
                  <p className="text-lg font-medium">
                    {formatTimezoneDisplay((influencer as any).timezone || 'America/Sao_Paulo')}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    {(influencer as any).timezone || 'America/Sao_Paulo'}
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <CardDescription>Posting Window Start</CardDescription>
                </CardHeader>
                <CardContent>
                  <p className="text-lg font-medium font-mono">
                    {(influencer as any).posting_window_start || '08:30'}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Local time
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <CardDescription>Posting Window End</CardDescription>
                </CardHeader>
                <CardContent>
                  <p className="text-lg font-medium font-mono">
                    {(influencer as any).posting_window_end || '21:30'}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Local time
                  </p>
                </CardContent>
              </Card>
            </div>

            {/* Anchor Photo Section (simplified from Identity Pack) */}
            <AnchorPhotoSection
              influencerId={influencer.id}
              influencerName={influencer.name}
              anchorPhotoUrl={(influencer as any).anchor_face_url || (influencer as any).identity_reference_url}
              onUpdate={refetch}
            />

            {/* Identity Lightbox */}
            {(influencer as any).identity_reference_url && (
              <ProfilePhotoLightbox
                open={identityLightboxOpen}
                onOpenChange={setIdentityLightboxOpen}
                photoUrl={(influencer as any).identity_reference_url}
                name={`${influencer.name} - Identity`}
                handle={influencer.handle}
                niche={influencer.niche}
              />
            )}

            {/* Profile Photo Prompt (read-only) */}
            {(influencer as any).profile_photo_prompt && (
              <Card>
                <CardHeader>
                  <CardTitle>Profile Photo Prompt</CardTitle>
                  <CardDescription>AI prompt used to generate the profile photo</CardDescription>
                </CardHeader>
                <CardContent>
                  <p className="text-sm bg-muted/30 p-4 rounded-lg whitespace-pre-wrap text-muted-foreground">
                    {(influencer as any).profile_photo_prompt}
                  </p>
                </CardContent>
              </Card>
            )}

            {/* Performance Metrics */}
            <Card>
              <CardHeader>
                <CardTitle>Performance Metrics</CardTitle>
                <CardDescription>Métricas simuladas (atualizando em tempo real)</CardDescription>
              </CardHeader>
              <CardContent>
                <InfluencerMetricsDisplay influencerId={influencer.id} variant="card" showBadge={false} />
              </CardContent>
            </Card>

            {/* Recent Posts */}
            <Card>
              <CardHeader>
                <CardTitle>Recent Content</CardTitle>
                <CardDescription>Last 7 content items</CardDescription>
              </CardHeader>
              <CardContent>
                {recentContent.length === 0 ? (
                  <p className="text-center py-8 text-muted-foreground">
                    No content generated yet
                  </p>
                ) : (
                  <ContentMetricsBatchProvider contentItemIds={recentContent.filter(i => (i.status as string) === "Posted" || i.status === "Published").map(i => i.id)}>
                    <div className="space-y-3">
                      {recentContent.map((item) => {
                        const thumbnailUrl = item.visual_asset_url || item.video_asset_url;
                        return (
                          <div 
                            key={item.id} 
                            onClick={() => setSelectedContentItem(item)}
                            className="flex items-start gap-3 p-3 rounded-lg bg-muted/30 hover:bg-muted/50 transition-colors cursor-pointer"
                          >
                            {thumbnailUrl ? (
                              <div className="w-12 h-12 rounded-md overflow-hidden flex-shrink-0 bg-muted">
                                {item.video_asset_url ? (
                                  <video 
                                    src={item.video_asset_url} 
                                    className="w-full h-full object-cover"
                                    muted
                                    preload="metadata"
                                  />
                                ) : (
                                  <img 
                                    src={item.visual_asset_url || ''} 
                                    alt={item.topic || 'Content thumbnail'} 
                                    className="w-full h-full object-cover"
                                  />
                                )}
                              </div>
                            ) : (
                              <div className="w-12 h-12 rounded-md bg-muted flex items-center justify-center flex-shrink-0">
                                <ImageIcon className="h-5 w-5 text-muted-foreground" />
                              </div>
                            )}
                            <div className="flex-1 min-w-0">
                              <p className="font-medium truncate">{item.topic || "Untitled"}</p>
                              <p className="text-sm text-muted-foreground">{item.type} • {(item as any).language || 'pt-BR'}</p>
                              {((item.status as string) === "Posted" || item.status === "Published") && (
                                <div className="mt-1">
                                  <ContentCardMetricsMini contentItemId={item.id} isPublished compact />
                                </div>
                              )}
                            </div>
                            <StatusBadge status={item.status.toLowerCase() as any} />
                          </div>
                        );
                      })}
                    </div>
                  </ContentMetricsBatchProvider>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Persona Tab */}
          <TabsContent value="persona" className="space-y-6">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle>Persona Configuration</CardTitle>
                  <CardDescription>Define the voice and style of this influencer</CardDescription>
                </div>
                <Button onClick={handleSavePersona} className="gap-2">
                  <Save className="h-4 w-4" /> Save Changes
                </Button>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="space-y-2">
                  <Label>Bio (max 160 chars)</Label>
                  <Textarea
                    value={persona?.bio || personaForm.bio}
                    onChange={(e) => setPersonaForm(f => ({ ...f, bio: e.target.value }))}
                    placeholder="Write a compelling bio..."
                    maxLength={160}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Voice Style</Label>
                  <Textarea
                    value={persona?.voice_style || personaForm.voice_style}
                    onChange={(e) => setPersonaForm(f => ({ ...f, voice_style: e.target.value }))}
                    placeholder="Describe the tone and voice..."
                    rows={4}
                  />
                </div>
                <div className="grid gap-6 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label>Do List</Label>
                    <Textarea
                      value={persona?.do_list || personaForm.do_list}
                      onChange={(e) => setPersonaForm(f => ({ ...f, do_list: e.target.value }))}
                      placeholder="Things this influencer should do..."
                      rows={4}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Don't List</Label>
                    <Textarea
                      value={persona?.dont_list || personaForm.dont_list}
                      onChange={(e) => setPersonaForm(f => ({ ...f, dont_list: e.target.value }))}
                      placeholder="Things to avoid..."
                      rows={4}
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>Forbidden Topics</Label>
                  <Textarea
                    value={persona?.forbidden_topics || personaForm.forbidden_topics}
                    onChange={(e) => setPersonaForm(f => ({ ...f, forbidden_topics: e.target.value }))}
                    placeholder="Topics to never mention..."
                    rows={3}
                  />
                </div>
                <div className="grid gap-6 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label>Hashtag Rules</Label>
                    <Textarea
                      value={persona?.hashtag_rules || personaForm.hashtag_rules}
                      onChange={(e) => setPersonaForm(f => ({ ...f, hashtag_rules: e.target.value }))}
                      placeholder="Rules for hashtag usage..."
                      rows={3}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>CTA Style</Label>
                    <Textarea
                      value={persona?.cta_style || personaForm.cta_style}
                      onChange={(e) => setPersonaForm(f => ({ ...f, cta_style: e.target.value }))}
                      placeholder="How to write calls-to-action..."
                      rows={3}
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>Visual Guidelines</Label>
                  <Textarea
                    value={persona?.visual_guidelines || personaForm.visual_guidelines}
                    onChange={(e) => setPersonaForm(f => ({ ...f, visual_guidelines: e.target.value }))}
                    placeholder="Describe the visual aesthetic..."
                    rows={4}
                  />
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Content Plan Tab */}
          <TabsContent value="content-plan" className="space-y-6">
            <ContentPlanTab 
              influencer={{
                id: influencer.id,
                name: influencer.name,
                niche: influencer.niche,
                content_plan: (influencer as any).content_plan,
                content_plan_source: (influencer as any).content_plan_source,
                content_plan_generated_at: (influencer as any).content_plan_generated_at,
              }} 
              onRefetch={refetch} 
            />
          </TabsContent>

          {/* Queue Tab */}
          <TabsContent value="queue" className="space-y-6">
            <ContentQueueTab 
              contentItems={contentItems} 
              influencerName={influencer.name} 
            />
          </TabsContent>

          {/* Safety Tab */}
          <TabsContent value="safety" className="space-y-6">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle>Safety Rules</CardTitle>
                  <CardDescription>Rate limits and safety controls</CardDescription>
                </div>
                <Button onClick={handleSaveSafety} className="gap-2">
                  <Save className="h-4 w-4" /> Save Changes
                </Button>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="grid gap-6 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label>Max Posts Per Day</Label>
                    <Input
                      type="number"
                      value={safetyRules?.max_posts_per_day ?? safetyForm.max_posts_per_day}
                      onChange={(e) => setSafetyForm(f => ({ ...f, max_posts_per_day: parseInt(e.target.value) || 1 }))}
                      min={1}
                      max={10}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Max Replies Per Day</Label>
                    <Input
                      type="number"
                      value={safetyRules?.max_replies_per_day ?? safetyForm.max_replies_per_day}
                      onChange={(e) => setSafetyForm(f => ({ ...f, max_replies_per_day: parseInt(e.target.value) || 10 }))}
                      min={0}
                      max={100}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Min Reply Delay (seconds)</Label>
                    <Input
                      type="number"
                      value={safetyRules?.reply_delay_min_seconds ?? safetyForm.reply_delay_min_seconds}
                      onChange={(e) => setSafetyForm(f => ({ ...f, reply_delay_min_seconds: parseInt(e.target.value) || 40 }))}
                      min={10}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Max Reply Delay (seconds)</Label>
                    <Input
                      type="number"
                      value={safetyRules?.reply_delay_max_seconds ?? safetyForm.reply_delay_max_seconds}
                      onChange={(e) => setSafetyForm(f => ({ ...f, reply_delay_max_seconds: parseInt(e.target.value) || 220 }))}
                      min={30}
                    />
                  </div>
                </div>
                <div className="flex items-center justify-between p-4 rounded-lg bg-muted/30">
                  <div>
                    <p className="font-medium">Cooldown on Spike</p>
                    <p className="text-sm text-muted-foreground">
                      Automatically pause if engagement spikes abnormally
                    </p>
                  </div>
                  <Switch
                    checked={safetyRules?.cooldown_on_spike ?? safetyForm.cooldown_on_spike}
                    onCheckedChange={(checked) => setSafetyForm(f => ({ ...f, cooldown_on_spike: checked }))}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Spike Threshold (%)</Label>
                  <Input
                    type="number"
                    value={safetyRules?.spike_threshold_percent ?? safetyForm.spike_threshold_percent}
                    onChange={(e) => setSafetyForm(f => ({ ...f, spike_threshold_percent: parseInt(e.target.value) || 200 }))}
                    min={100}
                    max={1000}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Pause Reason (if paused manually)</Label>
                  <Textarea
                    value={safetyRules?.pause_reason || safetyForm.pause_reason}
                    onChange={(e) => setSafetyForm(f => ({ ...f, pause_reason: e.target.value }))}
                    placeholder="Reason for manual pause..."
                    rows={2}
                  />
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Integrations Tab */}
          <TabsContent value="integrations" className="space-y-6">
            <IntegrationsTab 
              influencerId={influencer.id} 
              influencerName={influencer.name} 
            />
          </TabsContent>

          {/* Clients Tab */}
          <TabsContent value="clients" className="space-y-6">
            <InfluencerClientsSection influencerId={influencer.id} />
          </TabsContent>

          {/* Administration Tab */}
          <TabsContent value="admin" className="space-y-6">
            <AdminCredentialsTab influencerId={influencer.id} />
          </TabsContent>

          {/* Deep Persona / Persona IA Tab */}
          <TabsContent value="deep-persona" className="space-y-6">
            <PersonaExpandedTab
              influencerId={influencer.id}
              influencerName={influencer.name}
            />
          </TabsContent>
        </Tabs>

        {/* Profile Photo Lightbox */}
        <ProfilePhotoLightbox
          open={photoLightboxOpen}
          onOpenChange={setPhotoLightboxOpen}
          photoUrl={(influencer as any).profile_photo_url || null}
          name={influencer.name}
          handle={influencer.handle}
          niche={influencer.niche as NicheType}
        />
      </div>

      <ContentDetailDrawer
        item={selectedContentItem}
        influencer={influencer}
        onClose={() => setSelectedContentItem(null)}
      />
    </DashboardLayout>
  );
};

export default InfluencerDetail;
