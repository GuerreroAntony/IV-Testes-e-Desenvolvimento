import {
  Download, ImageIcon, FileText, Receipt,
  Handshake, Palette, Sparkles, Eye, Clock,
  AlertTriangle, ChevronRight, ExternalLink
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";

interface GuideItemProps {
  icon: React.ElementType;
  title: string;
  steps: string[];
  isNew?: boolean;
}

function GuideItem({ icon: Icon, title, steps, isNew }: GuideItemProps) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base flex items-center gap-2">
          <Icon className="h-4 w-4 text-primary" />
          {title}
          {isNew && (
            <Badge className="bg-emerald-500/20 text-emerald-600 border-emerald-500/30 text-[10px] px-1.5 py-0">
              NOVO
            </Badge>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-0">
        <ol className="space-y-1.5 text-sm text-muted-foreground">
          {steps.map((step, i) => (
            <li key={i} className="flex items-start gap-2">
              <span className="font-mono text-xs text-primary mt-0.5 shrink-0">{i + 1}.</span>
              <span>{step}</span>
            </li>
          ))}
        </ol>
      </CardContent>
    </Card>
  );
}

export function ClientB2BSection() {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 mb-2">
        <Badge variant="outline" className="text-blue-500 border-blue-500/50">CLIENTE B2B</Badge>
        <h3 className="text-lg font-semibold">Como Usar o Portal (/client)</h3>
      </div>

      <p className="text-sm text-muted-foreground">
        O portal do cliente é acessado em <code className="bg-muted px-1.5 py-0.5 rounded text-xs">/client/login</code>.
        Cada cliente vê apenas seus influenciadores e conteúdos. Módulos aparecem conforme as feature flags ativadas pelo admin.
      </p>

      <div className="grid gap-3">
        <GuideItem
          icon={Eye}
          title="Conteúdos — Ver e Baixar"
          steps={[
            "Acesse a aba 'Conteúdos' no dashboard do cliente",
            "Filtre por tipo (Post, Story, Reel) ou status",
            "Clique em qualquer conteúdo para ver detalhes e baixar a imagem",
            "Conteúdos editoriais (orgânicos) aparecem aqui — campanhas ficam separadas",
          ]}
        />

        <GuideItem
          icon={ImageIcon}
          title="Campanhas"
          steps={[
            "Acesse a aba 'Campanhas' para ver campanhas internas e externas",
            "Campanhas internas: criadas pelo admin para a marca do cliente",
            "Campanhas externas: colaborações com outras marcas (se habilitado)",
            "Cada arte mostra o influenciador, legenda e imagem",
          ]}
        />

        <GuideItem
          icon={Handshake}
          title="Contrato"
          isNew
          steps={[
            "Aparece quando o admin gera um contrato para o cliente",
            "Se a flag de assinatura obrigatória estiver ativa, bloqueia novos módulos",
            "Preencha nome, email e marque o checkbox para assinar",
            "Após assinar, o portal libera acesso completo",
          ]}
        />

        <GuideItem
          icon={FileText}
          title="Briefing"
          isNew
          steps={[
            "Acesse pelo menu 'Briefing' no portal",
            "Responda as perguntas estruturadas sobre sua marca e necessidades",
            "Clique em 'Enviar' — o admin recebe e pode montar um orçamento",
          ]}
        />

        <GuideItem
          icon={Receipt}
          title="Orçamento"
          isNew
          steps={[
            "Quando o admin enviar um orçamento, ele aparece no menu 'Orçamento'",
            "Revise os itens de linha e o valor total em R$",
            "Aceite ou recuse o orçamento diretamente no portal",
          ]}
        />

        <GuideItem
          icon={Download}
          title="Banco de Imagens"
          isNew
          steps={[
            "Acesse pelo menu 'Banco de Imagens' (precisa de flag ativa)",
            "Faça upload de fotos e vídeos da marca com tags e descrições",
            "Use filtros e busca para encontrar assets",
            "Baixe qualquer arquivo a qualquer momento",
          ]}
        />

        <GuideItem
          icon={Palette}
          title="Brand Guide"
          isNew
          steps={[
            "Acesse pelo menu 'Brand Guide' (precisa de flag ativa)",
            "Suba um PDF ou cole texto com as diretrizes da marca",
            "O sistema mantém versões — apenas 1 fica ativa por vez",
            "O Brand Guide ativo é aplicado automaticamente na geração de conteúdo",
          ]}
        />

        <GuideItem
          icon={Sparkles}
          title="Agência"
          isNew
          steps={[
            "Acesse pelo menu 'Agência' (precisa de flag ativa)",
            "Descreva o criativo que você quer (texto + estilo visual)",
            "A IA gera imagem e legenda aplicando seu Brand Guide",
            "Resultado é salvo automaticamente no Banco de Imagens",
            "Cada geração consome 1 conteúdo do tipo 'campanha interna'",
          ]}
        />
      </div>

      <Separator />

      {/* Regras de Créditos */}
      <Card className="border-amber-500/20 bg-amber-500/5">
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center gap-2">
            <Clock className="h-4 w-4 text-amber-500" />
            Conteúdos e Limites por Plano
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm text-muted-foreground">
          <p>
            Cada influenciador tem um plano individual (Starter, Growth ou Pro) que define
            quantos conteúdos podem ser gerados por mês.
          </p>
          <div className="grid sm:grid-cols-3 gap-2">
            {[
              { plan: "Starter", posts: "12", stories: "12", videos: "10" },
              { plan: "Growth", posts: "20", stories: "20", videos: "20" },
              { plan: "Pro", posts: "30", stories: "30", videos: "30" },
            ].map((p) => (
              <div key={p.plan} className="p-2.5 rounded-lg border bg-background text-center">
                <p className="font-semibold text-foreground">{p.plan}</p>
                <p className="text-xs mt-1">{p.posts} posts · {p.stories} stories · {p.videos} vídeos</p>
              </div>
            ))}
          </div>
          <div className="flex items-start gap-2 p-3 rounded-lg bg-amber-500/10 border border-amber-500/20">
            <AlertTriangle className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" />
            <div className="text-xs">
              <p className="font-medium text-amber-600">O que acontece quando o saldo acaba?</p>
              <p>A geração automática para. Nenhum conteúdo novo é criado até o próximo ciclo ou upgrade de plano.</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
