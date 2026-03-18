import { useState, useRef } from "react";
import { useBrandClientAuth } from "@/contexts/BrandClientAuthContext";
import {
  useBrandGuides,
  useCreateBrandGuide,
  useActivateBrandGuide,
  useArchiveBrandGuide,
} from "@/hooks/useBrandGuides";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import {
  BookOpen,
  Plus,
  Loader2,
  CheckCircle2,
  Archive,
  FileText,
  Eye,
  FileUp,
  ChevronDown,
  Upload,
} from "lucide-react";

const statusConfig: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline"; icon: typeof CheckCircle2 }> = {
  draft: { label: "Rascunho", variant: "outline", icon: FileText },
  active: { label: "Ativo", variant: "default", icon: CheckCircle2 },
  archived: { label: "Arquivado", variant: "secondary", icon: Archive },
};

interface BrandGuideSectionProps {
  defaultOpen?: boolean;
}

export function BrandGuideSection({ defaultOpen = false }: BrandGuideSectionProps) {
  const { brandClient } = useBrandClientAuth();
  const { data: guides, isLoading } = useBrandGuides(brandClient?.id);
  const createGuide = useCreateBrandGuide();
  const activateGuide = useActivateBrandGuide();
  const archiveGuide = useArchiveBrandGuide();

  const [isOpen, setIsOpen] = useState(defaultOpen);
  const [showForm, setShowForm] = useState(false);
  const [rawText, setRawText] = useState("");
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [viewGuide, setViewGuide] = useState<any>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const activeGuide = guides?.find((g) => g.status === "active");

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

  return (
    <>
      <Collapsible open={isOpen} onOpenChange={setIsOpen}>
        <Card>
          <CollapsibleTrigger asChild>
            <CardHeader className="cursor-pointer hover:bg-muted/50 transition-colors">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <BookOpen className="h-5 w-5 text-primary" />
                  <div>
                    <CardTitle className="text-lg">Brand Guide</CardTitle>
                    <CardDescription>Diretrizes de marca aplicadas automaticamente</CardDescription>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {activeGuide ? (
                    <Badge variant="default" className="gap-1">
                      <CheckCircle2 className="h-3 w-3" />
                      Ativo (v{activeGuide.version})
                    </Badge>
                  ) : (
                    <Badge variant="outline" className="text-muted-foreground">
                      Não configurado
                    </Badge>
                  )}
                  <ChevronDown className={`h-4 w-4 transition-transform ${isOpen ? "rotate-180" : ""}`} />
                </div>
              </div>
            </CardHeader>
          </CollapsibleTrigger>

          <CollapsibleContent>
            <CardContent className="space-y-4 pt-0">
              {/* Active Guide Summary */}
              {activeGuide && (
                <div className="flex items-center gap-3 p-3 rounded-lg border border-primary/20 bg-primary/5">
                  <CheckCircle2 className="h-4 w-4 text-primary flex-shrink-0" />
                  <div className="flex-1">
                    <p className="text-sm font-medium text-primary">
                      Versão {activeGuide.version} — {activeGuide.source_type.toUpperCase()}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Atualizado em {new Date(activeGuide.updated_at).toLocaleDateString("pt-BR")}
                    </p>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => setViewGuide(activeGuide)}>
                    <Eye className="h-4 w-4 mr-1" /> Ver
                  </Button>
                </div>
              )}

              {/* Create Form */}
              {showForm ? (
                <div className="space-y-4 p-4 border rounded-lg">
                  <div className="flex items-center gap-2">
                    <Plus className="h-4 w-4" />
                    <Label className="font-semibold">Nova Versão</Label>
                  </div>

                  <div className="space-y-2">
                    <Label className="text-sm">Arquivo PDF (opcional)</Label>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".pdf,.doc,.docx"
                      className="hidden"
                      onChange={(e) => setPdfFile(e.target.files?.[0] || null)}
                    />
                    <div
                      onClick={() => fileInputRef.current?.click()}
                      className="border-2 border-dashed rounded-lg p-4 text-center cursor-pointer hover:border-primary/50 transition-colors"
                    >
                      {pdfFile ? (
                        <div className="flex items-center justify-center gap-2">
                          <FileUp className="h-4 w-4 text-muted-foreground" />
                          <span className="text-sm">{pdfFile.name}</span>
                          <Button size="icon" variant="ghost" className="h-6 w-6" onClick={(e) => { e.stopPropagation(); setPdfFile(null); }}>
                            <span className="text-xs">✕</span>
                          </Button>
                        </div>
                      ) : (
                        <div>
                          <Upload className="h-5 w-5 mx-auto text-muted-foreground mb-1" />
                          <p className="text-xs text-muted-foreground">Clique para enviar PDF</p>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label className="text-sm">Texto do Brand Guide</Label>
                    <Textarea
                      value={rawText}
                      onChange={(e) => setRawText(e.target.value)}
                      placeholder="Cole as diretrizes de marca, tom de voz, palavras permitidas/proibidas..."
                      rows={6}
                    />
                  </div>

                  <div className="flex justify-end gap-2">
                    <Button variant="outline" size="sm" onClick={() => { setShowForm(false); setRawText(""); setPdfFile(null); }}>
                      Cancelar
                    </Button>
                    <Button size="sm" onClick={handleCreate} disabled={createGuide.isPending || (!rawText.trim() && !pdfFile)}>
                      {createGuide.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <BookOpen className="h-4 w-4 mr-1" />}
                      Salvar Rascunho
                    </Button>
                  </div>
                </div>
              ) : (
                <Button variant="outline" size="sm" onClick={() => setShowForm(true)}>
                  <Plus className="h-4 w-4 mr-1" /> Nova Versão
                </Button>
              )}

              {/* Version History */}
              {guides && guides.length > 0 && (
                <div className="space-y-2">
                  <Label className="text-sm font-medium">Histórico de Versões</Label>
                  {guides.map((guide) => {
                    const st = statusConfig[guide.status] || statusConfig.draft;
                    const StatusIcon = st.icon;
                    return (
                      <div key={guide.id} className="flex items-center justify-between p-2 rounded-lg border text-sm">
                        <div className="flex items-center gap-2">
                          <StatusIcon className="h-3.5 w-3.5 text-muted-foreground" />
                          <span>v{guide.version} — {guide.source_type.toUpperCase()}</span>
                          <span className="text-xs text-muted-foreground">
                            {new Date(guide.created_at).toLocaleDateString("pt-BR")}
                          </span>
                        </div>
                        <div className="flex items-center gap-1">
                          <Badge variant={st.variant} className="text-xs">{st.label}</Badge>
                          <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => setViewGuide(guide)}>
                            <Eye className="h-3.5 w-3.5" />
                          </Button>
                          {guide.status === "draft" && (
                            <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => handleActivate(guide.id)} disabled={activateGuide.isPending}>
                              Ativar
                            </Button>
                          )}
                          {guide.status === "active" && (
                            <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => handleArchive(guide.id)} disabled={archiveGuide.isPending}>
                              <Archive className="h-3.5 w-3.5" />
                            </Button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {!isLoading && (!guides || guides.length === 0) && !showForm && (
                <p className="text-sm text-muted-foreground text-center py-4">
                  Nenhum Brand Guide cadastrado. Crie a primeira versão acima.
                </p>
              )}
            </CardContent>
          </CollapsibleContent>
        </Card>
      </Collapsible>

      {/* View Dialog */}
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
                <div className="whitespace-pre-wrap text-sm leading-relaxed">
                  {viewGuide.raw_text?.replace(/^\[PDF:.*?\]\n\n/, "") || "Sem conteúdo de texto."}
                </div>
              </div>
            )}
          </ScrollArea>
        </DialogContent>
      </Dialog>
    </>
  );
}
