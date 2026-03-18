import { useState } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { RefreshCw, AlertTriangle, CheckCircle, Eye, Trash2 } from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";
import {
  useContentAudits,
  useAuditInfluencers,
  useAuditStats,
  useClearAuditEntries,
  type ContentAuditEntry,
} from "@/hooks/useContentAudit";
import { useSettings, useUpdateSettings } from "@/hooks/useSettings";

const STEP_LABELS: Record<string, string> = {
  text_prompt: "Text Prompt",
  image_prompt: "Image Prompt",
  image_request: "Image Request",
  image_response: "Image Response",
  identity_selection: "Identity Selection",
  variation_calculation: "Variation Calc",
};

const STEP_COLORS: Record<string, string> = {
  text_prompt: "bg-blue-100 text-blue-800",
  image_prompt: "bg-purple-100 text-purple-800",
  image_request: "bg-yellow-100 text-yellow-800",
  image_response: "bg-green-100 text-green-800",
  identity_selection: "bg-pink-100 text-pink-800",
  variation_calculation: "bg-orange-100 text-orange-800",
};

function AuditDetailDialog({ entry }: { entry: ContentAuditEntry }) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm">
          <Eye className="h-4 w-4" />
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-4xl max-h-[90vh]">
        <DialogHeader>
          <DialogTitle>
            Audit Detail: {entry.influencer_name || entry.influencer_handle}
          </DialogTitle>
        </DialogHeader>
        <ScrollArea className="h-[70vh]">
          <div className="space-y-4 pr-4">
            {/* Header Info */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label className="text-muted-foreground">Step</Label>
                <p className="font-medium">{STEP_LABELS[entry.step] || entry.step}</p>
              </div>
              <div>
                <Label className="text-muted-foreground">Generation Type</Label>
                <p className="font-medium">{entry.generation_type}</p>
              </div>
              <div>
                <Label className="text-muted-foreground">Provider</Label>
                <p className="font-medium">{entry.provider || "N/A"}</p>
              </div>
              <div>
                <Label className="text-muted-foreground">Model</Label>
                <p className="font-medium">{entry.model || "N/A"}</p>
              </div>
            </div>

            {/* Source Images */}
            {entry.source_images && Object.keys(entry.source_images).length > 0 && (
              <div>
                <Label className="text-muted-foreground">Source Images</Label>
                <pre className="mt-1 p-3 bg-muted rounded-md text-xs overflow-auto">
                  {JSON.stringify(entry.source_images, null, 2)}
                </pre>
              </div>
            )}

            {/* Selected Base Image */}
            {entry.selected_base_image && (
              <div>
                <Label className="text-muted-foreground">Selected Base Image</Label>
                <div className="mt-1 flex items-center gap-2">
                  <img
                    src={entry.selected_base_image}
                    alt="Base"
                    className="w-16 h-16 object-cover rounded"
                  />
                  <span className="text-xs text-muted-foreground break-all">
                    {entry.selected_base_image}
                  </span>
                </div>
              </div>
            )}

            {/* Prompt Parts */}
            {entry.prompt_parts && Object.keys(entry.prompt_parts).length > 0 && (
              <div>
                <Label className="text-muted-foreground">Prompt Parts</Label>
                <pre className="mt-1 p-3 bg-muted rounded-md text-xs overflow-auto max-h-48">
                  {JSON.stringify(entry.prompt_parts, null, 2)}
                </pre>
              </div>
            )}

            {/* Final Prompt */}
            {entry.final_prompt && (
              <div>
                <Label className="text-muted-foreground">Final Prompt</Label>
                <pre className="mt-1 p-3 bg-muted rounded-md text-xs whitespace-pre-wrap max-h-64 overflow-auto">
                  {entry.final_prompt}
                </pre>
              </div>
            )}

            {/* Params */}
            {entry.params && Object.keys(entry.params).length > 0 && (
              <div>
                <Label className="text-muted-foreground">Generation Params</Label>
                <pre className="mt-1 p-3 bg-muted rounded-md text-xs">
                  {JSON.stringify(entry.params, null, 2)}
                </pre>
              </div>
            )}

            {/* Output Image */}
            {entry.output_image_url && (
              <div>
                <Label className="text-muted-foreground">Output Image</Label>
                <div className="mt-1">
                  <img
                    src={entry.output_image_url}
                    alt="Output"
                    className="max-w-full max-h-64 object-contain rounded border"
                  />
                </div>
              </div>
            )}

            {/* Output Text */}
            {entry.output_text && (
              <div>
                <Label className="text-muted-foreground">Output Text</Label>
                <pre className="mt-1 p-3 bg-muted rounded-md text-xs whitespace-pre-wrap max-h-48 overflow-auto">
                  {entry.output_text}
                </pre>
              </div>
            )}

            {/* Meta */}
            {entry.meta && Object.keys(entry.meta).length > 0 && (
              <div>
                <Label className="text-muted-foreground">Meta (Similarity Scores, Alerts)</Label>
                <pre className="mt-1 p-3 bg-muted rounded-md text-xs overflow-auto">
                  {JSON.stringify(entry.meta, null, 2)}
                </pre>
              </div>
            )}

            {/* Error */}
            {entry.error && (
              <div>
                <Label className="text-destructive">Error</Label>
                <pre className="mt-1 p-3 bg-destructive/10 text-destructive rounded-md text-xs">
                  {entry.error}
                </pre>
              </div>
            )}
          </div>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
}

export function ContentAuditTab() {
  const [selectedInfluencer, setSelectedInfluencer] = useState<string>("all");
  const [selectedStep, setSelectedStep] = useState<string>("all");

  const { data: settings, isLoading: settingsLoading } = useSettings();
  const updateSettings = useUpdateSettings();

  const { data: audits, isLoading, refetch } = useContentAudits({
    influencerId: selectedInfluencer !== "all" ? selectedInfluencer : undefined,
    step: selectedStep !== "all" ? selectedStep : undefined,
    limit: 100,
  });

  const { data: influencers } = useAuditInfluencers();
  const { data: stats } = useAuditStats();
  const clearAudits = useClearAuditEntries();

  const auditModeEnabled = settings?.content_audit_mode === true;

  const handleToggleAuditMode = async (enabled: boolean) => {
    try {
      await updateSettings.mutateAsync({ content_audit_mode: enabled });
      toast.success(enabled ? "Audit mode enabled" : "Audit mode disabled");
    } catch (error) {
      toast.error("Failed to toggle audit mode");
    }
  };

  return (
    <div className="space-y-4">
      {/* Audit Mode Toggle */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-lg">Content Audit Mode</CardTitle>
              <CardDescription>
                When enabled, all content generation steps are logged for diagnosis
              </CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <Label htmlFor="audit-mode">
                {auditModeEnabled ? "Enabled" : "Disabled"}
              </Label>
              <Switch
                id="audit-mode"
                checked={auditModeEnabled}
                onCheckedChange={handleToggleAuditMode}
                disabled={settingsLoading || updateSettings.isPending}
              />
            </div>
          </div>
        </CardHeader>
      </Card>

      {/* Stats Summary */}
      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card>
            <CardContent className="pt-4">
              <div className="text-2xl font-bold">{stats.total}</div>
              <div className="text-xs text-muted-foreground">Total Entries</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-4">
              <div className="text-2xl font-bold text-destructive">
                {stats.withErrors}
              </div>
              <div className="text-xs text-muted-foreground">With Errors</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-4">
              <div className="text-2xl font-bold text-yellow-600">
                {stats.withSimilarityAlerts}
              </div>
              <div className="text-xs text-muted-foreground">Similarity Alerts</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-4">
              <div className="text-2xl font-bold">
                {(stats.avgTextSimilarity * 100).toFixed(1)}%
              </div>
              <div className="text-xs text-muted-foreground">Avg Text Similarity</div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Filters and Actions */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center gap-3">
            <Select value={selectedInfluencer} onValueChange={setSelectedInfluencer}>
              <SelectTrigger className="w-[200px]">
                <SelectValue placeholder="All Influencers" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Influencers</SelectItem>
                {influencers?.map((inf) => (
                  <SelectItem key={inf.influencer_id} value={inf.influencer_id}>
                    {inf.influencer_name || inf.influencer_handle || inf.influencer_id.slice(0, 8)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={selectedStep} onValueChange={setSelectedStep}>
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="All Steps" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Steps</SelectItem>
                {Object.entries(STEP_LABELS).map(([key, label]) => (
                  <SelectItem key={key} value={key}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Button variant="outline" size="sm" onClick={() => refetch()}>
              <RefreshCw className="h-4 w-4 mr-1" />
              Refresh
            </Button>

            <Button
              variant="outline"
              size="sm"
              onClick={() => clearAudits.mutate(24)}
              disabled={clearAudits.isPending}
            >
              <Trash2 className="h-4 w-4 mr-1" />
              Clear (24h+)
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="text-center py-8 text-muted-foreground">
              Loading audit entries...
            </div>
          ) : !audits || audits.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              {auditModeEnabled
                ? "No audit entries yet. Generate some content to see logs."
                : "Audit mode is disabled. Enable it to start logging."}
            </div>
          ) : (
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[140px]">Time</TableHead>
                    <TableHead className="w-[120px]">Influencer</TableHead>
                    <TableHead className="w-[120px]">Step</TableHead>
                    <TableHead className="w-[80px]">Type</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="w-[60px]">View</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {audits.map((entry) => {
                    const meta = entry.meta as Record<string, any> | null;
                    const hasSimilarityAlert = meta?.similarity_alert === true;
                    const textSim = meta?.text_similarity_score;
                    const imgSim = meta?.image_similarity_score;

                    return (
                      <TableRow key={entry.id}>
                        <TableCell className="text-xs font-mono">
                          {format(new Date(entry.created_at), "MM-dd HH:mm:ss")}
                        </TableCell>
                        <TableCell className="text-sm">
                          {entry.influencer_name || entry.influencer_handle || "—"}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant="secondary"
                            className={STEP_COLORS[entry.step] || ""}
                          >
                            {STEP_LABELS[entry.step] || entry.step}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-xs">
                          {entry.generation_type}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            {entry.error ? (
                              <Badge variant="destructive">Error</Badge>
                            ) : hasSimilarityAlert ? (
                              <Badge variant="outline" className="border-yellow-500 text-yellow-600">
                                <AlertTriangle className="h-3 w-3 mr-1" />
                                Similar
                              </Badge>
                            ) : (
                              <Badge variant="outline" className="border-green-500 text-green-600">
                                <CheckCircle className="h-3 w-3 mr-1" />
                                OK
                              </Badge>
                            )}
                            {typeof textSim === "number" && (
                              <span className="text-xs text-muted-foreground">
                                T:{(textSim * 100).toFixed(0)}%
                              </span>
                            )}
                            {typeof imgSim === "number" && (
                              <span className="text-xs text-muted-foreground">
                                I:{(imgSim * 100).toFixed(0)}%
                              </span>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <AuditDetailDialog entry={entry} />
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}

          {audits && audits.length > 0 && (
            <p className="text-xs text-muted-foreground mt-2">
              Showing {audits.length} entries
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
