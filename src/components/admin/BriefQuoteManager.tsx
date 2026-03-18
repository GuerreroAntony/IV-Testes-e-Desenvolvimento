import { useState, useEffect, useRef } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Checkbox } from "@/components/ui/checkbox";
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
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  useAdminBriefs,
  useAdminQuotes,
  useCreateBrief,
  useCreateQuote,
  useSendQuote,
  useReopenBrief,
  useAdminSaveBrief,
  useSubmitBrief,
  DEFAULT_BRIEF_QUESTIONS,
  type ClientBrief,
  type BriefQuestion,
  type QuoteLineItem,
} from "@/hooks/useClientBriefs";
import {
  FileText,
  Receipt,
  Plus,
  Send,
  Eye,
  Pencil,
  Trash2,
  Loader2,
  ClipboardList,
  Save,
  RotateCcw,
} from "lucide-react";

interface BriefQuoteManagerProps {
  brandClientId: string;
  autoOpenLatestBrief?: boolean;
}

const briefStatusConfig: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
  draft: { label: "Rascunho", variant: "outline" },
  submitted: { label: "Enviado", variant: "default" },
  approved: { label: "Aprovado", variant: "secondary" },
};

const quoteStatusConfig: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
  draft: { label: "Rascunho", variant: "outline" },
  sent: { label: "Enviado", variant: "default" },
  accepted: { label: "Aceito", variant: "secondary" },
  rejected: { label: "Recusado", variant: "destructive" },
};

function formatCents(cents: number) {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(cents / 100);
}

export function BriefQuoteManager({ brandClientId, autoOpenLatestBrief }: BriefQuoteManagerProps) {
  const { data: briefs } = useAdminBriefs(brandClientId);
  const { data: quotes } = useAdminQuotes(brandClientId);
  const createBrief = useCreateBrief();
  const createQuote = useCreateQuote();
  const sendQuote = useSendQuote();
  const reopenBrief = useReopenBrief();
  const adminSaveBrief = useAdminSaveBrief();
  const submitBrief = useSubmitBrief();

  const [editBrief, setEditBrief] = useState<ClientBrief | null>(null);
  const [editAnswers, setEditAnswers] = useState<Record<string, string>>({});
  const [showQuoteForm, setShowQuoteForm] = useState(false);
  const [selectedBriefId, setSelectedBriefId] = useState<string | null>(null);
  const [lineItems, setLineItems] = useState<QuoteLineItem[]>([
    { description: "", qty: 1, unit_price_cents: 0, total_cents: 0 },
  ]);
  const [quoteNotes, setQuoteNotes] = useState("");
  const autoOpenedRef = useRef(false);

  // Auto-open the latest brief when requested (e.g. after creating from CRM)
  useEffect(() => {
    if (autoOpenLatestBrief && briefs && briefs.length > 0 && !autoOpenedRef.current) {
      autoOpenedRef.current = true;
      openEditBrief(briefs[0]);
    }
  }, [autoOpenLatestBrief, briefs]);

  const handleCreateBrief = async () => {
    const newBrief = await createBrief.mutateAsync({
      brand_client_id: brandClientId,
      questions_json: DEFAULT_BRIEF_QUESTIONS,
    });
    if (newBrief) {
      openEditBrief(newBrief);
    }
  };

  const openEditBrief = (brief: ClientBrief) => {
    setEditBrief(brief);
    setEditAnswers((brief.answers_json as Record<string, string>) || {});
  };

  const handleSaveBriefAnswers = async () => {
    if (!editBrief) return;
    await adminSaveBrief.mutateAsync({
      id: editBrief.id,
      brand_client_id: brandClientId,
      answers_json: editAnswers,
    });
  };

  const handleAdminSubmitBrief = async () => {
    if (!editBrief) return;
    await submitBrief.mutateAsync({
      id: editBrief.id,
      brand_client_id: brandClientId,
      answers_json: editAnswers,
    });
    setEditBrief(null);
  };

  const handleReopenBrief = async (briefId: string) => {
    await reopenBrief.mutateAsync({ id: briefId, brand_client_id: brandClientId });
  };

  const updateEditAnswer = (questionId: string, value: string) => {
    setEditAnswers((prev) => ({ ...prev, [questionId]: value }));
  };

  const toggleEditMultiSelect = (questionId: string, option: string) => {
    setEditAnswers((prev) => {
      const current = prev[questionId] ? prev[questionId].split(",").filter(Boolean) : [];
      const updated = current.includes(option)
        ? current.filter((o) => o !== option)
        : [...current, option];
      return { ...prev, [questionId]: updated.join(",") };
    });
  };

  // Quote helpers
  const addLineItem = () => {
    setLineItems((prev) => [...prev, { description: "", qty: 1, unit_price_cents: 0, total_cents: 0 }]);
  };

  const removeLineItem = (index: number) => {
    setLineItems((prev) => prev.filter((_, i) => i !== index));
  };

  const updateLineItem = (index: number, field: keyof QuoteLineItem, value: string | number) => {
    setLineItems((prev) => {
      const updated = [...prev];
      const item = { ...updated[index] };
      if (field === "description") {
        item.description = value as string;
      } else if (field === "qty") {
        item.qty = Number(value) || 0;
      } else if (field === "unit_price_cents") {
        item.unit_price_cents = Math.round(Number(value) * 100);
      }
      item.total_cents = item.qty * item.unit_price_cents;
      updated[index] = item;
      return updated;
    });
  };

  const totalCents = lineItems.reduce((sum, item) => sum + item.total_cents, 0);

  const handleCreateQuote = async () => {
    const validItems = lineItems.filter((i) => i.description.trim() && i.total_cents > 0);
    if (validItems.length === 0) return;
    await createQuote.mutateAsync({
      brand_client_id: brandClientId,
      brief_id: selectedBriefId,
      line_items_json: validItems,
      total_brl_cents: totalCents,
      notes: quoteNotes,
    });
    setShowQuoteForm(false);
    setLineItems([{ description: "", qty: 1, unit_price_cents: 0, total_cents: 0 }]);
    setQuoteNotes("");
    setSelectedBriefId(null);
  };

  const handleSendQuote = async (quoteId: string) => {
    await sendQuote.mutateAsync({ id: quoteId, brand_client_id: brandClientId });
  };

  const editQuestions: BriefQuestion[] = editBrief
    ? (editBrief.questions_json as unknown as BriefQuestion[]) || DEFAULT_BRIEF_QUESTIONS
    : DEFAULT_BRIEF_QUESTIONS;

  const isEditSubmitted = editBrief?.status === "submitted" || editBrief?.status === "approved";

  return (
    <div className="space-y-6">
      {/* Briefs Section */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2 text-lg">
                <FileText className="h-5 w-5" />
                Briefings
              </CardTitle>
              <CardDescription>Briefings do cliente</CardDescription>
            </div>
            <Button onClick={handleCreateBrief} disabled={createBrief.isPending} size="sm">
              {createBrief.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Plus className="h-4 w-4 mr-1" />}
              Criar Briefing
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {!briefs || briefs.length === 0 ? (
            <p className="text-sm text-muted-foreground py-4 text-center">Nenhum briefing ainda.</p>
          ) : (
            <div className="space-y-3">
              {briefs.map((brief) => {
                const st = briefStatusConfig[brief.status] || briefStatusConfig.draft;
                return (
                  <div key={brief.id} className="flex items-center justify-between p-3 rounded-lg border">
                    <div className="flex items-center gap-3">
                      <ClipboardList className="h-4 w-4 text-muted-foreground" />
                      <div>
                        <p className="text-sm font-medium">
                          Briefing de {new Date(brief.created_at).toLocaleDateString("pt-BR")}
                        </p>
                        {brief.submitted_at && (
                          <p className="text-xs text-muted-foreground">
                            Enviado em {new Date(brief.submitted_at).toLocaleDateString("pt-BR")}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant={st.variant}>{st.label}</Badge>
                      <Button size="sm" variant="ghost" onClick={() => openEditBrief(brief)}>
                        <Pencil className="h-4 w-4" />
                      </Button>
                      {brief.status === "submitted" && (
                        <>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleReopenBrief(brief.id)}
                            disabled={reopenBrief.isPending}
                            title="Reabrir para edição"
                          >
                            <RotateCcw className="h-4 w-4" />
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setSelectedBriefId(brief.id);
                              setShowQuoteForm(true);
                            }}
                          >
                            <Receipt className="h-4 w-4 mr-1" /> Criar Orçamento
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Quote Form */}
      {showQuoteForm && (
        <Card className="border-primary/30">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Receipt className="h-5 w-5" />
              Novo Orçamento
            </CardTitle>
            <CardDescription>
              {selectedBriefId ? "Vinculado ao briefing selecionado" : "Orçamento avulso"}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-3">
              <Label>Itens do orçamento</Label>
              {lineItems.map((item, i) => (
                <div key={i} className="grid grid-cols-12 gap-2 items-end">
                  <div className="col-span-5">
                    <Input placeholder="Descrição do item" value={item.description} onChange={(e) => updateLineItem(i, "description", e.target.value)} />
                  </div>
                  <div className="col-span-2">
                    <Input type="number" min={1} placeholder="Qtd" value={item.qty} onChange={(e) => updateLineItem(i, "qty", e.target.value)} />
                  </div>
                  <div className="col-span-2">
                    <Input type="number" min={0} step={0.01} placeholder="R$ Unit." value={item.unit_price_cents / 100 || ""} onChange={(e) => updateLineItem(i, "unit_price_cents", e.target.value)} />
                  </div>
                  <div className="col-span-2 text-right text-sm font-medium py-2">{formatCents(item.total_cents)}</div>
                  <div className="col-span-1">
                    <Button size="icon" variant="ghost" onClick={() => removeLineItem(i)} disabled={lineItems.length <= 1}><Trash2 className="h-4 w-4" /></Button>
                  </div>
                </div>
              ))}
              <Button variant="outline" size="sm" onClick={addLineItem}><Plus className="h-4 w-4 mr-1" /> Adicionar Item</Button>
            </div>
            <Separator />
            <div className="flex justify-end">
              <div className="text-right">
                <p className="text-sm text-muted-foreground">Total</p>
                <p className="text-xl font-bold">{formatCents(totalCents)}</p>
              </div>
            </div>
            <div className="space-y-2">
              <Label>Observações</Label>
              <Textarea value={quoteNotes} onChange={(e) => setQuoteNotes(e.target.value)} placeholder="Condições de pagamento, prazos, observações..." rows={3} />
            </div>
            <div className="flex justify-end gap-3">
              <Button variant="outline" onClick={() => setShowQuoteForm(false)}>Cancelar</Button>
              <Button onClick={handleCreateQuote} disabled={createQuote.isPending || totalCents === 0}>
                {createQuote.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Receipt className="h-4 w-4 mr-1" />}
                Salvar Orçamento
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {!showQuoteForm && (
        <Button variant="outline" onClick={() => { setSelectedBriefId(null); setShowQuoteForm(true); }}>
          <Plus className="h-4 w-4 mr-1" /> Criar Orçamento Avulso
        </Button>
      )}

      {/* Quotes List */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg"><Receipt className="h-5 w-5" />Orçamentos</CardTitle>
          <CardDescription>Histórico de orçamentos para este cliente</CardDescription>
        </CardHeader>
        <CardContent>
          {!quotes || quotes.length === 0 ? (
            <p className="text-sm text-muted-foreground py-4 text-center">Nenhum orçamento criado ainda.</p>
          ) : (
            <div className="space-y-3">
              {quotes.map((quote) => {
                const st = quoteStatusConfig[quote.status] || quoteStatusConfig.draft;
                return (
                  <div key={quote.id} className="flex items-center justify-between p-3 rounded-lg border">
                    <div>
                      <p className="text-sm font-medium">{formatCents(quote.total_brl_cents)} · {new Date(quote.created_at).toLocaleDateString("pt-BR")}</p>
                      {quote.notes && <p className="text-xs text-muted-foreground line-clamp-1">{quote.notes}</p>}
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant={st.variant}>{st.label}</Badge>
                      {quote.status === "draft" && (
                        <Button size="sm" onClick={() => handleSendQuote(quote.id)} disabled={sendQuote.isPending}>
                          {sendQuote.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4 mr-1" />}
                          Enviar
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

      {/* Edit Brief Dialog */}
      <Dialog open={!!editBrief} onOpenChange={() => setEditBrief(null)}>
        <DialogContent className="max-w-2xl max-h-[85vh] flex flex-col [&>div]:overflow-visible">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              {isEditSubmitted ? "Visualizar / Editar Briefing" : "Editar Briefing"}
              {editBrief && (
                <Badge variant={briefStatusConfig[editBrief.status]?.variant || "outline"} className="ml-2">
                  {briefStatusConfig[editBrief.status]?.label || editBrief.status}
                </Badge>
              )}
            </DialogTitle>
          </DialogHeader>
          <ScrollArea className="flex-1 min-h-0 pr-2" style={{ maxHeight: "calc(85vh - 140px)", overflowY: "auto" }}>
            {editBrief && (
              <div className="space-y-5 py-2">
                {editQuestions.map((q) => (
                  <div key={q.id} className="space-y-2">
                    <div>
                      <Label className="text-sm font-medium">
                        {q.label}
                        {q.required && <span className="text-destructive ml-1">*</span>}
                      </Label>
                      {q.type === "multi-select" && (
                        <span className="text-xs text-muted-foreground ml-2">selecione uma ou mais</span>
                      )}
                    </div>

                    {q.type === "textarea" ? (
                      <Textarea
                        value={editAnswers[q.id] || ""}
                        onChange={(e) => updateEditAnswer(q.id, e.target.value)}
                        placeholder="Resposta..."
                        rows={3}
                      />
                    ) : q.type === "select" ? (
                      <Select value={editAnswers[q.id] || ""} onValueChange={(v) => updateEditAnswer(q.id, v)}>
                        <SelectTrigger><SelectValue placeholder="Selecione..." /></SelectTrigger>
                        <SelectContent>
                          {q.options?.map((opt) => (
                            <SelectItem key={opt} value={opt}>{opt}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    ) : q.type === "multi-select" ? (
                      <div className="space-y-2 pl-1">
                        {q.options?.map((opt) => {
                          const selected = (editAnswers[q.id] || "").split(",").includes(opt);
                          return (
                            <label key={opt} className="flex items-center gap-2.5 cursor-pointer">
                              <Checkbox checked={selected} onCheckedChange={() => toggleEditMultiSelect(q.id, opt)} />
                              <span className="text-sm">{opt}</span>
                            </label>
                          );
                        })}
                      </div>
                    ) : (
                      <Input
                        value={editAnswers[q.id] || ""}
                        onChange={(e) => updateEditAnswer(q.id, e.target.value)}
                        placeholder="Resposta..."
                      />
                    )}
                  </div>
                ))}
              </div>
            )}
          </ScrollArea>
          <div className="flex gap-2 pt-3 border-t shrink-0">
            <Button variant="outline" onClick={handleSaveBriefAnswers} disabled={adminSaveBrief.isPending || !editBrief} className="flex-1">
              {adminSaveBrief.isPending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
              Salvar
            </Button>
            {editBrief?.status === "draft" && (
              <Button onClick={handleAdminSubmitBrief} disabled={submitBrief.isPending || !editBrief} className="flex-1">
                {submitBrief.isPending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Send className="h-4 w-4 mr-2" />}
                Marcar como Enviado
              </Button>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
