import { useParams, useNavigate } from "react-router-dom";
import { ArrowLeft, Users, Target, Calendar, Mail, Shield, UserCheck, ExternalLink, Briefcase } from "lucide-react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useLanguage } from "@/contexts/LanguageContext";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { getAdminSessionToken } from "@/lib/adminSession";
import { format } from "date-fns";
import { ptBR, enUS } from "date-fns/locale";
import { InfluencerAvatar } from "@/components/ui/InfluencerAvatar";
import { NicheBadge } from "@/components/ui/NicheBadge";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { getNicheLabel } from "@/lib/niches";

const UserDetail = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { language } = useLanguage();
  const isPtBr = language === 'pt-BR';
  const locale = isPtBr ? ptBR : enUS;

  const { data, isLoading: isDetailLoading } = useQuery({
    queryKey: ["admin-user-detail", id],
    queryFn: async () => {
      const sessionToken = getAdminSessionToken();
      const { data, error } = await supabase.functions.invoke("admin-users", {
        body: { action: "detail", sessionToken, userId: id },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      return data as {
        profile: any;
        roles: string[];
        admin_role: string | null;
        influencers: any[];
        campaigns: any[];
      };
    },
    enabled: !!id,
  });

  const profile = data?.profile;
  const roles = data?.roles;
  const adminRole = data?.admin_role;
  const influencers = data?.influencers;
  const campaigns = data?.campaigns;

  const profileLoading = isDetailLoading;
  const influencersLoading = isDetailLoading;
  const campaignsLoading = isDetailLoading;

  const getInitials = (name: string | null, email: string | null) => {
    if (name) {
      return name.split(" ").map(n => n[0]).join("").slice(0, 2).toUpperCase();
    }
    return email?.slice(0, 2).toUpperCase() || "??";
  };

  const getUnifiedRoleBadge = (roles: string[] | undefined, adminRole: string | null | undefined) => {
    if (!roles) return null;
    if (roles.includes("admin") || adminRole === "admin") {
      return <Badge variant="default" className="bg-destructive/80 hover:bg-destructive"><Shield className="h-3 w-3 mr-1" /> Admin</Badge>;
    }
    if (adminRole === "sales") {
      return <Badge variant="default" className="bg-primary/80 hover:bg-primary"><Briefcase className="h-3 w-3 mr-1" /> Equipe Comercial</Badge>;
    }
    const hasCreator = roles.includes("creator");
    const hasAdvertiser = roles.includes("advertiser");
    if (hasCreator && hasAdvertiser) {
      return (
        <div className="flex gap-1">
          <Badge variant="secondary"><UserCheck className="h-3 w-3 mr-1" /> Creator</Badge>
          <Badge variant="outline"><Target className="h-3 w-3 mr-1" /> Advertiser</Badge>
        </div>
      );
    }
    if (hasCreator) return <Badge variant="secondary"><UserCheck className="h-3 w-3 mr-1" /> Creator</Badge>;
    if (hasAdvertiser) return <Badge variant="outline"><Target className="h-3 w-3 mr-1" /> Advertiser</Badge>;
    return <Badge variant="outline" className="text-muted-foreground">{isPtBr ? "Sem papel" : "No role"}</Badge>;
  };

  if (profileLoading) {
    return (
      <DashboardLayout>
        <div className="space-y-6">
          <div className="flex items-center gap-4">
            <Skeleton className="h-20 w-20 rounded-full" />
            <div className="space-y-2">
              <Skeleton className="h-6 w-48" />
              <Skeleton className="h-4 w-64" />
            </div>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  if (!profile) {
    return (
      <DashboardLayout>
        <div className="text-center py-12">
          <p className="text-muted-foreground">{isPtBr ? "Usuário não encontrado" : "User not found"}</p>
          <Button variant="link" onClick={() => navigate("/users")}>{isPtBr ? "Voltar" : "Go back"}</Button>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Back button and header */}
        <div className="flex items-start gap-4">
          <Button variant="ghost" size="icon" onClick={() => navigate("/users")}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div className="flex items-center gap-4 flex-1">
            <Avatar className="h-20 w-20 border-2">
              <AvatarImage src={profile.avatar_url || undefined} />
              <AvatarFallback className="bg-primary/10 text-primary text-xl font-medium">
                {getInitials(profile.full_name, profile.email)}
              </AvatarFallback>
            </Avatar>
            <div className="flex-1">
              <div className="flex items-center gap-3">
                <h1 className="text-2xl font-bold">{profile.full_name || (isPtBr ? "Sem nome" : "No name")}</h1>
                {getUnifiedRoleBadge(roles, adminRole)}
              </div>
              <p className="text-muted-foreground flex items-center gap-1 mt-1">
                <Mail className="h-4 w-4" />
                {profile.email || "-"}
              </p>
              <p className="text-sm text-muted-foreground flex items-center gap-1 mt-1">
                <Calendar className="h-3 w-3" />
                {isPtBr ? "Cadastrado em" : "Registered on"} {format(new Date(profile.created_at), "dd 'de' MMMM 'de' yyyy", { locale })}
              </p>
            </div>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 gap-4">
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center">
                  <Users className="h-6 w-6 text-primary" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{influencers?.length || 0}</p>
                  <p className="text-sm text-muted-foreground">{isPtBr ? "Influenciadores" : "Influencers"}</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <div className="h-12 w-12 rounded-full bg-orange-500/10 flex items-center justify-center">
                  <Target className="h-6 w-6 text-orange-500" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{campaigns?.length || 0}</p>
                  <p className="text-sm text-muted-foreground">{isPtBr ? "Campanhas" : "Campaigns"}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Tabs */}
        <Tabs defaultValue="influencers">
          <TabsList>
            <TabsTrigger value="influencers" className="gap-2">
              <Users className="h-4 w-4" />
              {isPtBr ? "Influenciadores" : "Influencers"}
              {influencers && influencers.length > 0 && (
                <Badge variant="secondary" className="ml-1">{influencers.length}</Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="campaigns" className="gap-2">
              <Target className="h-4 w-4" />
              {isPtBr ? "Campanhas" : "Campaigns"}
              {campaigns && campaigns.length > 0 && (
                <Badge variant="secondary" className="ml-1">{campaigns.length}</Badge>
              )}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="influencers" className="mt-4">
            <Card>
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{isPtBr ? "Influenciador" : "Influencer"}</TableHead>
                      <TableHead>{isPtBr ? "Nicho" : "Niche"}</TableHead>
                      <TableHead>{isPtBr ? "Status" : "Status"}</TableHead>
                      <TableHead>{isPtBr ? "Criado em" : "Created"}</TableHead>
                      <TableHead className="w-[80px]"></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {influencersLoading ? (
                      Array.from({ length: 3 }).map((_, i) => (
                        <TableRow key={i}>
                          <TableCell><Skeleton className="h-8 w-32" /></TableCell>
                          <TableCell><Skeleton className="h-5 w-20" /></TableCell>
                          <TableCell><Skeleton className="h-5 w-16" /></TableCell>
                          <TableCell><Skeleton className="h-4 w-20" /></TableCell>
                          <TableCell><Skeleton className="h-8 w-8" /></TableCell>
                        </TableRow>
                      ))
                    ) : influencers?.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={5} className="text-center py-8">
                          <p className="text-muted-foreground">{isPtBr ? "Nenhum influenciador" : "No influencers"}</p>
                        </TableCell>
                      </TableRow>
                    ) : (
                      influencers?.map((inf) => (
                        <TableRow key={inf.id}>
                          <TableCell>
                            <div className="flex items-center gap-3">
                              <InfluencerAvatar
                                name={inf.name}
                                photoUrl={inf.profile_photo_url}
                                size="sm"
                              />
                              <div>
                                <p className="font-medium">{inf.name}</p>
                                <p className="text-sm text-muted-foreground">@{inf.handle}</p>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>
                            <NicheBadge niche={inf.niche} />
                          </TableCell>
                          <TableCell>
                            <StatusBadge status={inf.status.toLowerCase() as any} />
                          </TableCell>
                          <TableCell className="text-sm text-muted-foreground">
                            {format(new Date(inf.created_at), "dd MMM yyyy", { locale })}
                          </TableCell>
                          <TableCell>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => navigate(`/influencer/${inf.id}`)}
                            >
                              <ExternalLink className="h-4 w-4" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="campaigns" className="mt-4">
            <Card>
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{isPtBr ? "Campanha" : "Campaign"}</TableHead>
                      <TableHead>{isPtBr ? "Marca" : "Brand"}</TableHead>
                      <TableHead>{isPtBr ? "Status" : "Status"}</TableHead>
                      <TableHead>{isPtBr ? "Criado em" : "Created"}</TableHead>
                      <TableHead className="w-[80px]"></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {campaignsLoading ? (
                      Array.from({ length: 3 }).map((_, i) => (
                        <TableRow key={i}>
                          <TableCell><Skeleton className="h-4 w-32" /></TableCell>
                          <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                          <TableCell><Skeleton className="h-5 w-16" /></TableCell>
                          <TableCell><Skeleton className="h-4 w-20" /></TableCell>
                          <TableCell><Skeleton className="h-8 w-8" /></TableCell>
                        </TableRow>
                      ))
                    ) : campaigns?.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={5} className="text-center py-8">
                          <p className="text-muted-foreground">{isPtBr ? "Nenhuma campanha" : "No campaigns"}</p>
                        </TableCell>
                      </TableRow>
                    ) : (
                      campaigns?.map((camp) => (
                        <TableRow key={camp.id}>
                          <TableCell className="font-medium">{camp.name}</TableCell>
                          <TableCell className="text-muted-foreground">{camp.brand_name || "-"}</TableCell>
                          <TableCell>
                            <StatusBadge status={camp.status.toLowerCase() as any} />
                          </TableCell>
                          <TableCell className="text-sm text-muted-foreground">
                            {format(new Date(camp.created_at), "dd MMM yyyy", { locale })}
                          </TableCell>
                          <TableCell>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => navigate(`/campaigns/${camp.id}`)}
                            >
                              <ExternalLink className="h-4 w-4" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
};

export default UserDetail;
