import {
  User, ImageIcon, Download, Mic, Video,
  Wallet, AlertTriangle, ExternalLink
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

interface CreatorGuideProps {
  icon: React.ElementType;
  title: string;
  items: string[];
  route?: string;
  warning?: string;
}

function CreatorGuide({ icon: Icon, title, items, route, warning }: CreatorGuideProps) {
  const navigate = useNavigate();
  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-start gap-3">
          <div className="h-9 w-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
            <Icon className="h-4 w-4 text-primary" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1.5">
              <h4 className="font-medium text-sm">{title}</h4>
              {route && (
                <Button variant="ghost" size="sm" className="h-6 text-xs gap-1 px-2" onClick={() => navigate(route)}>
                  Abrir <ExternalLink className="h-3 w-3" />
                </Button>
              )}
            </div>
            <ul className="space-y-1">
              {items.map((item, i) => (
                <li key={i} className="text-xs text-muted-foreground flex items-start gap-1.5">
                  <span className="text-primary mt-0.5">•</span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            {warning && (
              <div className="flex items-start gap-1.5 mt-2 p-2 rounded bg-amber-500/10 border border-amber-500/20">
                <AlertTriangle className="h-3.5 w-3.5 text-amber-500 shrink-0 mt-0.5" />
                <span className="text-xs text-amber-600">{warning}</span>
              </div>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export function CreatorSection() {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 mb-2">
        <Badge variant="outline" className="text-purple-500 border-purple-500/50">CRIADOR</Badge>
        <h3 className="text-lg font-semibold">Como Usar o Portal (/account)</h3>
      </div>

      <p className="text-sm text-muted-foreground">
        Criadores acessam pelo <code className="bg-muted px-1.5 py-0.5 rounded text-xs">/minhaconta</code>.
        Após login, o portal mostra influenciadores próprios, conteúdos e carteira.
      </p>

      <div className="grid gap-3">
        <CreatorGuide
          icon={User}
          title="Meus Influenciadores"
          route="/account"
          items={[
            "Ver lista de influenciadores vinculados à sua conta",
            "Clicar em um influenciador para ver conteúdos, persona e métricas",
            "Criar novo influenciador pelo wizard (nome, nicho, IA gera o resto)",
          ]}
        />

        <CreatorGuide
          icon={ImageIcon}
          title="Conteúdos — Ver e Baixar"
          items={[
            "Na página do influenciador, veja todos os conteúdos gerados",
            "Filtre por tipo (Post, Story, Reel) e status",
            "Baixe imagens e legendas para postar manualmente",
            "Quando não há Instagram Publisher conectado, o fluxo é manual",
          ]}
        />

        <CreatorGuide
          icon={Download}
          title="Postar Manualmente"
          items={[
            "Baixe a imagem do conteúdo aprovado",
            "Copie a legenda gerada pela IA",
            "Poste no Instagram (ou outra rede) pelo celular",
            "Atualize o status para 'Publicado' se necessário",
          ]}
        />

        <CreatorGuide
          icon={Mic}
          title="Voz e Vídeo (Video Engine)"
          items={[
            "Clone a voz do influenciador via ElevenLabs (na aba de perfil)",
            "Gere vídeos curtos com HeyGen ou Runway",
            "Combine áudio + vídeo para Reels com narração",
          ]}
          warning="Integração frágil. Dependente de APIs externas (HeyGen, ElevenLabs, Runway) que podem falhar ou ficar sem créditos."
        />

        <CreatorGuide
          icon={Wallet}
          title="Carteira e Ganhos"
          route="/account"
          items={[
            "Veja saldo de créditos para campanhas B2C",
            "Acompanhe receita de campanhas (quando houver revenue share)",
            "Histórico de transações e bônus",
          ]}
        />
      </div>
    </div>
  );
}
