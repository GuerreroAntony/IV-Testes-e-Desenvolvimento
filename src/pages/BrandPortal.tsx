import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Building2, Calendar, Target, Eye, TrendingUp, FileText, Video, Users, LogOut, ChevronRight, BarChart3 } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { supabase } from "@/integrations/supabase/client";
import { useBrandAuth } from "@/contexts/BrandAuthContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { format, isAfter, isBefore } from "date-fns";
import { ptBR, enUS } from "date-fns/locale";

interface Brand {
  id: string;
  name: string;
  logo_url: string | null;
  description: string | null;
}

interface Campaign {
  id: string;
  name: string;
  status: string;
  start_date: string | null;
  end_date: string | null;
  created_at: string;
  objective: string | null;
}

export default function BrandPortal() {
  const navigate = useNavigate();
  const { user, brandAccess, signOut, isBrandViewer } = useBrandAuth();
  const { language } = useLanguage();
  const isPtBr = language === 'pt-BR';
  const locale = isPtBr ? ptBR : enUS;

  const [brand, setBrand] = useState<Brand | null>(null);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [stats, setStats] = useState({
    totalCampaigns: 0,
    activeCampaigns: 0,
    totalContent: 0,
    publishedContent: 0
  });

  useEffect(() => {
    if (!user || !brandAccess) {
      navigate('/brand-login');
      return;
    }

    fetchBrandData();
  }, [user, brandAccess]);

  const fetchBrandData = async () => {
    if (!brandAccess?.brand_id) return;

    try {
      // Fetch brand info
      const { data: brandData, error: brandError } = await supabase
        .from('brands')
        .select('*')
        .eq('id', brandAccess.brand_id)
        .single();

      if (brandError) throw brandError;
      setBrand(brandData);

      // Fetch campaigns for this brand
      let query = supabase
        .from('campaigns')
        .select('*')
        .eq('brand_id', brandAccess.brand_id)
        .order('created_at', { ascending: false });

      // Filter based on permissions
      if (!brandAccess.can_view_active && brandAccess.can_view_ended) {
        query = query.in('status', ['Completed', 'Paused']);
      }

      const { data: campaignData, error: campaignError } = await query;

      if (campaignError) throw campaignError;
      setCampaigns(campaignData || []);

      // Calculate stats
      const now = new Date();
      const activeCampaigns = campaignData?.filter(c => {
        if (!c.start_date || !c.end_date) return c.status === 'Active';
        const start = new Date(c.start_date);
        const end = new Date(c.end_date);
        return isAfter(now, start) && isBefore(now, end);
      }).length || 0;

      // Fetch content stats
      const campaignIds = campaignData?.map(c => c.id) || [];
      if (campaignIds.length > 0) {
        const { data: contentData } = await supabase
          .from('content_items')
          .select('id, status')
          .in('campaign_id', campaignIds);

        setStats({
          totalCampaigns: campaignData?.length || 0,
          activeCampaigns,
          totalContent: contentData?.length || 0,
          publishedContent: contentData?.filter(c => c.status === 'Published').length || 0
        });
      } else {
        setStats({
          totalCampaigns: 0,
          activeCampaigns: 0,
          totalContent: 0,
          publishedContent: 0
        });
      }
    } catch (error) {
      console.error('Error fetching brand data:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const getStatusBadge = (campaign: Campaign) => {
    const now = new Date();
    const start = campaign.start_date ? new Date(campaign.start_date) : null;
    const end = campaign.end_date ? new Date(campaign.end_date) : null;

    if (start && end) {
      if (isBefore(now, start)) {
        return <Badge variant="outline">{isPtBr ? "Planejada" : "Planned"}</Badge>;
      }
      if (isAfter(now, end)) {
        return <Badge variant="secondary">{isPtBr ? "Encerrada" : "Ended"}</Badge>;
      }
      return <Badge variant="default" className="bg-green-500">{isPtBr ? "Ativa" : "Active"}</Badge>;
    }

    switch (campaign.status.toLowerCase()) {
      case 'active':
      case 'running':
        return <Badge variant="default" className="bg-green-500">{isPtBr ? "Ativa" : "Active"}</Badge>;
      case 'completed':
        return <Badge variant="secondary">{isPtBr ? "Encerrada" : "Ended"}</Badge>;
      case 'draft':
        return <Badge variant="outline">{isPtBr ? "Rascunho" : "Draft"}</Badge>;
      default:
        return <Badge variant="outline">{campaign.status}</Badge>;
    }
  };

  const handleSignOut = async () => {
    await signOut();
    navigate('/brand-login');
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background">
        <div className="container mx-auto px-4 py-8">
          <Skeleton className="h-24 w-full mb-8" />
          <div className="grid grid-cols-4 gap-4 mb-8">
            {[...Array(4)].map((_, i) => (
              <Skeleton key={i} className="h-24" />
            ))}
          </div>
          <Skeleton className="h-64 w-full" />
        </div>
      </div>
    );
  }

  if (!brand) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Card className="max-w-md">
          <CardContent className="py-12 text-center">
            <Building2 className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" />
            <p className="text-lg font-medium">
              {isPtBr ? "Acesso Restrito" : "Restricted Access"}
            </p>
            <p className="text-sm text-muted-foreground mt-2">
              {isPtBr 
                ? "Você não tem acesso a nenhuma marca" 
                : "You don't have access to any brand"}
            </p>
            <Button onClick={handleSignOut} variant="outline" className="mt-4">
              <LogOut className="h-4 w-4 mr-2" />
              {isPtBr ? "Sair" : "Sign Out"}
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b bg-card">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              {brand.logo_url ? (
                <Avatar className="h-12 w-12">
                  <AvatarImage src={brand.logo_url} alt={brand.name} />
                  <AvatarFallback>{brand.name.charAt(0)}</AvatarFallback>
                </Avatar>
              ) : (
                <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center">
                  <Building2 className="h-6 w-6 text-primary" />
                </div>
              )}
              <div>
                <h1 className="text-xl font-semibold">{brand.name}</h1>
                <p className="text-sm text-muted-foreground">
                  {isPtBr ? "Portal da Marca" : "Brand Portal"}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <span className="text-sm text-muted-foreground hidden sm:block">
                {user?.email}
              </span>
              <Button onClick={handleSignOut} variant="outline" size="sm">
                <LogOut className="h-4 w-4 mr-2" />
                {isPtBr ? "Sair" : "Sign Out"}
              </Button>
            </div>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8 space-y-8">
        {/* Welcome Section */}
        <div>
          <h2 className="text-2xl font-bold">
            {isPtBr ? `Olá, ${brand.name}` : `Hello, ${brand.name}`}
          </h2>
          <p className="text-muted-foreground mt-1">
            {isPtBr 
              ? "Acompanhe suas campanhas e resultados" 
              : "Track your campaigns and results"}
          </p>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <div className="h-12 w-12 rounded-lg bg-primary/10 flex items-center justify-center">
                  <Target className="h-6 w-6 text-primary" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{stats.totalCampaigns}</p>
                  <p className="text-xs text-muted-foreground">
                    {isPtBr ? "Total de Campanhas" : "Total Campaigns"}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <div className="h-12 w-12 rounded-lg bg-green-500/10 flex items-center justify-center">
                  <TrendingUp className="h-6 w-6 text-green-500" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{stats.activeCampaigns}</p>
                  <p className="text-xs text-muted-foreground">
                    {isPtBr ? "Campanhas Ativas" : "Active Campaigns"}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <div className="h-12 w-12 rounded-lg bg-blue-500/10 flex items-center justify-center">
                  <FileText className="h-6 w-6 text-blue-500" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{stats.totalContent}</p>
                  <p className="text-xs text-muted-foreground">
                    {isPtBr ? "Conteúdos Criados" : "Content Created"}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <div className="h-12 w-12 rounded-lg bg-purple-500/10 flex items-center justify-center">
                  <Eye className="h-6 w-6 text-purple-500" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{stats.publishedContent}</p>
                  <p className="text-xs text-muted-foreground">
                    {isPtBr ? "Publicados" : "Published"}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Campaigns List */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Target className="h-5 w-5 text-primary" />
              {isPtBr ? "Suas Campanhas" : "Your Campaigns"}
            </CardTitle>
            <CardDescription>
              {isPtBr 
                ? "Clique em uma campanha para ver detalhes" 
                : "Click on a campaign to view details"}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {campaigns.length === 0 ? (
              <div className="py-12 text-center">
                <Target className="h-12 w-12 mx-auto text-muted-foreground/30 mb-4" />
                <p className="text-muted-foreground">
                  {isPtBr 
                    ? "Nenhuma campanha encontrada" 
                    : "No campaigns found"}
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {campaigns.map((campaign) => (
                  <div
                    key={campaign.id}
                    className="flex items-center justify-between p-4 rounded-lg border bg-card hover:bg-muted/50 cursor-pointer transition-colors group"
                    onClick={() => navigate(`/brand-portal/campaign/${campaign.id}`)}
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-3">
                        <h3 className="font-medium truncate">{campaign.name}</h3>
                        {getStatusBadge(campaign)}
                      </div>
                      <div className="flex items-center gap-4 mt-1 text-sm text-muted-foreground">
                        {(campaign.start_date || campaign.end_date) && (
                          <span className="flex items-center gap-1">
                            <Calendar className="h-3 w-3" />
                            {campaign.start_date 
                              ? format(new Date(campaign.start_date), "dd MMM", { locale }) 
                              : "—"}
                            {" → "}
                            {campaign.end_date 
                              ? format(new Date(campaign.end_date), "dd MMM yyyy", { locale }) 
                              : isPtBr ? "Indefinido" : "Indefinite"}
                          </span>
                        )}
                        {campaign.objective && (
                          <span className="truncate max-w-xs hidden sm:block">
                            {campaign.objective}
                          </span>
                        )}
                      </div>
                    </div>
                    <ChevronRight className="h-5 w-5 text-muted-foreground group-hover:text-foreground transition-colors" />
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
