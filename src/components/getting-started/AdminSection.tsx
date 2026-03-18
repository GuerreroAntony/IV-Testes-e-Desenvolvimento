import {
  Users, Building2, FileText, Briefcase, ImageIcon,
  Palette, Wand2, Brain, ChevronRight, ExternalLink,
  ClipboardList, Receipt, Handshake, BookImage, Sparkles,
  Bot, ListChecks, ToggleRight
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";

interface ChecklistItemProps {
  label: string;
  description?: string;
  route?: string;
  tag?: "novo" | "flag";
}

function ChecklistItem({ label, description, route, tag }: ChecklistItemProps) {
  const navigate = useNavigate();
  return (
    <div className="flex items-start gap-3 py-2 border-b border-border/30 last:border-0">
      <div className="h-5 w-5 rounded border border-muted-foreground/30 shrink-0 mt-0.5" />
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-sm font-medium">{label}</span>
          {tag === "novo" && (
            <Badge className="bg-emerald-500/20 text-emerald-600 border-emerald-500/30 text-[10px] px-1.5 py-0">
              NOVO
            </Badge>
          )}
          {tag === "flag" && (
            <Badge className="bg-amber-500/20 text-amber-600 border-amber-500/30 text-[10px] px-1.5 py-0">
              FLAG
            </Badge>
          )}
        </div>
        {description && (
          <p className="text-xs text-muted-foreground mt-0.5">{description}</p>
        )}
      </div>
      {route && (
        <Button variant="ghost" size="sm" className="shrink-0 h-7 text-xs gap-1" onClick={() => navigate(route)}>
          Abrir <ExternalLink className="h-3 w-3" />
        </Button>
      )}
    </div>
  );
}

interface AdminBlockProps {
  icon: React.ElementType;
  title: string;
  description: string;
  children: React.ReactNode;
  defaultOpen?: boolean;
}

function AdminBlock({ icon: Icon, title, description, children, defaultOpen = false }: AdminBlockProps) {
  return (
    <Collapsible defaultOpen={defaultOpen}>
      <Card>
        <CollapsibleTrigger asChild>
          <CardHeader className="cursor-pointer hover:bg-muted/30 transition-colors">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
                <Icon className="h-5 w-5 text-primary" />
              </div>
              <div className="flex-1">
                <CardTitle className="text-base">{title}</CardTitle>
                <CardDescription className="text-xs mt-0.5">{description}</CardDescription>
              </div>
              <ChevronRight className="h-4 w-4 text-muted-foreground transition-transform [[data-state=open]_&]:rotate-90" />
            </div>
          </CardHeader>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <CardContent className="pt-0">{children}</CardContent>
        </CollapsibleContent>
      </Card>
    </Collapsible>
  );
}

export function AdminSection() {
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 mb-2">
        <Badge variant="outline" className="text-blue-500 border-blue-500/50">ADMIN</Badge>
        <h3 className="text-lg font-semibold">Operação Interna — Checklist</h3>
      </div>

      <AdminBlock
        icon={Users}
        title="Usuários"
        description="Criar, editar e remover usuários da plataforma"
        defaultOpen
      >
        <ChecklistItem label="Acessar painel de usuários" route="/users" />
        <ChecklistItem label="Criar novo usuário (Admin, Creator ou Advertiser)" route="/users" />
        <ChecklistItem label="Atribuir ou alterar roles" />
        <ChecklistItem label="Deletar usuário (reassignar ou remover dados)" />
      </AdminBlock>

      <AdminBlock
        icon={Building2}
        title="Clientes B2B (Brand Clients)"
        description="Cadastrar marcas, definir planos e gerenciar influenciadores"
      >
        <ChecklistItem label="Cadastrar novo cliente B2B" route="/brand-clients/new" />
        <ChecklistItem label="Definir plano (Starter / Growth / Pro)" route="/brand-clients" />
        <ChecklistItem label="Vincular influenciadores ao cliente" />
        <ChecklistItem label="Configurar feature flags por cliente" tag="flag" />
        <ChecklistItem label="Verificar saldos de conteúdo do ciclo" route="/brand-clients" />
      </AdminBlock>

      <AdminBlock
        icon={Handshake}
        title="Contratação B2B"
        description="Pacotes, contratos e gate de assinatura"
        
      >
        <ChecklistItem label="Definir pacote contratado (plano + extras)" tag="novo" />
        <ChecklistItem label="Gerar contrato a partir de template Markdown" route="/clients-contracts" tag="novo" />
        <ChecklistItem label="Enviar contrato para assinatura do cliente" tag="novo" />
        <ChecklistItem label="Ativar gate de assinatura obrigatória (flag)" tag="flag" />
        <ChecklistItem
          label="Verificar contratos assinados"
          route="/clients-contracts"
          tag="novo"
        />
      </AdminBlock>

      <AdminBlock
        icon={ClipboardList}
        title="Briefing e Orçamento"
        description="Receber briefs de clientes e montar orçamentos"
      >
        <ChecklistItem label="Revisar briefs submetidos pelo cliente" tag="novo" />
        <ChecklistItem label="Montar orçamento com line items e valor em BRL" tag="novo" />
        <ChecklistItem label="Enviar orçamento para o cliente aceitar/recusar" tag="novo" />
      </AdminBlock>

      <AdminBlock
        icon={BookImage}
        title="Banco de Imagens e Brand Guide"
        description="Ativar repositórios de assets e regras de marca"
      >
        <ChecklistItem label="Ativar feature flag 'feature_creative_bank' por cliente" tag="flag" />
        <ChecklistItem label="Ativar feature flag 'feature_brand_guide' por cliente" tag="flag" />
        <ChecklistItem label="Orientar cliente a subir assets no Banco de Imagens" tag="novo" />
        <ChecklistItem label="Ativar Brand Guide v1 (PDF ou texto)" tag="novo" />
        <ChecklistItem label="Garantir que só 1 versão do Brand Guide esteja ativa por vez" />
      </AdminBlock>

      <AdminBlock
        icon={Sparkles}
        title="Agência"
        description="Gerar criativos com IA aplicando regras do Brand Guide"
      >
        <ChecklistItem label="Ativar feature flag 'feature_agency_module' por cliente" tag="flag" />
        <ChecklistItem
          label="Quando habilitar?"
          description="Após Brand Guide ativo e Banco de Imagens configurado."
          tag="novo"
        />
        <ChecklistItem
          label="Gerar criativo (texto + imagem via IA)"
          description="Consome 1 crédito 'internal_asset'. Resultado vai para o Banco de Imagens."
          tag="novo"
        />
      </AdminBlock>

      <AdminBlock
        icon={Bot}
        title="Vida do Influencer"
        description="Simulação de agente, tarefas diárias e decisões"
      >
        <ChecklistItem label="Ativar feature flag 'feature_influencer_life' por cliente" tag="flag" />
        <ChecklistItem
          label="Modo simulado"
          description="Tudo é demonstração. Nada publica ou interage de verdade."
          route="/influencer-life"
          tag="novo"
        />
        <ChecklistItem
          label="Criar tarefas diárias para o influenciador"
          description="Geradas manualmente ou via IA com base na autonomia configurada."
          tag="novo"
        />
        <ChecklistItem
          label="Simular decisão"
          description="O agente analisa a tarefa e decide: aprovar, recusar ou escalar."
          tag="novo"
        />
        <ChecklistItem
          label="Canais simulados"
          description="Inbox de DMs e comentários para testar respostas do agente."
          tag="novo"
        />
        <ChecklistItem
          label="Regra: free vs assigned"
          description="No modo 'assigned', o Brand Guide ativo da marca é obrigatório para todas as decisões."
          tag="novo"
        />
      </AdminBlock>

      <AdminBlock
        icon={ToggleRight}
        title="Feature Flags Globais"
        description="Liga/desliga módulos no painel de configurações"
      >
        <ChecklistItem label="Agents (simulação de agentes)" route="/settings" tag="flag" />
        <ChecklistItem label="Simulation (métricas simuladas)" route="/settings" tag="flag" />
        <ChecklistItem label="Channels (inbox simulado)" route="/settings" tag="flag" />
        <ChecklistItem
          label="Cada cliente B2B tem flags independentes"
          description="feature_agency_module, feature_brand_guide, feature_creative_bank, feature_briefs, feature_contracts, feature_influencer_life"
        />
      </AdminBlock>
    </div>
  );
}
