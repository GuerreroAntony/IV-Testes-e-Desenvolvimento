import { useState, useMemo } from "react";
import {
  Calendar as CalendarIcon,
  Clock,
  Loader2,
  Shuffle,
  Play,
  Pause,
  Eye,
  X,
  Check,
  AlertTriangle,
  CalendarDays,
  List,
  Send,
  Megaphone,
  Leaf,
} from "lucide-react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Calendar } from "@/components/ui/calendar";
import { Badge } from "@/components/ui/badge";
import { NicheBadge } from "@/components/ui/NicheBadge";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useInfluencers, useUpdateInfluencerStatus } from "@/hooks/useInfluencers";
import { useContentItems } from "@/hooks/useContentItems";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { format, startOfWeek, addDays, isSameDay } from "date-fns";
import { ptBR } from "date-fns/locale";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

const Scheduler = () => {
  const { data: influencers } = useInfluencers();
  const { data: allContent, refetch } = useContentItems();
  const updateInfluencerStatus = useUpdateInfluencerStatus();
  const queryClient = useQueryClient();

  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [selectedInfluencer, setSelectedInfluencer] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [sourceFilter, setSourceFilter] = useState<string>("all"); // organic vs campaign
  const [autoScheduling, setAutoScheduling] = useState(false);
  const [selectedItem, setSelectedItem] = useState<any>(null);
  const [view, setView] = useState<"calendar" | "queue">("calendar");

  const today = format(new Date(), "yyyy-MM-dd");
  const weekStart = startOfWeek(selectedDate, { weekStartsOn: 1 });
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));

  // Filter content
  const filteredContent = useMemo(() => {
    return (allContent || []).filter((c) => {
      const matchesInfluencer = selectedInfluencer === "all" || c.influencer_id === selectedInfluencer;
      const matchesStatus = statusFilter === "all" || c.status === statusFilter;
      const matchesType = typeFilter === "all" || c.type === typeFilter;
      // Source filter: organic (no campaign_id) vs campaign (has campaign_id)
      const matchesSource = sourceFilter === "all" || 
        (sourceFilter === "organic" && !c.campaign_id) || 
        (sourceFilter === "campaign" && !!c.campaign_id);
      return matchesInfluencer && matchesStatus && matchesType && matchesSource;
    });
  }, [allContent, selectedInfluencer, statusFilter, typeFilter, sourceFilter]);

  // Group content by date for calendar view
  const contentByDate = useMemo(() => {
    const grouped: Record<string, typeof filteredContent> = {};
    filteredContent.forEach((item) => {
      const dateKey = item.scheduled_at
        ? format(new Date(item.scheduled_at), "yyyy-MM-dd")
        : item.day_key || format(new Date(item.created_at), "yyyy-MM-dd");
      if (!grouped[dateKey]) grouped[dateKey] = [];
      grouped[dateKey].push(item);
    });
    return grouped;
  }, [filteredContent]);

  // Schedulable content (Approved or Draft)
  const schedulableContent = filteredContent.filter((c) =>
    ["Draft", "Approved"].includes(c.status)
  );

  const scheduledContent = filteredContent.filter((c) => c.status === "Scheduled");

  const handleAutoScheduleToday = async () => {
    setAutoScheduling(true);
    try {
      const { data, error } = await supabase.functions.invoke("auto-schedule", {
        body: {
          action: "schedule_today",
          targetDate: today,
          influencerIds: influencers?.filter((i) => i.status === "Active").map((i) => i.id),
        },
      });

      if (error) throw error;

      refetch();
      
      if (data?.summary) {
        toast.success(
          `Agendados: ${data.summary.scheduled}, Ignorados: ${data.summary.skipped}, Falhas: ${data.summary.failed}`
        );
      }
    } catch (error) {
      console.error("Auto-schedule error:", error);
      toast.error("Erro ao auto-agendar");
    } finally {
      setAutoScheduling(false);
    }
  };

  const handleAutoScheduleWeek = async () => {
    setAutoScheduling(true);
    try {
      const dates = weekDays.map((d) => format(d, "yyyy-MM-dd"));
      
      const { data, error } = await supabase.functions.invoke("auto-schedule", {
        body: {
          action: "schedule_week",
          targetDates: dates,
          influencerIds: influencers?.filter((i) => i.status === "Active").map((i) => i.id),
        },
      });

      if (error) throw error;

      refetch();
      
      if (data?.summary) {
        toast.success(
          `Semana: ${data.summary.scheduled} agendados, ${data.summary.skipped} ignorados`
        );
      }
    } catch (error) {
      console.error("Auto-schedule error:", error);
      toast.error("Erro ao auto-agendar semana");
    } finally {
      setAutoScheduling(false);
    }
  };

  const handlePauseAll = async () => {
    try {
      // Pause all influencers
      for (const inf of influencers || []) {
        if (inf.status === "Active") {
          await supabase
            .from("influencers")
            .update({ status: "Paused" })
            .eq("id", inf.id);

          await supabase
            .from("safety_rules")
            .update({ pause_reason: "Global pause" })
            .eq("influencer_id", inf.id);
        }
      }

      // Unschedule all future items
      await supabase
        .from("content_items")
        .update({ status: "Approved", scheduled_at: null })
        .eq("status", "Scheduled")
        .gte("scheduled_at", new Date().toISOString());

      await supabase.from("activity_logs").insert({
        event_type: "Paused",
        message: "All influencers paused - global kill switch",
      });

      queryClient.invalidateQueries({ queryKey: ["influencers"] });
      refetch();
      toast.success("Todos os influenciadores pausados");
    } catch (error) {
      toast.error("Erro ao pausar todos");
    }
  };

  const handleScheduleItem = async (item: any, windowStart: string, windowEnd: string) => {
    try {
      // Generate random time in window
      const [startH, startM] = windowStart.split(":").map(Number);
      const [endH, endM] = windowEnd.split(":").map(Number);
      const startMinutes = startH * 60 + startM;
      const endMinutes = endH * 60 + endM;
      const randomMinutes = startMinutes + Math.floor(Math.random() * (endMinutes - startMinutes));
      const hours = Math.floor(randomMinutes / 60);
      const minutes = randomMinutes % 60;

      const dateStr = item.day_key || today;
      const scheduledAt = new Date(`${dateStr}T${hours.toString().padStart(2, "0")}:${minutes.toString().padStart(2, "0")}:00-03:00`);

      await supabase
        .from("content_items")
        .update({
          status: "Scheduled",
          scheduled_at: scheduledAt.toISOString(),
          scheduled_window_start: windowStart,
          scheduled_window_end: windowEnd,
        })
        .eq("id", item.id);

      const influencer = influencers?.find((i) => i.id === item.influencer_id);
      await supabase.from("activity_logs").insert({
        influencer_id: item.influencer_id,
        event_type: "Scheduled",
        message: "Item scheduled manually",
        payload: {
          content_item_id: item.id,
          influencer_handle: influencer?.handle,
          scheduled_at: scheduledAt.toISOString(),
        },
      });

      refetch();
      setSelectedItem(null);
      toast.success("Item agendado!");
    } catch (error) {
      toast.error("Erro ao agendar");
    }
  };

  const handleUnschedule = async (item: any) => {
    try {
      await supabase
        .from("content_items")
        .update({
          status: "Approved",
          scheduled_at: null,
        })
        .eq("id", item.id);

      const influencer = influencers?.find((i) => i.id === item.influencer_id);
      await supabase.from("activity_logs").insert({
        influencer_id: item.influencer_id,
        event_type: "Scheduled",
        message: "Item unscheduled",
        payload: { content_item_id: item.id, influencer_handle: influencer?.handle },
      });

      refetch();
      setSelectedItem(null);
      toast.success("Agendamento removido");
    } catch (error) {
      toast.error("Erro ao desagendar");
    }
  };

  const handleApprove = async (item: any) => {
    try {
      await supabase.from("content_items").update({ status: "Approved" }).eq("id", item.id);
      refetch();
      toast.success("Item aprovado!");
    } catch (error) {
      toast.error("Erro ao aprovar");
    }
  };

  const handleMarkReadyToSend = async (item: any) => {
    try {
      await supabase
        .from("content_items")
        .update({ publish_pipeline_status: "ReadyToSend" })
        .eq("id", item.id);
      refetch();
      toast.success("Marcado como pronto para envio");
    } catch (error) {
      toast.error("Erro ao marcar");
    }
  };

  const handlePauseInfluencer = async (influencerId: string) => {
    try {
      await supabase.from("influencers").update({ status: "Paused" }).eq("id", influencerId);
      await supabase
        .from("safety_rules")
        .update({ pause_reason: "Manual pause from scheduler" })
        .eq("influencer_id", influencerId);

      // Unschedule future items
      await supabase
        .from("content_items")
        .update({ status: "Approved", scheduled_at: null })
        .eq("influencer_id", influencerId)
        .eq("status", "Scheduled")
        .gte("scheduled_at", new Date().toISOString());

      const influencer = influencers?.find((i) => i.id === influencerId);
      await supabase.from("activity_logs").insert({
        influencer_id: influencerId,
        event_type: "Paused",
        message: "Influencer paused",
        payload: { influencer_handle: influencer?.handle, reason: "Manual pause" },
      });

      queryClient.invalidateQueries({ queryKey: ["influencers"] });
      refetch();
      setSelectedItem(null);
      toast.success("Influenciador pausado");
    } catch (error) {
      toast.error("Erro ao pausar");
    }
  };

  const activeCount = influencers?.filter((i) => i.status === "Active").length || 0;

  return (
    <DashboardLayout>
      <div className="space-y-6 animate-fade-in">
        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
              <CalendarIcon className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h1 className="text-2xl font-semibold tracking-tight">Scheduler</h1>
              <p className="text-muted-foreground text-sm">
                Agende e gerencie publicações
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              onClick={handleAutoScheduleToday}
              disabled={autoScheduling}
              className="gap-2"
            >
              {autoScheduling ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Shuffle className="h-4 w-4" />
              )}
              Auto-schedule Today
            </Button>
            <Button
              onClick={handleAutoScheduleWeek}
              disabled={autoScheduling}
              variant="outline"
              className="gap-2"
            >
              <CalendarDays className="h-4 w-4" />
              Auto-schedule Week
            </Button>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="destructive" className="gap-2">
                  <Pause className="h-4 w-4" />
                  Pause All
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Pausar todos os influenciadores?</AlertDialogTitle>
                  <AlertDialogDescription>
                    Isso irá pausar todos os {activeCount} influenciadores ativos e desagendar
                    todo o conteúdo futuro. Esta ação pode ser revertida manualmente.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancelar</AlertDialogCancel>
                  <AlertDialogAction onClick={handlePauseAll}>
                    Confirmar Pause All
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </div>

        {/* Filters */}
        <Card>
          <CardContent className="pt-4">
            <div className="flex flex-wrap gap-3">
              <Select value={selectedInfluencer} onValueChange={setSelectedInfluencer}>
                <SelectTrigger className="w-40">
                  <SelectValue placeholder="Influencer" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos</SelectItem>
                  {influencers?.map((inf) => (
                    <SelectItem key={inf.id} value={inf.id}>
                      {inf.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-36">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos</SelectItem>
                  <SelectItem value="Draft">Draft</SelectItem>
                  <SelectItem value="Approved">Approved</SelectItem>
                  <SelectItem value="Scheduled">Scheduled</SelectItem>
                </SelectContent>
              </Select>
              <Select value={typeFilter} onValueChange={setTypeFilter}>
                <SelectTrigger className="w-32">
                  <SelectValue placeholder="Type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos</SelectItem>
                  <SelectItem value="FeedPost">FeedPost</SelectItem>
                  <SelectItem value="Story">Story</SelectItem>
                </SelectContent>
              </Select>
              <Select value={sourceFilter} onValueChange={setSourceFilter}>
                <SelectTrigger className="w-36">
                  <SelectValue placeholder="Fonte" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos</SelectItem>
                  <SelectItem value="organic">🌱 Orgânico</SelectItem>
                  <SelectItem value="campaign">📢 Campanha</SelectItem>
                </SelectContent>
              </Select>
              <div className="flex-1" />
              <Tabs value={view} onValueChange={(v) => setView(v as any)}>
                <TabsList>
                  <TabsTrigger value="calendar" className="gap-1">
                    <CalendarDays className="h-4 w-4" />
                    Calendar
                  </TabsTrigger>
                  <TabsTrigger value="queue" className="gap-1">
                    <List className="h-4 w-4" />
                    Queue
                  </TabsTrigger>
                </TabsList>
              </Tabs>
            </div>
          </CardContent>
        </Card>

        <div className="grid gap-6 lg:grid-cols-[300px,1fr]">
          {/* Calendar Sidebar */}
          <Card>
            <CardContent className="p-3">
              <Calendar
                mode="single"
                selected={selectedDate}
                onSelect={(d) => d && setSelectedDate(d)}
                locale={ptBR}
                className="rounded-md"
              />
              <Separator className="my-4" />
              <div className="space-y-3 px-2">
                <div className="flex justify-between">
                  <span className="text-sm text-muted-foreground">Schedulable</span>
                  <Badge variant="secondary">{schedulableContent.length}</Badge>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm text-muted-foreground">Scheduled</span>
                  <Badge className="bg-info/10 text-info">{scheduledContent.length}</Badge>
                </div>
                <Separator className="my-2" />
                <div className="flex justify-between items-center">
                  <span className="text-sm text-muted-foreground flex items-center gap-1">
                    <Leaf className="h-3 w-3 text-emerald-500" /> Orgânico
                  </span>
                  <Badge className="bg-emerald-500/10 text-emerald-600">
                    {filteredContent.filter(c => !c.campaign_id).length}
                  </Badge>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-muted-foreground flex items-center gap-1">
                    <Megaphone className="h-3 w-3 text-amber-500" /> Campanha
                  </span>
                  <Badge className="bg-amber-500/10 text-amber-600">
                    {filteredContent.filter(c => !!c.campaign_id).length}
                  </Badge>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Main Content */}
          {view === "calendar" ? (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle>Week View</CardTitle>
                <CardDescription>
                  {format(weekStart, "d MMM", { locale: ptBR })} -{" "}
                  {format(addDays(weekStart, 6), "d MMM yyyy", { locale: ptBR })}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-7 gap-2">
                  {weekDays.map((day) => {
                    const dateKey = format(day, "yyyy-MM-dd");
                    const dayContent = contentByDate[dateKey] || [];
                    const isToday = isSameDay(day, new Date());
                    const isSelected = isSameDay(day, selectedDate);

                    return (
                      <div
                        key={dateKey}
                        onClick={() => setSelectedDate(day)}
                        className={`min-h-36 p-2 rounded-lg border cursor-pointer transition-colors ${
                          isSelected
                            ? "border-primary bg-primary/5"
                            : isToday
                            ? "border-info/50 bg-info/5"
                            : "border-border/50 bg-card/50 hover:bg-card"
                        }`}
                      >
                        <p
                          className={`text-xs font-medium mb-2 ${
                            isSelected ? "text-primary" : isToday ? "text-info" : "text-muted-foreground"
                          }`}
                        >
                          {format(day, "EEE d", { locale: ptBR })}
                        </p>
                        <div className="space-y-1">
                          {dayContent.slice(0, 4).map((item) => {
                            const influencer = influencers?.find((i) => i.id === item.influencer_id);
                            const isCampaign = !!item.campaign_id;
                            return (
                              <div
                                key={item.id}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedItem(item);
                                }}
                                className={`p-1.5 rounded text-xs cursor-pointer hover:opacity-80 ${
                                  item.status === "Scheduled"
                                    ? "bg-info/10 border border-info/20"
                                    : item.status === "Approved"
                                    ? "bg-success/10 border border-success/20"
                                    : "bg-muted/50 border border-border/50"
                                } ${isCampaign ? "ring-1 ring-amber-500/40" : ""}`}
                              >
                                <div className="flex items-center gap-1 mb-0.5">
                                  {isCampaign ? (
                                    <Megaphone className="h-3 w-3 text-amber-500" />
                                  ) : (
                                    <Leaf className="h-3 w-3 text-emerald-500" />
                                  )}
                                  <Clock className="h-3 w-3 text-muted-foreground" />
                                  <span className="text-muted-foreground">
                                    {item.scheduled_at
                                      ? format(new Date(item.scheduled_at), "HH:mm")
                                      : "--:--"}
                                  </span>
                                </div>
                                <p className="font-medium truncate">{influencer?.name?.split(" ")[0]}</p>
                              </div>
                            );
                          })}
                          {dayContent.length > 4 && (
                            <p className="text-xs text-muted-foreground text-center">
                              +{dayContent.length - 4} more
                            </p>
                          )}
                          {dayContent.length === 0 && (
                            <p className="text-xs text-muted-foreground/50 text-center py-6">
                              Empty
                            </p>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle>Queue</CardTitle>
                <CardDescription>All content items</CardDescription>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Influencer</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Fonte</TableHead>
                      <TableHead>Topic</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Scheduled</TableHead>
                      <TableHead>Window</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredContent.slice(0, 50).map((item) => {
                      const influencer = influencers?.find((i) => i.id === item.influencer_id);
                      const isCampaign = !!item.campaign_id;
                      return (
                        <TableRow key={item.id}>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              {influencer && <NicheBadge niche={influencer.niche} />}
                              <span className="text-sm">{influencer?.name?.split(" ")[0]}</span>
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline">{item.type}</Badge>
                          </TableCell>
                          <TableCell>
                            {isCampaign ? (
                              <Badge className="bg-amber-500/10 text-amber-600 border-amber-500/30 gap-1">
                                <Megaphone className="h-3 w-3" />
                                Campanha
                              </Badge>
                            ) : (
                              <Badge className="bg-emerald-500/10 text-emerald-600 border-emerald-500/30 gap-1">
                                <Leaf className="h-3 w-3" />
                                Orgânico
                              </Badge>
                            )}
                          </TableCell>
                          <TableCell className="max-w-40 truncate">{item.topic || "-"}</TableCell>
                          <TableCell>
                            <StatusBadge status={item.status.toLowerCase() as any} />
                          </TableCell>
                          <TableCell>
                            {item.scheduled_at
                              ? format(new Date(item.scheduled_at), "d/M HH:mm")
                              : "-"}
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {item.scheduled_window_start && item.scheduled_window_end
                              ? `${item.scheduled_window_start}-${item.scheduled_window_end}`
                              : "-"}
                          </TableCell>
                          <TableCell className="text-right">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setSelectedItem(item)}
                            >
                              <Eye className="h-4 w-4" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Item Detail Dialog */}
        <ItemDetailDialog
          item={selectedItem}
          influencer={influencers?.find((i) => i.id === selectedItem?.influencer_id)}
          onClose={() => setSelectedItem(null)}
          onApprove={handleApprove}
          onSchedule={handleScheduleItem}
          onUnschedule={handleUnschedule}
          onPauseInfluencer={handlePauseInfluencer}
          onMarkReadyToSend={handleMarkReadyToSend}
        />
      </div>
    </DashboardLayout>
  );
};

interface ItemDetailDialogProps {
  item: any;
  influencer: any;
  onClose: () => void;
  onApprove: (item: any) => void;
  onSchedule: (item: any, start: string, end: string) => void;
  onUnschedule: (item: any) => void;
  onPauseInfluencer: (id: string) => void;
  onMarkReadyToSend: (item: any) => void;
}

function ItemDetailDialog({
  item,
  influencer,
  onClose,
  onApprove,
  onSchedule,
  onUnschedule,
  onPauseInfluencer,
  onMarkReadyToSend,
}: ItemDetailDialogProps) {
  const [windowStart, setWindowStart] = useState(item?.scheduled_window_start || "09:00");
  const [windowEnd, setWindowEnd] = useState(item?.scheduled_window_end || "11:00");

  if (!item) return null;

  const isCampaign = !!item.campaign_id;

  return (
    <Dialog open={!!item} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[90vh]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {item.type} - {influencer?.name}
            {isCampaign ? (
              <Badge className="bg-amber-500/10 text-amber-600 border-amber-500/30 gap-1 ml-2">
                <Megaphone className="h-3 w-3" />
                Campanha
              </Badge>
            ) : (
              <Badge className="bg-emerald-500/10 text-emerald-600 border-emerald-500/30 gap-1 ml-2">
                <Leaf className="h-3 w-3" />
                Orgânico
              </Badge>
            )}
          </DialogTitle>
          <DialogDescription className="flex items-center gap-2">
            <StatusBadge status={item.status.toLowerCase() as any} />
            {item.scheduled_at && (
              <span className="text-sm">
                Agendado: {format(new Date(item.scheduled_at), "dd/MM/yyyy HH:mm")}
              </span>
            )}
          </DialogDescription>
        </DialogHeader>

        <ScrollArea className="max-h-[50vh] pr-4">
          <div className="space-y-4">
            <div>
              <p className="text-xs text-muted-foreground mb-1">Tópico</p>
              <p className="font-medium">{item.topic}</p>
            </div>

            {item.hook_a && (
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-muted-foreground mb-1">Hook A</p>
                  <p className="text-sm bg-muted/30 p-2 rounded">{item.hook_a}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground mb-1">Hook B</p>
                  <p className="text-sm bg-muted/30 p-2 rounded">{item.hook_b}</p>
                </div>
              </div>
            )}

            {item.caption_v1 && (
              <div>
                <p className="text-xs text-muted-foreground mb-1">Caption V1</p>
                <p className="text-sm bg-muted/30 p-2 rounded whitespace-pre-wrap line-clamp-4">
                  {item.caption_v1}
                </p>
              </div>
            )}

            {item.hashtags && (
              <div>
                <p className="text-xs text-muted-foreground mb-1">Hashtags</p>
                <p className="text-sm text-primary">{item.hashtags}</p>
              </div>
            )}

            {item.cta && (
              <div>
                <p className="text-xs text-muted-foreground mb-1">CTA</p>
                <p className="text-sm">{item.cta}</p>
              </div>
            )}

            <Separator />

            {/* Window Settings */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Window Start</Label>
                <Input
                  type="time"
                  value={windowStart}
                  onChange={(e) => setWindowStart(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label>Window End</Label>
                <Input
                  type="time"
                  value={windowEnd}
                  onChange={(e) => setWindowEnd(e.target.value)}
                />
              </div>
            </div>
          </div>
        </ScrollArea>

        <DialogFooter className="flex-wrap gap-2">
          <Button
            variant="outline"
            onClick={() => onPauseInfluencer(item.influencer_id)}
            className="gap-1 text-warning"
          >
            <Pause className="h-4 w-4" />
            Pause Influencer
          </Button>
          <div className="flex-1" />
          {item.status === "Draft" && (
            <Button variant="outline" onClick={() => onApprove(item)} className="gap-1">
              <Check className="h-4 w-4" />
              Approve
            </Button>
          )}
          {item.status === "Scheduled" ? (
            <>
              <Button variant="outline" onClick={() => onUnschedule(item)} className="gap-1">
                <X className="h-4 w-4" />
                Unschedule
              </Button>
              <Button onClick={() => onMarkReadyToSend(item)} className="gap-1">
                <Send className="h-4 w-4" />
                Mark ReadyToSend
              </Button>
            </>
          ) : (
            <Button
              onClick={() => onSchedule(item, windowStart, windowEnd)}
              disabled={item.status === "Draft"}
              className="gap-1"
            >
              <Play className="h-4 w-4" />
              Schedule
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default Scheduler;
