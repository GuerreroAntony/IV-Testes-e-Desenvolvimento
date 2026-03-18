import { useState, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Plus, FileDown, Send, Check, X, Sparkles, Loader2, Image, Trash2 } from "lucide-react";
import { useCrmQuotes, useUpdateCrmQuote, useDeleteCrmQuote, useCrmQuoteInfluencers, QUOTE_STATUS_LABELS, QUOTE_STATUS_COLORS, type CrmQuote } from "@/hooks/useCrmQuotes";
import { useInfluencers } from "@/hooks/useInfluencers";
import { useCreateCrmActivity } from "@/hooks/useCrmActivities";
import { useUpdateCrmLead, type CrmLead } from "@/hooks/useCrmLeads";
import { QuoteWizardDialog } from "./QuoteWizardDialog";
import { QuoteImageCard } from "./QuoteImageCard";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { supabase } from "@/integrations/supabase/client";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

interface CrmQuotesTabProps {
  lead: CrmLead;
}

export function CrmQuotesTab({ lead }: CrmQuotesTabProps) {
  const { data: quotes, isLoading } = useCrmQuotes(lead.id);
  const updateQuote = useUpdateCrmQuote();
  const deleteQuote = useDeleteCrmQuote();
  const createActivity = useCreateCrmActivity();
  const updateLead = useUpdateCrmLead();
  const [wizardOpen, setWizardOpen] = useState(false);
  const [regeneratingId, setRegeneratingId] = useState<string | null>(null);
  const queryClient = useQueryClient();

  const handleMarkSent = async (quote: CrmQuote) => {
    await updateQuote.mutateAsync({ id: quote.id, lead_id: lead.id, status: 'sent' });
    await updateLead.mutateAsync({ id: lead.id, stage: 'proposta_enviada' });
    await createActivity.mutateAsync({ lead_id: lead.id, type: 'note', summary: `Orçamento v${quote.version} marcado como enviado` });
  };

  const handleMarkApproved = async (quote: CrmQuote) => {
    await updateQuote.mutateAsync({ id: quote.id, lead_id: lead.id, status: 'approved' });
    await updateLead.mutateAsync({ id: lead.id, stage: 'aprovado' });
    await createActivity.mutateAsync({ lead_id: lead.id, type: 'note', summary: `Orçamento v${quote.version} aprovado!` });
  };

  const handleMarkRejected = async (quote: CrmQuote) => {
    await updateQuote.mutateAsync({ id: quote.id, lead_id: lead.id, status: 'rejected' });
    await createActivity.mutateAsync({ lead_id: lead.id, type: 'note', summary: `Orçamento v${quote.version} rejeitado` });
  };

  const handleRegenerateImage = async (quote: CrmQuote) => {
    setRegeneratingId(quote.id);
    try {
      const deliverables = quote.included_deliverables || {};
      
      // Fetch ALL quote influencers (both from base and generic)
      const { data: quoteInfluencers } = await supabase
        .from("crm_quote_influencers")
        .select("influencer_id, influencer_name")
        .eq("quote_id", quote.id);
      
      // Build structured influencers_data with photos for known ones
      const influencersData: Array<{ name: string; photo: string | null }> = [];
      
      if (quoteInfluencers?.length) {
        const knownIds = quoteInfluencers.map(qi => qi.influencer_id).filter(Boolean) as string[];
        let photosMap: Record<string, string> = {};
        
        if (knownIds.length > 0) {
          const { data: infs } = await supabase
            .from("influencers")
            .select("id, anchor_face_url, identity_reference_url, profile_photo_url")
            .in("id", knownIds);
          for (const inf of (infs || [])) {
            const photo = (inf as any).anchor_face_url || (inf as any).identity_reference_url || inf.profile_photo_url;
            if (photo) photosMap[inf.id] = photo;
          }
        }
        
        for (const qi of quoteInfluencers) {
          influencersData.push({
            name: qi.influencer_name,
            photo: qi.influencer_id ? (photosMap[qi.influencer_id] || null) : null,
          });
        }
      }

      // Save the current image URL to detect changes
      const previousImageUrl = quote.ai_quote_image_url;

      // Fire-and-forget: don't wait for the HTTP response (it may timeout)
      supabase.functions.invoke("generate-quote-image", {
        body: {
          quote_id: quote.id,
          lead_name: lead.company_name || lead.full_name,
          plan_name: quote.plan_tier || "Custom",
          total_monthly: quote.override_price_brl || quote.monthly_price_brl,
          influencers_data: influencersData,
          influencer_names: influencersData.map(i => i.name),
          influencer_photos: influencersData.map(i => i.photo).filter(Boolean),
          brand_images: (deliverables as any)?.brand_images || [],
          custom_art_prompt: (deliverables as any)?.art_prompt || null,
          deliverables,
        },
      });

      // Poll for the result by checking if the URL changed (cache-busted with ?v=timestamp)
      toast.info("Gerando arte... isso pode levar até 1 minuto.");
      const startTime = Date.now();
      const maxWait = 120_000;
      const pollInterval = 5_000;

      const poll = async () => {
        while (Date.now() - startTime < maxWait) {
          await new Promise(r => setTimeout(r, pollInterval));
          const { data: updated } = await supabase
            .from("crm_quotes")
            .select("ai_quote_image_url")
            .eq("id", quote.id)
            .single();
          
          // The edge function now appends ?v=timestamp, so URL will always differ
          if (updated?.ai_quote_image_url && updated.ai_quote_image_url !== previousImageUrl) {
            queryClient.invalidateQueries({ queryKey: ["crm-quotes", lead.id] });
            toast.success("Arte gerada com sucesso!");
            setRegeneratingId(null);
            return;
          }
        }
        queryClient.invalidateQueries({ queryKey: ["crm-quotes", lead.id] });
        toast.warning("A geração pode ter demorado. Recarregue para verificar.");
        setRegeneratingId(null);
      };

      poll();
    } catch {
      toast.error("Falha ao iniciar geração da arte.");
      setRegeneratingId(null);
    }
  };

  const handleDownloadPdf = async (quote: CrmQuote) => {
    const { generateQuotePdf } = await import("@/lib/crmPdfGenerator");
    await generateQuotePdf(quote, lead);
  };

  const formatCurrency = (val: number | null | undefined) => {
    if (!val) return "-";
    return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(val);
  };

  return (
    <>
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-lg">Orçamentos</CardTitle>
          <Button size="sm" onClick={() => setWizardOpen(true)}>
            <Plus className="h-4 w-4 mr-2" /> Criar Orçamento
          </Button>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-muted-foreground text-center py-8">Carregando...</p>
          ) : !quotes?.length ? (
            <p className="text-muted-foreground text-center py-8">Nenhum orçamento criado.</p>
          ) : (
            <div className="space-y-3">
              {quotes.map(q => {
                const deliverables = q.included_deliverables || {};
                return (
                  <div key={q.id} className="border rounded-lg p-4 space-y-3">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <div>
                        <p className="font-medium">{q.title}</p>
                        <p className="text-xs text-muted-foreground">v{q.version} · {format(new Date(q.created_at), "dd/MM/yy", { locale: ptBR })}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge className={QUOTE_STATUS_COLORS[q.status]}>{QUOTE_STATUS_LABELS[q.status]}</Badge>
                        <span className="text-sm font-bold">{formatCurrency(q.override_price_brl || q.monthly_price_brl)}/mês</span>
                      </div>
                    </div>

                    {/* Deliverables summary */}
                    <div className="text-xs text-muted-foreground flex flex-wrap gap-x-3 gap-y-1">
                      {q.plan_tier && <span>Plano: {q.plan_tier}</span>}
                      {(deliverables as any)?.influencer_count && <span>{(deliverables as any).influencer_count} influenciador(es)</span>}
                      {(deliverables as any)?.posts_month > 0 && <span>{(deliverables as any).posts_month} posts/mês</span>}
                      {(deliverables as any)?.stories_month > 0 && <span>{(deliverables as any).stories_month} stories/mês</span>}
                      {(deliverables as any)?.videos_month > 0 && <span>{(deliverables as any).videos_month} vídeos/mês</span>}
                      {((deliverables as any)?.internal_campaign_assets > 0 || (deliverables as any)?.agency_internal_assets > 0) && (
                        <span>{((deliverables as any)?.internal_campaign_assets || 0) + ((deliverables as any)?.agency_internal_assets || 0)} artes agência</span>
                      )}
                      <span>Validade: {q.validity_days} dias</span>
                    </div>

                    {/* AI Image preview with quote data overlay */}
                    {q.ai_quote_image_url && (
                      <QuoteImageCard quote={q} lead={lead} clientLogoUrl={(deliverables as any)?.brand_images?.[0] || null} />
                    )}

                    <div className="flex gap-2 flex-wrap">
                      {q.status === 'draft' && (
                        <Button size="sm" variant="outline" onClick={() => handleMarkSent(q)}><Send className="h-3 w-3 mr-1" /> Enviado</Button>
                      )}
                      {(q.status === 'draft' || q.status === 'sent') && (
                        <>
                          <Button size="sm" variant="default" onClick={() => handleMarkApproved(q)}><Check className="h-3 w-3 mr-1" /> Aprovado</Button>
                          <Button size="sm" variant="ghost" onClick={() => handleMarkRejected(q)}><X className="h-3 w-3 mr-1" /> Rejeitado</Button>
                        </>
                      )}
                      <Button size="sm" variant="outline" onClick={() => handleDownloadPdf(q)}>
                        <FileDown className="h-3 w-3 mr-1" /> PDF
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleRegenerateImage(q)}
                        disabled={regeneratingId === q.id}
                      >
                        {regeneratingId === q.id ? (
                          <><Loader2 className="h-3 w-3 mr-1 animate-spin" /> Gerando...</>
                        ) : (
                          <><Image className="h-3 w-3 mr-1" /> {q.ai_quote_image_url ? 'Regenerar Arte' : 'Gerar Arte'}</>
                        )}
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-destructive hover:text-destructive"
                        onClick={() => {
                          if (confirm("Tem certeza que deseja excluir este orçamento?")) {
                            deleteQuote.mutate({ id: q.id, lead_id: lead.id });
                          }
                        }}
                      >
                        <Trash2 className="h-3 w-3 mr-1" /> Excluir
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <QuoteWizardDialog open={wizardOpen} onOpenChange={setWizardOpen} lead={lead} />
    </>
  );
}
