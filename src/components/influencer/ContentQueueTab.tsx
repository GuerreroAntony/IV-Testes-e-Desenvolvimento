import { useState, useMemo } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Calendar, Clock, Image, Video, Layers, Camera, MessageSquare, Filter, Eye } from "lucide-react";
import { ContentItem } from "@/types/database";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

interface ContentQueueTabProps {
  contentItems: ContentItem[] | undefined;
  influencerName: string;
}

const FORMAT_ICONS: Record<string, React.ReactNode> = {
  StaticPhoto: <Image className="h-4 w-4" />,
  SelfiePhoto: <Camera className="h-4 w-4" />,
  ReelVideo: <Video className="h-4 w-4" />,
  Reel: <Video className="h-4 w-4" />,
  Carousel: <Layers className="h-4 w-4" />,
  Story: <MessageSquare className="h-4 w-4" />,
  FeedPost: <Image className="h-4 w-4" />,
};

const STATUS_ORDER = ["Scheduled", "Approved", "Draft", "Published", "Rejected"];

export function ContentQueueTab({ contentItems, influencerName }: ContentQueueTabProps) {
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [typeFilter, setTypeFilter] = useState<string>("all");

  const stats = useMemo(() => {
    if (!contentItems) return { total: 0, scheduled: 0, approved: 0, draft: 0, published: 0 };
    return {
      total: contentItems.length,
      scheduled: contentItems.filter(c => c.status === "Scheduled").length,
      approved: contentItems.filter(c => c.status === "Approved").length,
      draft: contentItems.filter(c => c.status === "Draft").length,
      published: contentItems.filter(c => c.status === "Published").length,
    };
  }, [contentItems]);

  const filteredItems = useMemo(() => {
    if (!contentItems) return [];
    let items = [...contentItems];
    
    if (statusFilter !== "all") {
      items = items.filter(c => c.status === statusFilter);
    }
    if (typeFilter !== "all") {
      items = items.filter(c => c.type === typeFilter || c.format_type === typeFilter);
    }

    // Sort by status priority, then by scheduled date
    return items.sort((a, b) => {
      const statusA = STATUS_ORDER.indexOf(a.status);
      const statusB = STATUS_ORDER.indexOf(b.status);
      if (statusA !== statusB) return statusA - statusB;
      
      if (a.scheduled_at && b.scheduled_at) {
        return new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime();
      }
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });
  }, [contentItems, statusFilter, typeFilter]);

  const contentTypes = useMemo(() => {
    if (!contentItems) return [];
    const types = new Set<string>();
    contentItems.forEach(c => {
      if (c.format_type) types.add(c.format_type);
      if (c.type) types.add(c.type);
    });
    return Array.from(types);
  }, [contentItems]);

  return (
    <div className="space-y-6">
      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-5">
        <Card className="cursor-pointer hover:bg-muted/50 transition-colors" onClick={() => setStatusFilter("all")}>
          <CardContent className="pt-4">
            <div className="text-2xl font-bold">{stats.total}</div>
            <p className="text-sm text-muted-foreground">Total</p>
          </CardContent>
        </Card>
        <Card className="cursor-pointer hover:bg-muted/50 transition-colors" onClick={() => setStatusFilter("Scheduled")}>
          <CardContent className="pt-4">
            <div className="text-2xl font-bold text-blue-500">{stats.scheduled}</div>
            <p className="text-sm text-muted-foreground">Agendados</p>
          </CardContent>
        </Card>
        <Card className="cursor-pointer hover:bg-muted/50 transition-colors" onClick={() => setStatusFilter("Approved")}>
          <CardContent className="pt-4">
            <div className="text-2xl font-bold text-green-500">{stats.approved}</div>
            <p className="text-sm text-muted-foreground">Aprovados</p>
          </CardContent>
        </Card>
        <Card className="cursor-pointer hover:bg-muted/50 transition-colors" onClick={() => setStatusFilter("Draft")}>
          <CardContent className="pt-4">
            <div className="text-2xl font-bold text-yellow-500">{stats.draft}</div>
            <p className="text-sm text-muted-foreground">Rascunhos</p>
          </CardContent>
        </Card>
        <Card className="cursor-pointer hover:bg-muted/50 transition-colors" onClick={() => setStatusFilter("Published")}>
          <CardContent className="pt-4">
            <div className="text-2xl font-bold text-purple-500">{stats.published}</div>
            <p className="text-sm text-muted-foreground">Publicados</p>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg flex items-center gap-2">
              <Filter className="h-5 w-5" />
              Filtros
            </CardTitle>
            {(statusFilter !== "all" || typeFilter !== "all") && (
              <Button variant="ghost" size="sm" onClick={() => { setStatusFilter("all"); setTypeFilter("all"); }}>
                Limpar filtros
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">Status</label>
              <Tabs value={statusFilter} onValueChange={setStatusFilter}>
                <TabsList>
                  <TabsTrigger value="all">Todos</TabsTrigger>
                  <TabsTrigger value="Scheduled">Agendados</TabsTrigger>
                  <TabsTrigger value="Approved">Aprovados</TabsTrigger>
                  <TabsTrigger value="Draft">Rascunhos</TabsTrigger>
                  <TabsTrigger value="Published">Publicados</TabsTrigger>
                </TabsList>
              </Tabs>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Tipo</label>
              <Tabs value={typeFilter} onValueChange={setTypeFilter}>
                <TabsList>
                  <TabsTrigger value="all">Todos</TabsTrigger>
                  {contentTypes.map(type => (
                    <TabsTrigger key={type} value={type} className="gap-1">
                      {FORMAT_ICONS[type]}
                      {type}
                    </TabsTrigger>
                  ))}
                </TabsList>
              </Tabs>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Content List */}
      <Card>
        <CardHeader>
          <CardTitle>Conteúdos ({filteredItems.length})</CardTitle>
          <CardDescription>Fila de conteúdos de {influencerName}</CardDescription>
        </CardHeader>
        <CardContent>
          {filteredItems.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <Calendar className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>Nenhum conteúdo encontrado</p>
              {statusFilter !== "all" && (
                <Button variant="link" onClick={() => setStatusFilter("all")}>
                  Ver todos os status
                </Button>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {filteredItems.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center gap-4 p-4 rounded-lg bg-muted/30 hover:bg-muted/50 transition-colors"
                >
                  {/* Thumbnail */}
                  <div className="w-16 h-16 rounded-lg overflow-hidden bg-neutral-800 flex-shrink-0">
                    {item.visual_asset_url ? (
                      <img
                        src={item.visual_asset_url}
                        alt=""
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-muted-foreground">
                        {FORMAT_ICONS[item.format_type || item.type] || <Image className="h-6 w-6" />}
                      </div>
                    )}
                  </div>

                  {/* Content Info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-medium truncate">{item.topic || "Sem título"}</span>
                      <Badge variant="outline" className="gap-1 flex-shrink-0">
                        {FORMAT_ICONS[item.format_type || item.type]}
                        {item.format_type || item.type}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-3 text-sm text-muted-foreground">
                      {item.scheduled_at && (
                        <span className="flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {format(new Date(item.scheduled_at), "dd/MM HH:mm", { locale: ptBR })}
                        </span>
                      )}
                      <span className="flex items-center gap-1">
                        <Calendar className="h-3 w-3" />
                        {format(new Date(item.created_at), "dd/MM/yy", { locale: ptBR })}
                      </span>
                      {item.campaign_id && (
                        <Badge variant="secondary" className="text-xs">Campanha</Badge>
                      )}
                    </div>
                  </div>

                  {/* Status */}
                  <div className="flex items-center gap-2">
                    <StatusBadge status={item.status.toLowerCase() as any} />
                    <Button variant="ghost" size="icon">
                      <Eye className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
