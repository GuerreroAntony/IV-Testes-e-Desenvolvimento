import { useState } from "react";
import { format, parseISO, isToday } from "date-fns";
import { ptBR } from "date-fns/locale";
import { motion, AnimatePresence } from "framer-motion";
import {
  Calendar as CalendarIcon,
  Image as ImageIcon,
  Video,
  FileText,
  Megaphone,
  Sparkles,
  Check,
  Clock,
  Download,
  Copy,
  ChevronLeft,
  ChevronRight,
  X,
  Lock,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { CalendarDay, CalendarItem, useMarkAsPosted } from "@/hooks/useCalendarContent";
import { cn } from "@/lib/utils";

interface ContentCalendarProps {
  calendarDays: CalendarDay[] | undefined;
  isLoading: boolean;
  viewMode: 'creator' | 'advertiser';
  emptyMessage?: string;
}

const getTypeIcon = (type: string) => {
  switch (type) {
    case 'FeedPost':
      return <ImageIcon className="h-3 w-3" />;
    case 'Story':
      return <FileText className="h-3 w-3" />;
    case 'VideoShort':
      return <Video className="h-3 w-3" />;
    default:
      return <FileText className="h-3 w-3" />;
  }
};

const getTypeLabel = (type: string) => {
  switch (type) {
    case 'FeedPost':
      return 'Feed';
    case 'Story':
      return 'Story';
    case 'VideoShort':
      return 'Vídeo';
    default:
      return type;
  }
};

const getStatusBadge = (status: string, source: string) => {
  if (source === 'campaign') {
    switch (status) {
      case 'delivered':
      case 'posted':
        return { label: 'Entregue', variant: 'default' as const, className: 'bg-green-500/20 text-green-400 border-green-500/30' };
      case 'ready':
        return { label: 'Pronto', variant: 'default' as const, className: 'bg-primary/20 text-primary border-primary/30' };
      case 'scheduled':
        return { label: 'Agendado', variant: 'default' as const, className: 'bg-amber-500/20 text-amber-400 border-amber-500/30' };
      default:
        return { label: 'Rascunho', variant: 'secondary' as const, className: '' };
    }
  } else {
    switch (status) {
      case 'posted':
        return { label: 'Postado', variant: 'default' as const, className: 'bg-green-500/20 text-green-400 border-green-500/30' };
      case 'ready':
        return { label: 'Pronto', variant: 'default' as const, className: 'bg-primary/20 text-primary border-primary/30' };
      case 'scheduled':
        return { label: 'Agendado', variant: 'default' as const, className: 'bg-amber-500/20 text-amber-400 border-amber-500/30' };
      default:
        return { label: 'Rascunho', variant: 'secondary' as const, className: '' };
    }
  }
};

export function ContentCalendar({ calendarDays, isLoading, viewMode, emptyMessage }: ContentCalendarProps) {
  const [selectedItem, setSelectedItem] = useState<CalendarItem | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [selectedDay, setSelectedDay] = useState<CalendarDay | null>(null);
  const [dayDetailOpen, setDayDetailOpen] = useState(false);
  const [weekOffset, setWeekOffset] = useState(0);
  const markAsPosted = useMarkAsPosted();
  
  // Get 7 days at a time
  const visibleDays = calendarDays?.slice(weekOffset * 7, (weekOffset + 1) * 7) || [];
  const maxWeeks = Math.ceil((calendarDays?.length || 30) / 7);
  
  const handleCopyText = (text: string) => {
    navigator.clipboard.writeText(text);
    toast.success("Texto copiado!");
  };
  
  const handleDownload = async (url: string, filename: string) => {
    const { downloadFile } = await import("@/lib/downloadUtils");
    await downloadFile(url, filename);
    toast.success("Download iniciado!");
  };
  
  const handleMarkAsPosted = async () => {
    if (!selectedItem) return;
    await markAsPosted.mutateAsync(selectedItem.id);
    setDetailOpen(false);
    setSelectedItem(null);
  };
  
  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-7 gap-2">
          {Array.from({ length: 7 }).map((_, i) => (
            <Skeleton key={i} className="h-32 rounded-lg" />
          ))}
        </div>
      </div>
    );
  }
  
  const hasAnyContent = calendarDays?.some(day => day.items.length > 0);
  
  if (!hasAnyContent) {
    return (
      <Card>
        <CardContent className="p-8 text-center">
          <CalendarIcon className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
          <p className="font-medium text-foreground mb-2">Calendário vazio</p>
          <p className="text-sm text-muted-foreground max-w-md mx-auto">
            {emptyMessage || "Nenhum conteúdo agendado para os próximos 30 dias."}
          </p>
        </CardContent>
      </Card>
    );
  }
  
  return (
    <div className="space-y-4">
      {/* Navigation */}
      <div className="flex items-center justify-between">
        <Button
          variant="outline"
          size="sm"
          onClick={() => setWeekOffset(Math.max(0, weekOffset - 1))}
          disabled={weekOffset === 0}
        >
          <ChevronLeft className="h-4 w-4 mr-1" />
          Semana anterior
        </Button>
        
        <span className="text-sm text-muted-foreground">
          Semana {weekOffset + 1} de {maxWeeks}
        </span>
        
        <Button
          variant="outline"
          size="sm"
          onClick={() => setWeekOffset(Math.min(maxWeeks - 1, weekOffset + 1))}
          disabled={weekOffset >= maxWeeks - 1}
        >
          Próxima semana
          <ChevronRight className="h-4 w-4 ml-1" />
        </Button>
      </div>
      
      {/* Calendar Grid */}
      <div className="grid grid-cols-7 gap-2">
        {visibleDays.map((day) => {
          const date = parseISO(day.date);
          const dayName = format(date, 'EEE', { locale: ptBR });
          const dayNumber = format(date, 'd');
          const monthName = format(date, 'MMM', { locale: ptBR });
          
          return (
            <div
              key={day.date}
              className={cn(
                "min-h-[120px] rounded-lg border p-2 transition-colors relative",
                day.isToday 
                  ? "border-primary bg-primary/5" 
                  : day.isLocked
                    ? "border-amber-500/30 bg-amber-500/5"
                    : "border-border bg-card hover:bg-accent/30"
              )}
            >
              {/* Locked Overlay */}
              {day.isLocked && (
                <div className="absolute inset-0 bg-background/60 backdrop-blur-[1px] rounded-lg flex items-center justify-center z-10">
                  <div className="text-center">
                    <Lock className="h-5 w-5 text-amber-500 mx-auto mb-1" />
                    <span className="text-[10px] text-amber-600 dark:text-amber-400">Bloqueado</span>
                  </div>
                </div>
              )}
              
              {/* Day Header - clickable to open day detail */}
              <button
                className="flex items-center justify-between mb-2 w-full text-left group"
                onClick={() => {
                  setSelectedDay(day);
                  setDayDetailOpen(true);
                }}
              >
                <div>
                  <span className="text-xs text-muted-foreground capitalize">{dayName}</span>
                  <p className={cn(
                    "text-lg font-bold group-hover:underline",
                    day.isToday ? "text-primary" : day.isLocked ? "text-amber-500" : "text-foreground"
                  )}>
                    {dayNumber}
                  </p>
                </div>
                {day.isToday && (
                  <Badge variant="default" className="text-[10px] px-1.5 py-0">
                    Hoje
                  </Badge>
                )}
              </button>
              
              {/* Items */}
              <div className="space-y-1">
                {day.items.slice(0, 3).map((item) => (
                  <motion.button
                    key={item.id}
                    className={cn(
                      "w-full text-left p-1.5 rounded text-xs transition-colors",
                      item.source === 'campaign'
                        ? "bg-primary/10 hover:bg-primary/20 border border-primary/30"
                        : "bg-muted hover:bg-muted/80 border border-border"
                    )}
                    onClick={() => {
                      setSelectedItem(item);
                      setDetailOpen(true);
                    }}
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                  >
                    <div className="flex items-center gap-1">
                      {item.source === 'campaign' ? (
                        <Megaphone className="h-3 w-3 text-primary shrink-0" />
                      ) : (
                        <Sparkles className="h-3 w-3 text-muted-foreground shrink-0" />
                      )}
                      <span className="truncate font-medium">
                        {item.source === 'campaign' ? item.campaign?.name : getTypeLabel(item.type)}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 mt-0.5 text-muted-foreground">
                      {getTypeIcon(item.type)}
                      <span className="truncate">@{item.influencer.handle}</span>
                    </div>
                  </motion.button>
                ))}
                
                {day.items.length > 3 && (
                  <p className="text-[10px] text-muted-foreground text-center">
                    +{day.items.length - 3} mais
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>
      
      {/* Day Detail Dialog */}
      <Dialog open={dayDetailOpen} onOpenChange={setDayDetailOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CalendarIcon className="h-5 w-5 text-primary" />
              {selectedDay && format(parseISO(selectedDay.date), "EEEE, d 'de' MMMM", { locale: ptBR })}
            </DialogTitle>
            <DialogDescription>
              {selectedDay?.items.length 
                ? `${selectedDay.items.length} conteúdo(s) agendado(s)`
                : "Nenhum conteúdo agendado para este dia"
              }
            </DialogDescription>
          </DialogHeader>
          
          <ScrollArea className="max-h-[60vh]">
            <div className="space-y-2 pr-2">
              {selectedDay?.isLocked ? (
                <div className="flex flex-col items-center py-8 text-center">
                  <Lock className="h-8 w-8 text-amber-500 mb-2" />
                  <p className="text-sm text-muted-foreground">Este dia está bloqueado. Regularize o pagamento para acessar.</p>
                </div>
              ) : selectedDay?.items.length === 0 ? (
                <div className="flex flex-col items-center py-8 text-center">
                  <CalendarIcon className="h-8 w-8 text-muted-foreground mb-2" />
                  <p className="text-sm text-muted-foreground">Nenhum conteúdo agendado.</p>
                </div>
              ) : (
                selectedDay?.items.map((item) => {
                  const statusBadge = getStatusBadge(item.status, item.source);
                  return (
                    <motion.button
                      key={item.id}
                      className="w-full text-left p-3 rounded-lg border border-border bg-card hover:bg-accent/40 transition-colors"
                      onClick={() => {
                        setDayDetailOpen(false);
                        setSelectedItem(item);
                        setDetailOpen(true);
                      }}
                      whileHover={{ scale: 1.01 }}
                      whileTap={{ scale: 0.99 }}
                    >
                      <div className="flex items-start gap-3">
                        {/* Thumbnail */}
                        <div className="shrink-0 w-14 h-14 rounded-md overflow-hidden bg-muted flex items-center justify-center">
                          {item.content.visual_asset_url ? (
                            <img 
                              src={item.content.visual_asset_url} 
                              alt="" 
                              className="w-full h-full object-cover"
                            />
                          ) : item.content.video_asset_url ? (
                            <Video className="h-6 w-6 text-muted-foreground" />
                          ) : (
                            getTypeIcon(item.type) ? (
                              <div className="scale-150 text-muted-foreground">
                                {getTypeIcon(item.type)}
                              </div>
                            ) : (
                              <FileText className="h-6 w-6 text-muted-foreground" />
                            )
                          )}
                        </div>
                        
                        {/* Info */}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5 mb-1">
                            <Avatar className="h-5 w-5">
                              <AvatarImage src={item.influencer.profile_photo_url || undefined} />
                              <AvatarFallback className="text-[10px]">{item.influencer.name[0]}</AvatarFallback>
                            </Avatar>
                            <span className="text-xs font-medium truncate">@{item.influencer.handle}</span>
                          </div>
                          
                          <p className="text-sm font-medium truncate">
                            {item.content.topic || getTypeLabel(item.type)}
                          </p>
                          
                          <div className="flex items-center gap-2 mt-1">
                            <div className="flex items-center gap-1 text-xs text-muted-foreground">
                              {item.source === 'campaign' ? (
                                <Megaphone className="h-3 w-3 text-primary" />
                              ) : (
                                <Sparkles className="h-3 w-3" />
                              )}
                              <span>{getTypeLabel(item.type)}</span>
                            </div>
                            <Badge 
                              variant={statusBadge.variant}
                              className={cn("text-[10px] px-1.5 py-0", statusBadge.className)}
                            >
                              {statusBadge.label}
                            </Badge>
                          </div>
                        </div>
                        
                        <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0 mt-1" />
                      </div>
                    </motion.button>
                  );
                })
              )}
            </div>
          </ScrollArea>
        </DialogContent>
      </Dialog>
      
      {/* Detail Dialog */}
      <Dialog open={detailOpen} onOpenChange={setDetailOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {selectedItem?.source === 'campaign' ? (
                <>
                  <Megaphone className="h-5 w-5 text-primary" />
                  Campanha: {selectedItem?.campaign?.name}
                </>
              ) : (
                <>
                  <Sparkles className="h-5 w-5 text-muted-foreground" />
                  Conteúdo Orgânico
                </>
              )}
            </DialogTitle>
            <DialogDescription>
              {selectedItem && format(parseISO(selectedItem.date), "EEEE, d 'de' MMMM", { locale: ptBR })}
            </DialogDescription>
          </DialogHeader>
          
          {selectedItem && (
            <div className="space-y-4">
              {/* Influencer */}
              <div className="flex items-center gap-3 p-3 bg-muted rounded-lg">
                <Avatar className="h-10 w-10">
                  <AvatarImage src={selectedItem.influencer.profile_photo_url || undefined} />
                  <AvatarFallback>{selectedItem.influencer.name[0]}</AvatarFallback>
                </Avatar>
                <div>
                  <p className="font-medium">{selectedItem.influencer.name}</p>
                  <p className="text-sm text-muted-foreground">@{selectedItem.influencer.handle}</p>
                </div>
                <div className="ml-auto flex items-center gap-2">
                  {getTypeIcon(selectedItem.type)}
                  <span className="text-sm">{getTypeLabel(selectedItem.type)}</span>
                </div>
              </div>
              
              {/* Status */}
              <div className="flex items-center gap-2">
                <span className="text-sm text-muted-foreground">Status:</span>
                <Badge 
                  variant={getStatusBadge(selectedItem.status, selectedItem.source).variant}
                  className={getStatusBadge(selectedItem.status, selectedItem.source).className}
                >
                  {getStatusBadge(selectedItem.status, selectedItem.source).label}
                </Badge>
              </div>
              
              {/* Visual */}
              {selectedItem.content.visual_asset_url && (
                <div className="relative rounded-lg overflow-hidden">
                  <img 
                    src={selectedItem.content.visual_asset_url} 
                    alt="Preview"
                    className="w-full aspect-square object-cover"
                  />
                  <Button
                    size="sm"
                    variant="secondary"
                    className="absolute bottom-2 right-2"
                    onClick={() => handleDownload(
                      selectedItem.content.visual_asset_url!,
                      `${selectedItem.influencer.handle}-${selectedItem.date}.jpg`
                    )}
                  >
                    <Download className="h-4 w-4 mr-1" />
                    Baixar
                  </Button>
                </div>
              )}
              
              {/* Caption */}
              {selectedItem.content.caption && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium">Legenda:</span>
                    <Button 
                      size="sm" 
                      variant="ghost"
                      onClick={() => handleCopyText(selectedItem.content.caption!)}
                    >
                      <Copy className="h-4 w-4 mr-1" />
                      Copiar
                    </Button>
                  </div>
                  <div className="p-3 bg-muted rounded-lg text-sm whitespace-pre-wrap max-h-32 overflow-y-auto">
                    {selectedItem.content.caption}
                  </div>
                </div>
              )}
              
              {/* Hashtags */}
              {selectedItem.content.hashtags && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium">Hashtags:</span>
                    <Button 
                      size="sm" 
                      variant="ghost"
                      onClick={() => handleCopyText(selectedItem.content.hashtags!)}
                    >
                      <Copy className="h-4 w-4 mr-1" />
                      Copiar
                    </Button>
                  </div>
                  <div className="p-3 bg-muted rounded-lg text-sm text-primary">
                    {selectedItem.content.hashtags}
                  </div>
                </div>
              )}
              
              {/* Instructions for Creator */}
              {viewMode === 'creator' && selectedItem.status !== 'posted' && selectedItem.status !== 'delivered' && (
                <div className="p-3 bg-amber-500/10 border border-amber-500/30 rounded-lg">
                  <p className="text-sm text-amber-600 dark:text-amber-400">
                    <strong>Instrução:</strong> Baixe a imagem e copie os textos acima. 
                    Poste manualmente no Instagram e depois clique em "Marcar como Postado".
                  </p>
                </div>
              )}
            </div>
          )}
          
          <DialogFooter>
            <Button variant="outline" onClick={() => setDetailOpen(false)}>
              Fechar
            </Button>
            {viewMode === 'creator' && selectedItem && selectedItem.status !== 'posted' && selectedItem.status !== 'delivered' && (
              <Button onClick={handleMarkAsPosted} disabled={markAsPosted.isPending}>
                <Check className="h-4 w-4 mr-1" />
                {markAsPosted.isPending ? "Salvando..." : "Marcar como Postado"}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
