import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { RefreshCw, Trash2, Eye, CheckCircle, XCircle, AlertTriangle } from "lucide-react";
import { useIdentityAudits, useIdentityAuditStats, useClearIdentityAudits, IdentityAuditEntry } from "@/hooks/useIdentityAudit";
import { useInfluencers } from "@/hooks/useInfluencers";
import { useSettings, useUpdateSettings } from "@/hooks/useSettings";
import { format } from "date-fns";

export function IdentityAuditTab() {
  const [selectedInfluencer, setSelectedInfluencer] = useState<string>("all");
  const [selectedDecision, setSelectedDecision] = useState<string>("all");
  const [selectedEntry, setSelectedEntry] = useState<IdentityAuditEntry | null>(null);

  const { data: settings } = useSettings();
  const updateSettings = useUpdateSettings();
  const { data: influencers } = useInfluencers();
  const { data: stats, refetch: refetchStats } = useIdentityAuditStats();
  const { data: audits, isLoading, refetch } = useIdentityAudits({
    influencerId: selectedInfluencer !== "all" ? selectedInfluencer : undefined,
    decision: selectedDecision !== "all" ? selectedDecision as 'accepted' | 'rejected' : undefined,
    limit: 100
  });
  const clearAudits = useClearIdentityAudits();

  const handleToggleAudit = (enabled: boolean) => {
    updateSettings.mutate({ identity_audit_enabled: enabled });
  };

  const handleToggleGuardrails = (enabled: boolean) => {
    updateSettings.mutate({ identity_guardrails_enabled: enabled });
  };

  const getInfluencerName = (id: string) => {
    const inf = influencers?.find(i => i.id === id);
    return inf?.name || inf?.handle || id.slice(0, 8);
  };

  const getRejectionBadge = (reason: string | null) => {
    switch (reason) {
      case 'no_face':
        return <Badge variant="destructive">No Face</Badge>;
      case 'multi_face':
        return <Badge variant="destructive">Multi Face</Badge>;
      case 'low_similarity':
        return <Badge variant="secondary">Low Similarity</Badge>;
      case 'wrong_identity':
        return <Badge variant="destructive">Wrong Identity</Badge>;
      default:
        return null;
    }
  };

  return (
    <div className="space-y-4">
      {/* Controls Card */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Eye className="h-5 w-5" />
            Identity Similarity Audit
          </CardTitle>
          <CardDescription>
            Auditoria detalhada de todas as verificações de similaridade facial
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Flags */}
          <div className="flex flex-wrap gap-6">
            <div className="flex items-center gap-2">
              <Switch
                id="audit-enabled"
                checked={settings?.identity_audit_enabled ?? false}
                onCheckedChange={handleToggleAudit}
              />
              <Label htmlFor="audit-enabled" className="font-medium">
                IDENTITY_AUDIT_ENABLED
              </Label>
            </div>
            <div className="flex items-center gap-2">
              <Switch
                id="guardrails-enabled"
                checked={settings?.identity_guardrails_enabled ?? true}
                onCheckedChange={handleToggleGuardrails}
              />
              <Label htmlFor="guardrails-enabled" className="font-medium">
                IDENTITY_GUARDRAILS_ENABLED
              </Label>
            </div>
          </div>

          {/* Stats Summary */}
          {stats && (
            <div className="grid grid-cols-2 md:grid-cols-5 gap-4 p-4 bg-muted/50 rounded-lg">
              <div className="text-center">
                <div className="text-2xl font-bold">{stats.total}</div>
                <div className="text-xs text-muted-foreground">Total Checks</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-green-600">{stats.accepted}</div>
                <div className="text-xs text-muted-foreground">Accepted</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-red-600">{stats.rejected}</div>
                <div className="text-xs text-muted-foreground">Rejected</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-green-600">
                  {(stats.avgSimilarityAccepted * 100).toFixed(0)}%
                </div>
                <div className="text-xs text-muted-foreground">Avg Accepted</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-red-600">
                  {(stats.avgSimilarityRejected * 100).toFixed(0)}%
                </div>
                <div className="text-xs text-muted-foreground">Avg Rejected</div>
              </div>
            </div>
          )}

          {/* Rejection Reasons */}
          {stats && Object.keys(stats.byRejectionReason).length > 0 && (
            <div className="flex flex-wrap gap-2">
              <span className="text-sm text-muted-foreground">Rejection reasons:</span>
              {Object.entries(stats.byRejectionReason).map(([reason, count]) => (
                <Badge key={reason} variant="outline">
                  {reason}: {count}
                </Badge>
              ))}
            </div>
          )}

          {/* Filters */}
          <div className="flex flex-wrap gap-3">
            <Select value={selectedInfluencer} onValueChange={setSelectedInfluencer}>
              <SelectTrigger className="w-[200px]">
                <SelectValue placeholder="Influencer" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Influencers</SelectItem>
                {influencers?.map(inf => (
                  <SelectItem key={inf.id} value={inf.id}>{inf.name || inf.handle}</SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={selectedDecision} onValueChange={setSelectedDecision}>
              <SelectTrigger className="w-[150px]">
                <SelectValue placeholder="Decision" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Decisions</SelectItem>
                <SelectItem value="accepted">Accepted</SelectItem>
                <SelectItem value="rejected">Rejected</SelectItem>
              </SelectContent>
            </Select>

            <Button variant="outline" size="icon" onClick={() => { refetch(); refetchStats(); }}>
              <RefreshCw className="h-4 w-4" />
            </Button>

            <Button 
              variant="outline" 
              onClick={() => clearAudits.mutate(24)}
              disabled={clearAudits.isPending}
            >
              <Trash2 className="h-4 w-4 mr-2" />
              Clear 24h+
            </Button>
          </div>

          {/* Table */}
          {isLoading ? (
            <div className="text-center py-8 text-muted-foreground">Loading audits...</div>
          ) : !audits?.length ? (
            <div className="text-center py-8 text-muted-foreground">
              {settings?.identity_audit_enabled 
                ? "No audit entries yet. Run identity pack generation to see data." 
                : "Enable IDENTITY_AUDIT_ENABLED to start logging."}
            </div>
          ) : (
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[140px]">Timestamp</TableHead>
                    <TableHead className="w-[120px]">Influencer</TableHead>
                    <TableHead className="w-[100px]">Score</TableHead>
                    <TableHead className="w-[100px]">Decision</TableHead>
                    <TableHead className="w-[120px]">Reason</TableHead>
                    <TableHead className="w-[100px]">Source</TableHead>
                    <TableHead className="w-[60px]">Details</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {audits.map((entry) => (
                    <TableRow key={entry.id}>
                      <TableCell className="text-xs font-mono">
                        {format(new Date(entry.created_at), 'MM/dd HH:mm:ss')}
                      </TableCell>
                      <TableCell className="text-sm">
                        {getInfluencerName(entry.influencer_id)}
                      </TableCell>
                      <TableCell>
                        <Badge 
                          variant={entry.similarity_final >= 0.92 ? "default" : "secondary"}
                          className={entry.similarity_final >= 0.92 ? "bg-green-600" : ""}
                        >
                          {(entry.similarity_final * 100).toFixed(0)}%
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {entry.decision === 'accepted' ? (
                          <CheckCircle className="h-5 w-5 text-green-600" />
                        ) : (
                          <XCircle className="h-5 w-5 text-red-600" />
                        )}
                      </TableCell>
                      <TableCell>
                        {getRejectionBadge(entry.rejection_reason)}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {entry.source_function?.replace('build-identity-pack', 'identity')
                          .replace('visual-queue-worker', 'visual')
                          .replace('process-visual-queue', 'queue') || '-'}
                      </TableCell>
                      <TableCell>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setSelectedEntry(entry)}
                        >
                          <Eye className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}

          <p className="text-xs text-muted-foreground">
            Showing {audits?.length || 0} entries
          </p>
        </CardContent>
      </Card>

      {/* Detail Dialog */}
      <Dialog open={!!selectedEntry} onOpenChange={() => setSelectedEntry(null)}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Similarity Check Details</DialogTitle>
          </DialogHeader>
          {selectedEntry && (
            <div className="space-y-4">
              {/* Images Comparison */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-xs text-muted-foreground">Anchor (Reference)</Label>
                  <img 
                    src={selectedEntry.anchor_face_url} 
                    alt="Anchor" 
                    className="w-full aspect-square object-cover rounded-lg border"
                  />
                  <Badge variant="outline" className="mt-1">
                    Face: {selectedEntry.face_detected_anchor ? '✓' : '✗'}
                  </Badge>
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground">Candidate (Generated)</Label>
                  <img 
                    src={selectedEntry.candidate_image_url} 
                    alt="Candidate" 
                    className="w-full aspect-square object-cover rounded-lg border"
                  />
                  <Badge variant="outline" className="mt-1">
                    Faces: {selectedEntry.number_of_faces_detected_candidate}
                  </Badge>
                </div>
              </div>

              {/* Scores */}
              <div className="grid grid-cols-3 gap-4 p-4 bg-muted/50 rounded-lg">
                <div className="text-center">
                  <div className={`text-3xl font-bold ${
                    selectedEntry.similarity_final >= 0.92 ? 'text-green-600' : 'text-red-600'
                  }`}>
                    {(selectedEntry.similarity_final * 100).toFixed(1)}%
                  </div>
                  <div className="text-xs text-muted-foreground">Final Score</div>
                </div>
                <div className="text-center">
                  <div className="text-3xl font-bold">{(selectedEntry.threshold_used * 100).toFixed(0)}%</div>
                  <div className="text-xs text-muted-foreground">Threshold</div>
                </div>
                <div className="text-center">
                  <Badge 
                    variant={selectedEntry.decision === 'accepted' ? 'default' : 'destructive'}
                    className="text-lg px-4 py-1"
                  >
                    {selectedEntry.decision.toUpperCase()}
                  </Badge>
                </div>
              </div>

              {/* Feature Scores */}
              {selectedEntry.feature_scores && Object.keys(selectedEntry.feature_scores).length > 0 && (
                <div>
                  <Label className="text-sm font-medium">Feature Scores</Label>
                  <div className="grid grid-cols-4 gap-2 mt-2">
                    {Object.entries(selectedEntry.feature_scores).map(([feature, score]) => (
                      <div key={feature} className="flex justify-between p-2 bg-muted/30 rounded text-sm">
                        <span className="capitalize">{feature.replace('_', ' ')}</span>
                        <Badge variant={score >= 0.9 ? 'default' : 'secondary'}>
                          {(score * 100).toFixed(0)}%
                        </Badge>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Analysis */}
              {selectedEntry.analysis_text && (
                <div>
                  <Label className="text-sm font-medium">AI Analysis</Label>
                  <p className="text-sm text-muted-foreground mt-1 p-3 bg-muted/30 rounded">
                    {selectedEntry.analysis_text}
                  </p>
                </div>
              )}

              {/* Metadata */}
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <Label className="text-xs text-muted-foreground">Model</Label>
                  <p>{selectedEntry.embedding_model_name || 'gemini-2.5-pro'}</p>
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground">Source Function</Label>
                  <p>{selectedEntry.source_function || '-'}</p>
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground">Timestamp</Label>
                  <p>{format(new Date(selectedEntry.created_at), 'yyyy-MM-dd HH:mm:ss')}</p>
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground">Rejection Reason</Label>
                  <p>{selectedEntry.rejection_reason || 'N/A'}</p>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
