import { useState, useMemo } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Plus, Trash2, Upload, Image, Loader2, X, Users, Package, DollarSign, FileText, Sparkles } from "lucide-react";
import { useBrandPlans, type BrandPlan } from "@/hooks/useBrandClients";
import { useInfluencers } from "@/hooks/useInfluencers";
import { useCreateCrmQuote } from "@/hooks/useCrmQuotes";
import { useQueryClient } from "@tanstack/react-query";
import { useCreateCrmActivity } from "@/hooks/useCrmActivities";
import { useUpdateCrmLead, type CrmLead } from "@/hooks/useCrmLeads";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface QuoteWizardDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  lead: CrmLead;
}

interface InfluencerEntry {
  influencer_id: string | null;
  influencer_name: string;
  plan_id: string;
  niche: string;
}

export function QuoteWizardDialog({ open, onOpenChange, lead }: QuoteWizardDialogProps) {
  const { data: plans } = useBrandPlans();
  const { data: influencers } = useInfluencers();
  const createQuote = useCreateCrmQuote();
  const createActivity = useCreateCrmActivity();
  const updateLead = useUpdateCrmLead();
  const queryClient = useQueryClient();

  // Step management
  const [step, setStep] = useState(1);
  const totalSteps = 4;

  // Step 1: Basic info
  const [title, setTitle] = useState(`Proposta ${lead.company_name || lead.full_name}`);
  const [validityDays, setValidityDays] = useState("7");

  // Step 2: Influencers + Plans
  const [infEntries, setInfEntries] = useState<InfluencerEntry[]>([
    { influencer_id: null, influencer_name: "", plan_id: "", niche: "" }
  ]);

  // Step 3: Extras
  const [setupFee, setSetupFee] = useState("");
  const [paidTrafficMonthly, setPaidTrafficMonthly] = useState("");
  const [agencyPacks, setAgencyPacks] = useState("0");
  const [discountPercent, setDiscountPercent] = useState("");
  const [extraNegotiations, setExtraNegotiations] = useState("");
  const [commercialNotes, setCommercialNotes] = useState("");

  // Step 4: Brand assets
  const [uploadedImages, setUploadedImages] = useState<File[]>([]);
  const [imagePreviewUrls, setImagePreviewUrls] = useState<string[]>([]);
  const [artPrompt, setArtPrompt] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);

  // Derived calculations
  const selectedPlans = useMemo(() => {
    return infEntries.map(entry => {
      const plan = plans?.find(p => p.id === entry.plan_id);
      return { ...entry, plan };
    });
  }, [infEntries, plans]);

  const basePlanMonthly = useMemo(() => {
    return selectedPlans.reduce((sum, entry) => {
      return sum + (entry.plan?.monthly_price_brl || 0);
    }, 0);
  }, [selectedPlans]);

  const agencyPackCount = parseInt(agencyPacks) || 0;
  const agencyMonthly = agencyPackCount * 500;
  const agencyAssets = agencyPackCount * 30;

  const subtotalMonthly = useMemo(() => {
    return basePlanMonthly + (parseFloat(paidTrafficMonthly) || 0) + agencyMonthly;
  }, [basePlanMonthly, paidTrafficMonthly, agencyMonthly]);

  const discountAmount = useMemo(() => {
    const pct = parseFloat(discountPercent) || 0;
    return pct > 0 ? subtotalMonthly * (pct / 100) : 0;
  }, [subtotalMonthly, discountPercent]);

  const totalMonthly = useMemo(() => {
    return Math.max(0, subtotalMonthly - discountAmount);
  }, [subtotalMonthly, discountAmount]);

  const aggregatedDeliverables = useMemo(() => {
    const agg = { posts: 0, stories: 0, videos: 0, internal_assets: 0 };
    selectedPlans.forEach(entry => {
      if (entry.plan) {
        agg.posts += entry.plan.included_static_posts;
        agg.stories += entry.plan.monthly_stories || 0;
        agg.videos += entry.plan.included_videos;
        // internal_assets only come from agency packs, NOT from plans
      }
    });
    return agg;
  }, [selectedPlans]);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setUploadedImages(prev => [...prev, ...files]);
    files.forEach(file => {
      const url = URL.createObjectURL(file);
      setImagePreviewUrls(prev => [...prev, url]);
    });
  };

  const removeImage = (idx: number) => {
    URL.revokeObjectURL(imagePreviewUrls[idx]);
    setUploadedImages(prev => prev.filter((_, i) => i !== idx));
    setImagePreviewUrls(prev => prev.filter((_, i) => i !== idx));
  };

  const addInfluencer = () => {
    setInfEntries(prev => [...prev, { influencer_id: null, influencer_name: "", plan_id: "", niche: "" }]);
  };

  const removeInfluencer = (idx: number) => {
    if (infEntries.length <= 1) return;
    setInfEntries(prev => prev.filter((_, i) => i !== idx));
  };

  const updateInfluencerEntry = (idx: number, field: keyof InfluencerEntry, value: string) => {
    setInfEntries(prev => {
      const copy = [...prev];
      (copy[idx] as any)[field] = value;
      // Auto-fill name when selecting from catalog
      if (field === "influencer_id" && value) {
        const inf = influencers?.find(i => i.id === value);
        if (inf) {
          copy[idx].influencer_name = inf.name;
          copy[idx].niche = inf.niche || "";
        }
      }
      return copy;
    });
  };

  const selectPlanForInfluencer = (idx: number, planId: string) => {
    updateInfluencerEntry(idx, "plan_id", planId);
  };

  const uploadImagesToStorage = async (): Promise<string[]> => {
    const urls: string[] = [];
    for (const file of uploadedImages) {
      const ext = file.name.split('.').pop();
      const path = `quote-assets/${lead.id}/${Date.now()}_${Math.random().toString(36).slice(2)}.${ext}`;
      const { error } = await supabase.storage.from("campaign-assets").upload(path, file);
      if (error) {
        console.error("Upload error:", error);
        continue;
      }
      const { data: urlData } = supabase.storage.from("campaign-assets").getPublicUrl(path);
      urls.push(urlData.publicUrl);
    }
    return urls;
  };

  const handleCreate = async () => {
    if (!title.trim()) return;
    if (!infEntries.some(e => e.influencer_name.trim() && e.plan_id)) {
      toast.error("Adicione pelo menos um influenciador com plano selecionado.");
      return;
    }

    setIsGenerating(true);

    try {
      // 1. Upload images
      const imageUrls = uploadedImages.length > 0 ? await uploadImagesToStorage() : [];

      // 2. Get the primary plan for the quote record
      const primaryEntry = selectedPlans.find(e => e.plan);
      const primaryPlan = primaryEntry?.plan;

      // 3. Create the quote
      const quote = await createQuote.mutateAsync({
        lead_id: lead.id,
        title: title.trim(),
        plan_tier: primaryPlan?.tier || "custom",
        plan_type: primaryPlan?.content_type || "custom",
        monthly_price_brl: totalMonthly,
        setup_fee_brl: parseFloat(setupFee) || null,
        validity_days: parseInt(validityDays) || 7,
        revenue_share_enabled: false,
        revenue_share_percent: null,
        commercial_notes: [commercialNotes, extraNegotiations].filter(Boolean).join("\n---\n") || undefined,
        included_deliverables: {
          posts_month: aggregatedDeliverables.posts,
          stories_month: aggregatedDeliverables.stories,
          videos_month: aggregatedDeliverables.videos,
          internal_campaign_assets: aggregatedDeliverables.internal_assets,
          influencer_count: infEntries.filter(e => e.influencer_name.trim()).length,
          paid_traffic_monthly: parseFloat(paidTrafficMonthly) || 0,
          agency_enabled: agencyPackCount > 0,
          agency_packs: agencyPackCount,
          agency_internal_assets: agencyAssets,
          discount_percent: parseFloat(discountPercent) || 0,
          discount_amount: discountAmount,
          per_influencer: selectedPlans.filter(e => e.plan).map(e => ({
            name: e.influencer_name,
            plan: e.plan!.name,
            price: e.plan!.monthly_price_brl,
          })),
          extra_negotiations: extraNegotiations || null,
          brand_images: imageUrls,
          art_prompt: artPrompt || null,
        },
        influencers: infEntries.filter(e => e.influencer_name.trim()).map(e => ({
          influencer_id: e.influencer_id || undefined,
          influencer_name: e.influencer_name.trim(),
          niche: e.niche || undefined,
        })),
      });

      // 4. Generate AI cinematic image
      toast.info("Gerando arte cinematográfica da proposta...");
      try {
        // Get anchor photos from influencers in our catalog
        const influencerAnchorPhotos = infEntries
          .map(e => {
            if (e.influencer_id) {
              const inf = influencers?.find(i => i.id === e.influencer_id);
              return (inf as any)?.anchor_face_url || (inf as any)?.identity_reference_url || inf?.profile_photo_url || null;
            }
            return null;
          })
          .filter(Boolean) as string[];

        const { data: aiData, error: aiError } = await supabase.functions.invoke("generate-quote-image", {
          body: {
            quote_id: quote.id,
            lead_name: lead.company_name || lead.full_name,
            plan_name: primaryPlan?.name || "Custom",
            total_monthly: totalMonthly,
            influencer_names: infEntries.filter(e => e.influencer_name.trim()).map(e => e.influencer_name),
            influencer_photos: influencerAnchorPhotos,
            brand_images: imageUrls,
            extra_negotiations: extraNegotiations,
            deliverables: aggregatedDeliverables,
            custom_art_prompt: artPrompt || null,
          },
        });

        if (aiError) {
          console.error("AI image error:", aiError);
          toast.warning("Orçamento criado, mas a arte não pôde ser gerada.");
        } else {
          toast.success("Arte cinematográfica gerada com sucesso!");
          queryClient.invalidateQueries({ queryKey: ["crm-quotes", lead.id] });
        }
      } catch (err) {
        console.error("AI image generation failed:", err);
        toast.warning("Orçamento criado sem arte. Você pode gerar depois.");
      }

      await createActivity.mutateAsync({
        lead_id: lead.id,
        type: 'note',
        summary: `Orçamento criado: "${title.trim()}" - ${infEntries.filter(e => e.influencer_name.trim()).length} influenciador(es)`,
      });

      onOpenChange(false);
      resetForm();
    } catch (err) {
      console.error("Quote creation error:", err);
    } finally {
      setIsGenerating(false);
    }
  };

  const resetForm = () => {
    setStep(1);
    setTitle(`Proposta ${lead.company_name || lead.full_name}`);
    setValidityDays("7");
    setInfEntries([{ influencer_id: null, influencer_name: "", plan_id: "", niche: "" }]);
    setSetupFee("");
    setPaidTrafficMonthly("");
    setAgencyPacks("0");
    setDiscountPercent("");
    setExtraNegotiations("");
    setCommercialNotes("");
    setUploadedImages([]);
    setImagePreviewUrls([]);
    setArtPrompt("");
  };

  const canProceed = () => {
    if (step === 1) return title.trim().length > 0;
    if (step === 2) return infEntries.some(e => e.influencer_name.trim() && e.plan_id);
    if (step === 3) return true;
    if (step === 4) return true;
    return true;
  };

  const formatCurrency = (val: number) =>
    new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(val);

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!isGenerating) onOpenChange(v); }}>
      <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-primary" />
            Criar Orçamento — Etapa {step}/{totalSteps}
          </DialogTitle>
        </DialogHeader>

        {/* Step indicator */}
        <div className="flex gap-1 mb-4">
          {Array.from({ length: totalSteps }, (_, i) => (
            <div
              key={i}
              className={`h-1.5 flex-1 rounded-full transition-colors ${
                i < step ? "bg-primary" : "bg-muted"
              }`}
            />
          ))}
        </div>

        {/* Step 1: Info básica */}
        {step === 1 && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-sm text-muted-foreground mb-2">
              <FileText className="h-4 w-4" /> Informações da Proposta
            </div>
            <div>
              <Label>Título da Proposta</Label>
              <Input value={title} onChange={e => setTitle(e.target.value)} placeholder="Proposta Marca X" />
            </div>
            <div>
              <Label>Validade (dias)</Label>
              <Input type="number" value={validityDays} onChange={e => setValidityDays(e.target.value)} />
            </div>
          </div>
        )}

        {/* Step 2: Influencers + Plans */}
        {step === 2 && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Users className="h-4 w-4" /> Influenciadores & Planos
              </div>
              <Button variant="outline" size="sm" onClick={addInfluencer}>
                <Plus className="h-3 w-3 mr-1" /> Influenciador
              </Button>
            </div>

            {infEntries.map((entry, idx) => (
              <Card key={idx} className="relative">
                <CardContent className="pt-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <Badge variant="secondary" className="text-xs">Influenciador {idx + 1}</Badge>
                    {infEntries.length > 1 && (
                      <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => removeInfluencer(idx)}>
                        <Trash2 className="h-3 w-3 text-destructive" />
                      </Button>
                    )}
                  </div>

                  {/* Influencer selector */}
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <Label className="text-xs">Selecionar do catálogo</Label>
                      <Select
                        value={entry.influencer_id || "custom"}
                        onValueChange={v => updateInfluencerEntry(idx, "influencer_id", v === "custom" ? "" : v)}
                      >
                        <SelectTrigger className="text-xs">
                          <SelectValue placeholder="Escolher..." />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="custom">Personalizado</SelectItem>
                          {influencers?.filter(i => i.status === 'Active').map(inf => (
                            <SelectItem key={inf.id} value={inf.id}>{inf.name} (@{inf.handle})</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label className="text-xs">Nome</Label>
                      <Input
                        value={entry.influencer_name}
                        onChange={e => updateInfluencerEntry(idx, "influencer_name", e.target.value)}
                        placeholder="Nome do influenciador"
                        className="text-xs"
                      />
                    </div>
                  </div>

                   {/* Plan selector with details */}
                  <div>
                    <Label className="text-xs">Plano</Label>
                    <Select value={entry.plan_id} onValueChange={v => selectPlanForInfluencer(idx, v)}>
                      <SelectTrigger className="text-xs">
                        <SelectValue placeholder="Selecionar plano..." />
                      </SelectTrigger>
                      <SelectContent className="max-h-[350px]">
                        {plans?.map(plan => {
                          const details: string[] = [];
                          if (plan.included_static_posts > 0) details.push(`${plan.included_static_posts} posts`);
                          if ((plan.monthly_stories || 0) > 0) details.push(`${plan.monthly_stories} stories`);
                          if (plan.included_videos > 0) details.push(`${plan.included_videos} vídeos`);
                          return (
                            <SelectItem key={plan.id} value={plan.id} className="py-3">
                              <div className="flex flex-col gap-0.5">
                                <span className="font-medium">{plan.name} — {formatCurrency(plan.monthly_price_brl)}/mês</span>
                                <span className="text-[11px] text-muted-foreground">{details.join(' · ')}</span>
                              </div>
                            </SelectItem>
                          );
                        })}
                      </SelectContent>
                    </Select>
                  </div>
                </CardContent>
              </Card>
            ))}

            {/* Total summary */}
            {basePlanMonthly > 0 && (
              <div className="bg-primary/10 border border-primary/20 rounded-lg p-4 text-center">
                <p className="text-xs text-muted-foreground uppercase tracking-wider">Total mensal base (planos)</p>
                <p className="text-2xl font-bold text-primary">{formatCurrency(basePlanMonthly)}</p>
                <p className="text-xs text-muted-foreground">
                  {infEntries.filter(e => e.plan_id).length} influenciador(es) ·{" "}
                  {aggregatedDeliverables.posts} posts · {aggregatedDeliverables.stories} stories ·{" "}
                  {aggregatedDeliverables.videos} vídeos · {aggregatedDeliverables.internal_assets} artes internas
                </p>
              </div>
            )}
          </div>
        )}

        {/* Step 3: Extras */}
        {step === 3 && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-sm text-muted-foreground mb-2">
              <DollarSign className="h-4 w-4" /> Negociações & Extras
            </div>

            <div>
              <Label>Taxa de Setup (R$)</Label>
              <Input type="number" value={setupFee} onChange={e => setSetupFee(e.target.value)} placeholder="0" />
            </div>

            <div>
              <Label>Tráfego Pago Mensal (R$)</Label>
              <Select value={paidTrafficMonthly} onValueChange={setPaidTrafficMonthly}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecionar valor..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Sem tráfego pago</SelectItem>
                  <SelectItem value="500">R$ 500/mês</SelectItem>
                  <SelectItem value="1000">R$ 1.000/mês</SelectItem>
                  <SelectItem value="2000">R$ 2.000/mês</SelectItem>
                  <SelectItem value="3000">R$ 3.000/mês</SelectItem>
                  <SelectItem value="5000">R$ 5.000/mês</SelectItem>
                  <SelectItem value="7500">R$ 7.500/mês</SelectItem>
                  <SelectItem value="10000">R$ 10.000/mês</SelectItem>
                  <SelectItem value="15000">R$ 15.000/mês</SelectItem>
                  <SelectItem value="20000">R$ 20.000/mês</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label>Agência — Pacotes de 30 artes internas (R$ 500/pacote)</Label>
              <Select value={agencyPacks} onValueChange={setAgencyPacks}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="0">Nenhum pacote</SelectItem>
                  <SelectItem value="1">1 pacote — 30 artes — R$ 500/mês</SelectItem>
                  <SelectItem value="2">2 pacotes — 60 artes — R$ 1.000/mês</SelectItem>
                  <SelectItem value="3">3 pacotes — 90 artes — R$ 1.500/mês</SelectItem>
                  <SelectItem value="4">4 pacotes — 120 artes — R$ 2.000/mês</SelectItem>
                  <SelectItem value="5">5 pacotes — 150 artes — R$ 2.500/mês</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label>Desconto (%)</Label>
              <Input
                type="number"
                min="0"
                max="100"
                value={discountPercent}
                onChange={e => {
                  const val = parseFloat(e.target.value);
                  if (e.target.value === "" || (val >= 0 && val <= 100)) {
                    setDiscountPercent(e.target.value);
                  }
                }}
                placeholder="0"
              />
              {discountAmount > 0 && (
                <p className="text-xs text-muted-foreground mt-1">
                  Desconto de {formatCurrency(discountAmount)} sobre {formatCurrency(subtotalMonthly)}
                </p>
              )}
            </div>

            {/* Total with extras */}
            {(subtotalMonthly > 0 || (parseFloat(setupFee) || 0) > 0) && (
              <div className="bg-primary/10 border border-primary/20 rounded-lg p-4 space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Planos</span>
                  <span>{formatCurrency(basePlanMonthly)}</span>
                </div>
                {(parseFloat(paidTrafficMonthly) || 0) > 0 && (
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Tráfego pago</span>
                    <span>{formatCurrency(parseFloat(paidTrafficMonthly))}</span>
                  </div>
                )}
                {agencyPackCount > 0 && (
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Agência ({agencyAssets} artes)</span>
                    <span>{formatCurrency(agencyMonthly)}</span>
                  </div>
                )}
                {discountAmount > 0 && (
                  <>
                    <div className="flex justify-between text-sm text-muted-foreground">
                      <span>Subtotal</span>
                      <span>{formatCurrency(subtotalMonthly)}</span>
                    </div>
                    <div className="flex justify-between text-sm text-destructive">
                      <span>Desconto ({discountPercent}%)</span>
                      <span>-{formatCurrency(discountAmount)}</span>
                    </div>
                  </>
                )}
                <Separator />
                <div className="flex justify-between font-semibold">
                  <span>Total mensal</span>
                  <span className="text-primary">{formatCurrency(totalMonthly)}</span>
                </div>
                {(parseFloat(setupFee) || 0) > 0 ? (
                  <div className="flex justify-between text-xs">
                    <span className="text-muted-foreground">+ Setup (único)</span>
                    <span>{formatCurrency(parseFloat(setupFee))}</span>
                  </div>
                ) : (
                  <div className="flex justify-between text-xs">
                    <span className="text-muted-foreground">Setup</span>
                    <span className="text-green-600 font-semibold">🎁 Bônus</span>
                  </div>
                )}
              </div>
            )}

            <div>
              <Label>Outras negociações</Label>
              <Textarea
                value={extraNegotiations}
                onChange={e => setExtraNegotiations(e.target.value)}
                placeholder="Ex: Gestão de redes sociais, relatórios mensais..."
                rows={3}
              />
              <p className="text-xs text-muted-foreground mt-1">Itens adicionais que não fazem parte do plano padrão</p>
            </div>

            <div>
              <Label>Observações comerciais</Label>
              <Textarea value={commercialNotes} onChange={e => setCommercialNotes(e.target.value)} rows={2} placeholder="Condições especiais, prazos de pagamento..." />
            </div>
          </div>
        )}

        {/* Step 4: Brand assets + Review */}
        {step === 4 && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-sm text-muted-foreground mb-2">
              <Image className="h-4 w-4" /> Assets da Marca & Revisão
            </div>

            <div>
              <Label>Upload de Imagens (logo, produto, referências)</Label>
              <div className="mt-2">
                <label className="flex items-center justify-center gap-2 border-2 border-dashed rounded-lg p-6 cursor-pointer hover:border-primary/50 transition-colors">
                  <Upload className="h-5 w-5 text-muted-foreground" />
                  <span className="text-sm text-muted-foreground">Clique para adicionar imagens</span>
                  <input type="file" multiple accept="image/*" className="hidden" onChange={handleImageUpload} />
                </label>
              </div>
              {imagePreviewUrls.length > 0 && (
                <div className="flex gap-2 flex-wrap mt-3">
                  {imagePreviewUrls.map((url, idx) => (
                    <div key={idx} className="relative group">
                      <img src={url} alt="" className="h-20 w-20 object-cover rounded-md border" />
                      <button
                        onClick={() => removeImage(idx)}
                        className="absolute -top-1 -right-1 bg-destructive text-destructive-foreground rounded-full h-5 w-5 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <Label>Prompt da Arte (descreva como imagina a arte da proposta)</Label>
              <Textarea
                value={artPrompt}
                onChange={e => setArtPrompt(e.target.value)}
                rows={3}
                placeholder="Ex: Uma imagem sofisticada com o influenciador ao lado do produto da marca, em um cenário urbano noturno com luzes neon..."
              />
              <p className="text-xs text-muted-foreground mt-1">
                A IA usará esta descrição junto com os assets enviados e a foto âncora do influenciador para gerar a arte.
              </p>
            </div>

            <Separator />

            {/* Review summary */}
            <div className="space-y-3">
              <h4 className="font-semibold text-sm">Resumo da Proposta</h4>
              <div className="bg-muted/50 rounded-lg p-4 space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Título</span>
                  <span className="font-medium">{title}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Influenciadores</span>
                  <span>{infEntries.filter(e => e.influencer_name.trim()).length}</span>
                </div>
                {selectedPlans.filter(e => e.plan).map((e, i) => (
                  <div key={i} className="flex justify-between text-xs pl-4">
                    <span className="text-muted-foreground">{e.influencer_name}</span>
                    <span>{e.plan?.name} — {formatCurrency(e.plan!.monthly_price_brl)}</span>
                  </div>
                ))}
                {(parseFloat(paidTrafficMonthly) || 0) > 0 && (
                  <div className="flex justify-between text-xs pl-4">
                    <span className="text-muted-foreground">Tráfego pago</span>
                    <span>{formatCurrency(parseFloat(paidTrafficMonthly))}</span>
                  </div>
                )}
                {agencyPackCount > 0 && (
                  <div className="flex justify-between text-xs pl-4">
                    <span className="text-muted-foreground">Agência ({agencyAssets} artes)</span>
                    <span>{formatCurrency(agencyMonthly)}</span>
                  </div>
                )}
                {discountAmount > 0 && (
                  <div className="flex justify-between text-xs pl-4 text-destructive">
                    <span>Desconto ({discountPercent}%)</span>
                    <span>-{formatCurrency(discountAmount)}</span>
                  </div>
                )}
                <Separator />
                <div className="flex justify-between font-semibold">
                  <span>Total mensal</span>
                  <span className="text-primary">{formatCurrency(totalMonthly)}</span>
                </div>
                {setupFee && parseFloat(setupFee) > 0 ? (
                  <div className="flex justify-between text-xs">
                    <span className="text-muted-foreground">Taxa setup (único)</span>
                    <span>{formatCurrency(parseFloat(setupFee))}</span>
                  </div>
                ) : (
                  <div className="flex justify-between text-xs">
                    <span className="text-muted-foreground">Setup</span>
                    <span className="text-green-600 font-semibold">🎁 Bônus</span>
                  </div>
                )}
                {extraNegotiations && (
                  <div className="text-xs">
                    <span className="text-muted-foreground">Extras:</span>{" "}
                    <span>{extraNegotiations}</span>
                  </div>
                )}
              </div>
            </div>

            <p className="text-xs text-muted-foreground text-center">
              Ao criar, uma arte cinematográfica será gerada automaticamente com IA para compor o PDF da proposta.
            </p>
          </div>
        )}

        {/* Navigation */}
        <div className="flex justify-between pt-4 border-t">
          <Button
            variant="ghost"
            onClick={() => step > 1 ? setStep(step - 1) : onOpenChange(false)}
            disabled={isGenerating}
          >
            {step > 1 ? "Voltar" : "Cancelar"}
          </Button>
          {step < totalSteps ? (
            <Button onClick={() => setStep(step + 1)} disabled={!canProceed()}>
              Próximo
            </Button>
          ) : (
            <Button onClick={handleCreate} disabled={isGenerating || !canProceed()}>
              {isGenerating ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" /> Gerando proposta...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4 mr-2" /> Criar Orçamento
                </>
              )}
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
