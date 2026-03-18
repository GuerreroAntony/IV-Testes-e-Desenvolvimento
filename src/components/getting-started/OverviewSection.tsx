import { Lightbulb, CheckCircle, BookOpen } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export function OverviewSection() {
  return (
    <div className="space-y-6">
      {/* O que é */}
      <Card className="border-primary/20 bg-gradient-to-br from-primary/5 to-transparent">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-xl">
            <Lightbulb className="h-5 w-5 text-primary" />
            O que é o Influencer OS?
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <ul className="space-y-2 text-sm text-muted-foreground">
            <li className="flex items-start gap-2">
              <CheckCircle className="h-4 w-4 text-green-500 mt-0.5 shrink-0" />
              <span>Plataforma que cria e opera <strong>Influenciadores Virtuais</strong> autônomos com IA</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle className="h-4 w-4 text-green-500 mt-0.5 shrink-0" />
              <span>Cada influenciador tem persona, identidade visual, voz e rotina de conteúdo próprios</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle className="h-4 w-4 text-green-500 mt-0.5 shrink-0" />
              <span>Suporta <strong>clientes B2B</strong> (marcas com planos mensais) e <strong>campanhas B2C</strong> (anunciantes avulsos)</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle className="h-4 w-4 text-green-500 mt-0.5 shrink-0" />
              <span>Geração de imagens, textos, vídeos e stories — tudo via IA</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle className="h-4 w-4 text-green-500 mt-0.5 shrink-0" />
              <span>Módulos de Agência, Contratos, Briefings, Brand Guide e Vida do Influencer</span>
            </li>
          </ul>
        </CardContent>
      </Card>

      {/* Organização da Plataforma */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <BookOpen className="h-5 w-5 text-primary" />
            Como a plataforma se organiza
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {[
              { label: "Influencers", desc: "Criar, configurar persona, identidade visual e voz" },
              { label: "Conteúdo", desc: "Fábrica de Conteúdo, Visual Factory, Calendário" },
              { label: "Clientes B2B", desc: "Marcas, planos, contratos, briefings, agência" },
              { label: "Campanhas", desc: "Internas (B2B), externas (B2C) e artes de campanha" },
              { label: "Automação", desc: "Execução, modo demo, scheduler, publisher" },
              { label: "Financeiro", desc: "Planos, carteira, créditos, métricas de receita" },
            ].map((item) => (
              <div key={item.label} className="p-3 rounded-lg border bg-muted/30">
                <p className="font-medium text-sm">{item.label}</p>
                <p className="text-xs text-muted-foreground mt-1">{item.desc}</p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Glossário */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Glossário Rápido</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid sm:grid-cols-2 gap-x-6 gap-y-3 text-sm">
            {[
              {
                term: "Influencer Virtual",
                def: "Personagem digital com persona, rosto e conteúdo gerados por IA.",
              },
              {
                term: "Gêmeo Digital",
                def: "Hoje segue o mesmo fluxo do influencer virtual. No futuro, será uma réplica digital de uma pessoa real.",
              },
              {
                term: "Brand Client (B2B)",
                def: "Marca contratante com plano mensal, influenciadores dedicados e portal próprio.",
              },
              {
                term: "Criador",
                def: "Usuário que cria influenciadores próprios ou campanhas pelo portal /account.",
              },
              {
                term: "Campanha Interna",
                def: "Conteúdo da própria marca do cliente. Consome créditos do plano.",
              },
              {
                term: "Campanha B2C",
                def: "Anúncio de terceiros nos influenciadores. Pagamento avulso por créditos.",
              },
              {
                term: "Conteúdo Editorial",
                def: "Posts orgânicos do dia a dia do influenciador (sem campanha associada).",
              },
              {
                term: "Conteúdo de Campanha",
                def: "Artes geradas para campanhas internas ou externas.",
              },
              {
                term: "Feature Flags",
                def: "Botões liga/desliga para módulos novos. Ativados por cliente no painel admin.",
              },
              {
                term: "Modo Demo",
                def: "Execução desligada. Nada publica, nada gera automaticamente. Seguro para testes.",
              },
            ].map((item) => (
              <div key={item.term} className="flex flex-col py-1.5 border-b border-border/50 last:border-0">
                <span className="font-medium">{item.term}</span>
                <span className="text-muted-foreground text-xs">{item.def}</span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
