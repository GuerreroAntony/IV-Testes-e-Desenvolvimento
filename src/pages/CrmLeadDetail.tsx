import { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ArrowLeft, Building2, Mail, Phone, Instagram, Calendar, DollarSign, ExternalLink, Tag, User } from "lucide-react";
import { useCrmLead, CRM_STAGES, ORIGIN_LABELS, INTEREST_LABELS } from "@/hooks/useCrmLeads";
import { CrmTimelineTab } from "@/components/crm/CrmTimelineTab";
import { CrmBriefingTab } from "@/components/crm/CrmBriefingTab";
import { CrmQuotesTab } from "@/components/crm/CrmQuotesTab";
import { CrmConvertTab } from "@/components/crm/CrmConvertTab";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

export default function CrmLeadDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: lead, isLoading } = useCrmLead(id);

  if (isLoading) {
    return (
      <DashboardLayout>
        <div className="space-y-6">
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-[400px] w-full" />
        </div>
      </DashboardLayout>
    );
  }

  if (!lead) {
    return (
      <DashboardLayout>
        <div className="flex flex-col items-center justify-center py-12">
          <User className="h-12 w-12 text-muted-foreground mb-4" />
          <h2 className="text-xl font-semibold mb-2">Lead não encontrado</h2>
          <Button onClick={() => navigate("/crm")}><ArrowLeft className="h-4 w-4 mr-2" /> Voltar</Button>
        </div>
      </DashboardLayout>
    );
  }

  const stageInfo = CRM_STAGES.find(s => s.value === lead.stage);
  const formatCurrency = (val: number | null) => val ? new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(val) : null;
  const formatWhatsAppLink = (phone: string) => {
    const cleaned = phone.replace(/\D/g, "");
    const number = cleaned.startsWith("55") ? cleaned : `55${cleaned}`;
    return `https://wa.me/${number}`;
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center gap-4 flex-wrap">
          <Button variant="ghost" size="icon" onClick={() => navigate("/crm")}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div className="flex-1 min-w-0">
            <h1 className="text-2xl font-bold truncate">{lead.full_name}</h1>
            {lead.company_name && <p className="text-muted-foreground">{lead.company_name}</p>}
          </div>
          <Badge className={`${stageInfo?.color} text-white`}>{stageInfo?.label}</Badge>
          <Badge variant="outline">{ORIGIN_LABELS[lead.origin]}</Badge>
          {lead.related_brand_client_id && (
            <Button variant="outline" size="sm" onClick={() => navigate(`/brand-clients/${lead.related_brand_client_id}`)}>
              <ExternalLink className="h-4 w-4 mr-2" /> Abrir Cliente
            </Button>
          )}
        </div>

        <Tabs defaultValue="overview" className="space-y-6">
          <TabsList className="flex-wrap">
            <TabsTrigger value="overview">Visão Geral</TabsTrigger>
            <TabsTrigger value="timeline">Timeline</TabsTrigger>
            <TabsTrigger value="briefing">Briefing</TabsTrigger>
            <TabsTrigger value="quotes">Orçamentos</TabsTrigger>
            <TabsTrigger value="convert">Converter</TabsTrigger>
          </TabsList>

          {/* Overview */}
          <TabsContent value="overview" className="space-y-6">
            <div className="grid gap-6 md:grid-cols-2">
              <Card>
                <CardHeader><CardTitle className="text-lg">Dados do Lead</CardTitle></CardHeader>
                <CardContent className="space-y-3">
                  {lead.email && (
                    <div className="flex items-center gap-3">
                      <Mail className="h-4 w-4 text-muted-foreground" />
                      <a href={`mailto:${lead.email}`} className="text-sm hover:underline text-primary">{lead.email}</a>
                    </div>
                  )}
                  {lead.phone_whatsapp && (
                    <div className="flex items-center gap-3">
                      <Phone className="h-4 w-4 text-muted-foreground" />
                      <a href={formatWhatsAppLink(lead.phone_whatsapp)} target="_blank" rel="noopener noreferrer" className="text-sm hover:underline text-primary flex items-center gap-1">
                        {lead.phone_whatsapp} <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  )}
                  {lead.instagram_handle && (
                    <div className="flex items-center gap-3">
                      <Instagram className="h-4 w-4 text-muted-foreground" />
                      <a href={`https://instagram.com/${lead.instagram_handle.replace('@', '')}`} target="_blank" rel="noopener noreferrer" className="text-sm hover:underline text-primary">
                        @{lead.instagram_handle.replace('@', '')}
                      </a>
                    </div>
                  )}
                  {lead.interested_in && (
                    <div className="flex items-center gap-3">
                      <Tag className="h-4 w-4 text-muted-foreground" />
                      <span className="text-sm">{INTEREST_LABELS[lead.interested_in]}</span>
                    </div>
                  )}
                  {lead.assigned_to && (
                    <div className="flex items-center gap-3">
                      <User className="h-4 w-4 text-muted-foreground" />
                      <span className="text-sm">Responsável: {lead.assigned_to}</span>
                    </div>
                  )}
                  {lead.estimated_value_brl && (
                    <div className="flex items-center gap-3">
                      <DollarSign className="h-4 w-4 text-muted-foreground" />
                      <span className="text-sm font-semibold">{formatCurrency(lead.estimated_value_brl)}</span>
                    </div>
                  )}
                  {lead.notes && (
                    <div className="pt-2 border-t">
                      <p className="text-xs text-muted-foreground mb-1">Notas</p>
                      <p className="text-sm">{lead.notes}</p>
                    </div>
                  )}
                  {lead.tags && lead.tags.length > 0 && (
                    <div className="flex gap-1 flex-wrap pt-2">
                      {lead.tags.map(tag => <Badge key={tag} variant="secondary" className="text-xs">{tag}</Badge>)}
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader><CardTitle className="text-lg">Datas</CardTitle></CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex items-center gap-3">
                    <Calendar className="h-4 w-4 text-muted-foreground" />
                    <div>
                      <p className="text-xs text-muted-foreground">Criado em</p>
                      <p className="text-sm">{format(new Date(lead.created_at), "dd/MM/yyyy HH:mm", { locale: ptBR })}</p>
                    </div>
                  </div>
                  {lead.last_contact_at && (
                    <div className="flex items-center gap-3">
                      <Calendar className="h-4 w-4 text-muted-foreground" />
                      <div>
                        <p className="text-xs text-muted-foreground">Último contato</p>
                        <p className="text-sm">{format(new Date(lead.last_contact_at), "dd/MM/yyyy HH:mm", { locale: ptBR })}</p>
                      </div>
                    </div>
                  )}
                  {lead.next_followup_at && (
                    <div className="flex items-center gap-3">
                      <Calendar className="h-4 w-4 text-primary" />
                      <div>
                        <p className="text-xs text-muted-foreground">Próximo follow-up</p>
                        <p className="text-sm font-medium text-primary">{format(new Date(lead.next_followup_at), "dd/MM/yyyy", { locale: ptBR })}</p>
                      </div>
                    </div>
                  )}
                  {lead.stage_reason && (
                    <div className="pt-2 border-t">
                      <p className="text-xs text-muted-foreground mb-1">Motivo do status</p>
                      <p className="text-sm">{lead.stage_reason}</p>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="timeline">
            <CrmTimelineTab leadId={lead.id} />
          </TabsContent>

          <TabsContent value="briefing">
            <CrmBriefingTab
              brandClientId={lead.related_brand_client_id}
              leadId={lead.id}
              leadName={lead.full_name}
              leadEmail={lead.email}
              leadWhatsapp={lead.phone_whatsapp}
              leadCompany={lead.company_name}
            />
          </TabsContent>

          <TabsContent value="quotes">
            <CrmQuotesTab lead={lead} />
          </TabsContent>

          <TabsContent value="convert">
            <CrmConvertTab lead={lead} />
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
}
