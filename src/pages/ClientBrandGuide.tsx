import { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useBrandClientAuth } from "@/contexts/BrandClientAuthContext";
import { useClientFeatureFlags } from "@/hooks/useClientFeatureFlags";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ClientPortalHeader } from "@/components/client/ClientPortalHeader";
import {
  useBrandGuides,
  useCreateBrandGuide,
  useActivateBrandGuide,
  useArchiveBrandGuide,
} from "@/hooks/useBrandGuides";
import {
  ArrowLeft,
  BookOpen,
  Upload,
  Plus,
  Loader2,
  CheckCircle2,
  Archive,
  FileText,
  Eye,
  FileUp,
} from "lucide-react";

const statusConfig: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline"; icon: typeof CheckCircle2 }> = {
  draft: { label: "Rascunho", variant: "outline", icon: FileText },
  active: { label: "Ativo", variant: "default", icon: CheckCircle2 },
  archived: { label: "Arquivado", variant: "secondary", icon: Archive },
};

export default function ClientBrandGuide() {
  const navigate = useNavigate();
  const { brandClient, isLoading: authLoading } = useBrandClientAuth();

  // Redirect to Agency hub if agency module is enabled
  const { data: featureFlags, isLoading: flagsLoading } = useClientFeatureFlags(brandClient?.id);
  const agencyEnabled = true; // Agency module is always ON

  useEffect(() => {
    if (!flagsLoading && agencyEnabled) {
      navigate("/client/agency?open=brandguide", { replace: true });
    }
  }, [flagsLoading, agencyEnabled, navigate]);

  const { data: guides, isLoading: guidesLoading } = useBrandGuides(brandClient?.id);
  const createGuide = useCreateBrandGuide();
  const activateGuide = useActivateBrandGuide();
  const archiveGuide = useArchiveBrandGuide();

  const [showForm, setShowForm] = useState(false);
  const [rawText, setRawText] = useState("");
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [viewGuide, setViewGuide] = useState<typeof guides extends (infer T)[] ? T : never | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleCreate = async () => {
    if (!brandClient?.id || (!rawText.trim() && !pdfFile)) return;

    await createGuide.mutateAsync({
      brand_client_id: brandClient.id,
      source_type: pdfFile ? "pdf" : "text",
      raw_text: rawText,
      file: pdfFile || undefined,
    });

    setRawText("");
    setPdfFile(null);
    setShowForm(false);
  };

  const handleActivate = (id: string) => {
    if (!brandClient?.id) return;
    activateGuide.mutate({ id, brand_client_id: brandClient.id });
  };

  const handleArchive = (id: string) => {
    if (!brandClient?.id) return;
    archiveGuide.mutate({ id, brand_client_id: brandClient.id });
  };

  const isLoading = authLoading || guidesLoading || flagsLoading;
  const activeGuide = guides?.find((g) => g.status === "active");

  if (isLoading || agencyEnabled) {
    return (
      <div className="min-h-screen bg-background">
        <div className="container max-w-3xl mx-auto py-8 px-4">
          <Skeleton className="h-8 w-48 mb-6" />
          <Skeleton className="h-64 w-full" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <ClientPortalHeader />

      <main className="container max-w-3xl mx-auto py-8 px-4 space-y-6">
        {/* Active Guide Summary */}
        {activeGuide && (
          <Card className="border-primary/30 bg-primary/5">
            <CardContent className="flex items-center gap-3 py-4">
              <CheckCircle2 className="h-5 w-5 text-primary flex-shrink-0" />
              <div className="flex-1">
                <p className="font-medium text-primary">Brand Guide Ativo — v{activeGuide.version}</p>
                <p className="text-sm text-muted-foreground">
                  Atualizado em {new Date(activeGuide.updated_at).toLocaleDateString("pt-BR")}
                </p>
              </div>
              <Button variant="outline" size="sm" onClick={() => setViewGuide(activeGuide)}>
                <Eye className="h-4 w-4 mr-1" /> Ver
              </Button>
            </CardContent>
          </Card>
        )}

        {/* New Guide Form */}
        {showForm ? (
          <Card className="border-primary/30">
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Plus className="h-5 w-5" />
                Nova Versão do Brand Guide
              </CardTitle>
              <CardDescription>
                Envie um PDF ou cole o texto com diretrizes de marca, tom de voz, cores, etc.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* PDF Upload */}
              <div className="space-y-2">
                <Label>Arquivo PDF (opcional)</Label>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.doc,.docx"
                  className="hidden"
                  onChange={(e) => setPdfFile(e.target.files?.[0] || null)}
                />
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="border-2 border-dashed rounded-lg p-6 text-center cursor-pointer hover:border-primary/50 transition-colors"
                >
                  {pdfFile ? (
                    <div className="flex items-center justify-center gap-2">
                      <FileUp className="h-5 w-5 text-muted-foreground" />
                      <span className="text-sm">{pdfFile.name}</span>
                      <Button size="icon" variant="ghost" className="h-6 w-6" onClick={(e) => { e.stopPropagation(); setPdfFile(null); }}>
                        <span className="text-xs">✕</span>
                      </Button>
                    </div>
                  ) : (
                    <div>
                      <Upload className="h-6 w-6 mx-auto text-muted-foreground mb-1" />
                      <p className="text-sm text-muted-foreground">Clique para enviar PDF ou documento</p>
                    </div>
                  )}
                </div>
              </div>

              {/* Text content */}
              <div className="space-y-2">
                <Label>Texto do Brand Guide</Label>
                <Textarea
                  value={rawText}
                  onChange={(e) => setRawText(e.target.value)}
                  placeholder="Cole aqui as diretrizes de marca, tom de voz, palavras permitidas/proibidas, paleta de cores, estilo visual..."
                  rows={10}
                />
              </div>

              <div className="flex justify-end gap-3">
                <Button variant="outline" onClick={() => { setShowForm(false); setRawText(""); setPdfFile(null); }}>
                  Cancelar
                </Button>
                <Button
                  onClick={handleCreate}
                  disabled={createGuide.isPending || (!rawText.trim() && !pdfFile)}
                >
                  {createGuide.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <BookOpen className="h-4 w-4 mr-1" />}
                  Salvar como Rascunho
                </Button>
              </div>
            </CardContent>
          </Card>
        ) : (
          <Button onClick={() => setShowForm(true)}>
            <Plus className="h-4 w-4 mr-1" /> Nova Versão
          </Button>
        )}

        {/* Guides History */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <BookOpen className="h-5 w-5" />
              Histórico de Versões
            </CardTitle>
            <CardDescription>Todas as versões do Brand Guide</CardDescription>
          </CardHeader>
          <CardContent>
            {(!guides || guides.length === 0) ? (
              <p className="text-sm text-muted-foreground py-6 text-center">
                Nenhum Brand Guide cadastrado. Crie a primeira versão acima.
              </p>
            ) : (
              <div className="space-y-3">
                {guides.map((guide) => {
                  const st = statusConfig[guide.status] || statusConfig.draft;
                  const StatusIcon = st.icon;
                  return (
                    <div key={guide.id} className="flex items-center justify-between p-3 rounded-lg border">
                      <div className="flex items-center gap-3">
                        <StatusIcon className="h-4 w-4 text-muted-foreground" />
                        <div>
                          <p className="text-sm font-medium">
                            Versão {guide.version} — {guide.source_type.toUpperCase()}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {new Date(guide.created_at).toLocaleDateString("pt-BR")}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant={st.variant}>{st.label}</Badge>
                        <Button size="sm" variant="ghost" onClick={() => setViewGuide(guide)}>
                          <Eye className="h-4 w-4" />
                        </Button>
                        {guide.status === "draft" && (
                          <Button
                            size="sm"
                            onClick={() => handleActivate(guide.id)}
                            disabled={activateGuide.isPending}
                          >
                            {activateGuide.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4 mr-1" />}
                            Ativar
                          </Button>
                        )}
                        {guide.status === "active" && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleArchive(guide.id)}
                            disabled={archiveGuide.isPending}
                          >
                            <Archive className="h-4 w-4 mr-1" /> Arquivar
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </main>

      {/* View Guide Dialog */}
      <Dialog open={!!viewGuide} onOpenChange={() => setViewGuide(null)}>
        <DialogContent className="max-w-3xl max-h-[80vh]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <BookOpen className="h-5 w-5" />
              Brand Guide — Versão {viewGuide?.version}
            </DialogTitle>
          </DialogHeader>
          <ScrollArea className="h-[60vh]">
            {viewGuide && (
              <div className="space-y-4 pr-4">
                <div className="flex gap-2">
                  <Badge variant={statusConfig[viewGuide.status]?.variant || "outline"}>
                    {statusConfig[viewGuide.status]?.label || viewGuide.status}
                  </Badge>
                  <Badge variant="outline">{viewGuide.source_type.toUpperCase()}</Badge>
                </div>

                {/* Check for PDF link */}
                {viewGuide.raw_text?.startsWith("[PDF:") && (
                  <div className="flex items-center gap-2 p-3 rounded-lg border bg-muted/50">
                    <FileUp className="h-4 w-4 text-muted-foreground" />
                    <a
                      href={viewGuide.raw_text.match(/\[PDF: (.*?)\]/)?.[1] || "#"}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm text-primary underline"
                    >
                      Baixar PDF original
                    </a>
                  </div>
                )}

                <Separator />

                <div className="whitespace-pre-wrap text-sm leading-relaxed">
                  {viewGuide.raw_text?.replace(/^\[PDF:.*?\]\n\n/, "") || "Sem conteúdo de texto."}
                </div>
              </div>
            )}
          </ScrollArea>
        </DialogContent>
      </Dialog>
    </div>
  );
}
