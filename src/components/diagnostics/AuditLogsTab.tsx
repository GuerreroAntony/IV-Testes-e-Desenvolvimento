import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Download, Search, RefreshCw } from "lucide-react";
import { useActivityLogs } from "@/hooks/useActivityLogs";
import { useInfluencers } from "@/hooks/useInfluencers";
import { format } from "date-fns";
import { toast } from "sonner";

const EVENT_TYPES = [
  'PersonaGenerated',
  'ContentGenerated',
  'Scheduled',
  'Published',
  'ReplyPosted',
  'Paused',
  'Error',
];

export function AuditLogsTab() {
  const [influencerFilter, setInfluencerFilter] = useState<string>("all");
  const [eventTypeFilter, setEventTypeFilter] = useState<string>("all");
  const [searchTerm, setSearchTerm] = useState("");

  const { data: logs, isLoading, refetch } = useActivityLogs();
  const { data: influencers } = useInfluencers();

  const filteredLogs = logs?.filter(log => {
    if (influencerFilter !== "all" && log.influencer_id !== influencerFilter) {
      return false;
    }
    if (eventTypeFilter !== "all" && log.event_type !== eventTypeFilter) {
      return false;
    }
    if (searchTerm && !log.message?.toLowerCase().includes(searchTerm.toLowerCase())) {
      return false;
    }
    return true;
  }) || [];

  const getInfluencerHandle = (influencerId: string | null) => {
    if (!influencerId) return 'System';
    const influencer = influencers?.find(i => i.id === influencerId);
    return influencer?.handle || 'Unknown';
  };

  const getEventTypeBadgeVariant = (eventType: string): 'default' | 'secondary' | 'destructive' | 'outline' => {
    switch (eventType) {
      case 'Error':
        return 'destructive';
      case 'Paused':
        return 'secondary';
      case 'Published':
        return 'default';
      default:
        return 'outline';
    }
  };

  const exportToCSV = () => {
    if (!filteredLogs.length) {
      toast.error('No logs to export');
      return;
    }

    const headers = ['ID', 'Timestamp', 'Event Type', 'Influencer', 'Message', 'Payload'];
    const rows = filteredLogs.map(log => [
      log.id,
      log.created_at,
      log.event_type,
      getInfluencerHandle(log.influencer_id),
      log.message || '',
      JSON.stringify(log.payload || {}),
    ]);

    const csvContent = [
      headers.join(','),
      ...rows.map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `activity_logs_${format(new Date(), 'yyyy-MM-dd_HH-mm')}.csv`;
    link.click();

    toast.success('Logs exported successfully');
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Activity Logs</CardTitle>
          <CardDescription>
            View and filter system activity logs
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-3">
            <div className="flex-1 min-w-[200px]">
              <div className="relative">
                <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search logs..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-8"
                />
              </div>
            </div>

            <Select value={influencerFilter} onValueChange={setInfluencerFilter}>
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="Influencer" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Influencers</SelectItem>
                {influencers?.map(inf => (
                  <SelectItem key={inf.id} value={inf.id}>{inf.handle}</SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={eventTypeFilter} onValueChange={setEventTypeFilter}>
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="Event Type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Events</SelectItem>
                {EVENT_TYPES.map(type => (
                  <SelectItem key={type} value={type}>{type}</SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Button variant="outline" size="icon" onClick={() => refetch()}>
              <RefreshCw className="h-4 w-4" />
            </Button>

            <Button variant="outline" onClick={exportToCSV}>
              <Download className="h-4 w-4 mr-2" />
              Export CSV
            </Button>
          </div>

          {isLoading ? (
            <div className="text-center py-8 text-muted-foreground">Loading logs...</div>
          ) : filteredLogs.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">No logs found</div>
          ) : (
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[180px]">Timestamp</TableHead>
                    <TableHead className="w-[140px]">Event Type</TableHead>
                    <TableHead className="w-[120px]">Influencer</TableHead>
                    <TableHead>Message</TableHead>
                    <TableHead className="w-[100px]">Payload</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredLogs.slice(0, 100).map((log) => (
                    <TableRow key={log.id}>
                      <TableCell className="text-xs font-mono">
                        {format(new Date(log.created_at), 'yyyy-MM-dd HH:mm:ss')}
                      </TableCell>
                      <TableCell>
                        <Badge variant={getEventTypeBadgeVariant(log.event_type)}>
                          {log.event_type}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-sm">
                        {getInfluencerHandle(log.influencer_id)}
                      </TableCell>
                      <TableCell className="text-sm max-w-[300px] truncate">
                        {log.message}
                      </TableCell>
                      <TableCell>
                        {log.payload && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              console.log('Log payload:', log.payload);
                              toast.info('Payload logged to console');
                            }}
                          >
                            View
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}

          <p className="text-xs text-muted-foreground">
            Showing {Math.min(filteredLogs.length, 100)} of {filteredLogs.length} logs
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
