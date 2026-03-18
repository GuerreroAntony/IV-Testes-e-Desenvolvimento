import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { 
  CheckCircle, XCircle, Edit3, AlertTriangle, 
  Loader2, Eye, ImageIcon, RefreshCw 
} from "lucide-react";
import { WatermarkOverlay } from "@/components/preview/WatermarkOverlay";
import { 
  ContentApproval,
  useApproveContent, 
  useRequestTextRevision, 
  useDiscardContent 
} from "@/hooks/useCampaignApproval";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";

interface CampaignContentReviewProps {
  content: ContentApproval[];
  isLoading: boolean;
  onAllApproved: () => void;
}

export function CampaignContentReview({ 
  content, 
  isLoading,
  onAllApproved 
}: CampaignContentReviewProps) {
  const [revisionDialogOpen, setRevisionDialogOpen] = useState(false);
  const [selectedContentId, setSelectedContentId] = useState<string | null>(null);
  const [revisionNotes, setRevisionNotes] = useState("");

  const approveContent = useApproveContent();
  const requestRevision = useRequestTextRevision();
  const discardContent = useDiscardContent();

  const pendingContent = content.filter(c => 
    c.advertiser_approval_status !== "approved" && 
    c.advertiser_approval_status !== "discarded"
  );
  const approvedContent = content.filter(c => c.advertiser_approval_status === "approved");

  const handleApprove = async (contentId: string) => {
    await approveContent.mutateAsync({ contentId });
    
    // Check if all content is now approved/discarded
    const remaining = pendingContent.filter(c => c.id !== contentId);
    if (remaining.length === 0) {
      onAllApproved();
    }
  };

  const handleRequestRevision = async () => {
    if (!selectedContentId || !revisionNotes.trim()) return;
    
    await requestRevision.mutateAsync({ 
      contentId: selectedContentId, 
      revisionNotes 
    });
    
    setRevisionDialogOpen(false);
    setSelectedContentId(null);
    setRevisionNotes("");
  };

  const handleDiscard = async (contentId: string) => {
    await discardContent.mutateAsync({ contentId });
    
    // Check if all remaining content is approved
    const remaining = pendingContent.filter(c => c.id !== contentId);
    if (remaining.length === 0 && approvedContent.length > 0) {
      onAllApproved();
    }
  };

  const openRevisionDialog = (contentId: string) => {
    setSelectedContentId(contentId);
    setRevisionDialogOpen(true);
  };

  const getStatusBadge = (item: ContentApproval) => {
    switch (item.advertiser_approval_status) {
      case "approved":
        return <Badge className="bg-green-500">Aprovado</Badge>;
      case "revision_requested":
        return <Badge className="bg-yellow-500">Revisão Solicitada ({item.text_revision_count}/2)</Badge>;
      case "discarded":
        return <Badge variant="destructive">Descartado</Badge>;
      default:
        return <Badge variant="outline">Pendente</Badge>;
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Eye className="h-5 w-5 text-primary" />
            Revisar Conteúdo Gerado
          </CardTitle>
          <CardDescription>
            Aprove ou solicite ajustes no texto de cada conteúdo. Máximo de 2 revisões por item.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Progress Summary */}
          <div className="flex items-center gap-4 p-4 rounded-lg bg-muted/50">
            <div className="flex-1">
              <p className="text-sm text-muted-foreground">Progresso</p>
              <p className="text-lg font-semibold">
                {approvedContent.length} de {content.length} aprovados
              </p>
            </div>
            {pendingContent.length === 0 && approvedContent.length > 0 && (
              <Badge className="bg-green-500">
                <CheckCircle className="h-3 w-3 mr-1" />
                Todos Revisados
              </Badge>
            )}
          </div>

          {/* Content Items */}
          <div className="space-y-4">
            <AnimatePresence mode="popLayout">
              {content.map((item, index) => (
                <motion.div
                  key={item.id}
                  layout
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  transition={{ delay: index * 0.1 }}
                >
                  <Card className={`border ${
                    item.advertiser_approval_status === "approved" 
                      ? "border-green-500/50 bg-green-50/30 dark:bg-green-950/10" 
                      : item.advertiser_approval_status === "discarded"
                      ? "border-red-500/50 bg-red-50/30 dark:bg-red-950/10 opacity-60"
                      : ""
                  }`}>
                    <CardContent className="p-4">
                      <div className="flex flex-col lg:flex-row gap-4">
                        {/* Image Preview */}
                        <div className="relative w-full lg:w-48 aspect-square rounded-lg overflow-hidden bg-muted shrink-0">
                          {item.visual_asset_url ? (
                            <>
                              <img
                                src={item.visual_asset_url}
                                alt={item.topic || "Preview"}
                                className="w-full h-full object-cover"
                              />
                              {item.is_watermarked && (
                                <WatermarkOverlay text="PREVIEW" />
                              )}
                            </>
                          ) : item.visual_status === "VisualQueued" || item.visual_status === "VisualGenerating" ? (
                            <div className="w-full h-full flex flex-col items-center justify-center gap-2">
                              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                              <span className="text-xs text-muted-foreground">Gerando imagem...</span>
                            </div>
                          ) : (
                            <div className="w-full h-full flex items-center justify-center">
                              <ImageIcon className="h-12 w-12 text-muted-foreground/40" />
                            </div>
                          )}
                        </div>

                        {/* Content Details */}
                        <div className="flex-1 min-w-0 space-y-3">
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <div className="flex items-center gap-2">
                              <span className="font-medium">{item.influencer_name}</span>
                              <Badge variant="outline" className="text-xs">
                                {item.type === "FeedPost" ? "Post" : item.type === "Story" ? "Story" : "Reel"}
                              </Badge>
                            </div>
                            {getStatusBadge(item)}
                          </div>

                          {item.topic && (
                            <p className="text-sm font-medium text-primary">{item.topic}</p>
                          )}

                          <p className="text-sm text-muted-foreground line-clamp-4">
                            {item.caption_v1 || "Legenda não disponível"}
                          </p>

                          {/* Actions */}
                          {item.advertiser_approval_status !== "approved" && 
                           item.advertiser_approval_status !== "discarded" && (
                            <div className="flex flex-wrap gap-2 pt-2">
                              <Button
                                size="sm"
                                onClick={() => handleApprove(item.id)}
                                disabled={approveContent.isPending}
                              >
                                {approveContent.isPending ? (
                                  <Loader2 className="h-4 w-4 animate-spin mr-1" />
                                ) : (
                                  <CheckCircle className="h-4 w-4 mr-1" />
                                )}
                                Aprovar
                              </Button>

                              {item.text_revision_count < 2 && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => openRevisionDialog(item.id)}
                                  disabled={requestRevision.isPending}
                                >
                                  <Edit3 className="h-4 w-4 mr-1" />
                                  Pedir Ajuste ({item.text_revision_count}/2)
                                </Button>
                              )}

                              <Button
                                size="sm"
                                variant="ghost"
                                className="text-destructive hover:text-destructive"
                                onClick={() => handleDiscard(item.id)}
                                disabled={discardContent.isPending}
                              >
                                <XCircle className="h-4 w-4 mr-1" />
                                Descartar
                              </Button>
                            </div>
                          )}

                          {item.text_revision_count >= 2 && 
                           item.advertiser_approval_status !== "approved" &&
                           item.advertiser_approval_status !== "discarded" && (
                            <Alert variant="destructive" className="mt-2">
                              <AlertTriangle className="h-4 w-4" />
                              <AlertDescription>
                                Limite de revisões atingido. Aprove ou descarte este conteúdo.
                              </AlertDescription>
                            </Alert>
                          )}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        </CardContent>
      </Card>

      {/* Revision Dialog */}
      <Dialog open={revisionDialogOpen} onOpenChange={setRevisionDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Solicitar Ajuste no Texto</DialogTitle>
            <DialogDescription>
              Descreva o que você gostaria de mudar na legenda. A imagem será mantida.
            </DialogDescription>
          </DialogHeader>
          <Textarea
            value={revisionNotes}
            onChange={(e) => setRevisionNotes(e.target.value)}
            placeholder="Ex: Tornar mais informal, adicionar emoji, mencionar promoção..."
            rows={4}
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setRevisionDialogOpen(false)}>
              Cancelar
            </Button>
            <Button 
              onClick={handleRequestRevision}
              disabled={!revisionNotes.trim() || requestRevision.isPending}
            >
              {requestRevision.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
              ) : (
                <RefreshCw className="h-4 w-4 mr-2" />
              )}
              Solicitar Revisão
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
