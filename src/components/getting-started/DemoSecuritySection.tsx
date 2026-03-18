import { Shield, FlaskConical, Eye, AlertTriangle } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export function DemoSecuritySection() {
  const navigate = useNavigate();

  return (
    <div className="space-y-4">
      <h3 className="text-lg font-semibold">Modo Demo e Segurança</h3>

      <div className="grid sm:grid-cols-2 gap-4">
        {/* Modo Demo */}
        <Card className="border-amber-500/20">
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <FlaskConical className="h-4 w-4 text-amber-500" />
              Execução Desligada (Modo Demo)
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-muted-foreground">
            <p>
              Quando o <strong>Modo Teste</strong> está ativo (execução desligada):
            </p>
            <ul className="space-y-1.5">
              <li className="flex items-start gap-2">
                <span className="text-amber-500">•</span>
                Nenhum conteúdo é gerado automaticamente
              </li>
              <li className="flex items-start gap-2">
                <span className="text-amber-500">•</span>
                Nenhum post é publicado no Instagram
              </li>
              <li className="flex items-start gap-2">
                <span className="text-amber-500">•</span>
                Nenhum crédito de integração é consumido
              </li>
              <li className="flex items-start gap-2">
                <span className="text-amber-500">•</span>
                Você pode navegar, testar e configurar sem riscos
              </li>
            </ul>
            <p className="text-xs">
              O badge <Badge className="bg-amber-500/20 text-amber-600 border-amber-500/30 text-[10px] px-1.5 py-0">
                MODO TESTE
              </Badge> aparece no header quando ativo.
            </p>
            <Button variant="outline" size="sm" className="w-full" onClick={() => navigate("/automation")}>
              Configurar Automação
            </Button>
          </CardContent>
        </Card>

        {/* Módulos Simulados */}
        <Card className="border-blue-500/20">
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <Eye className="h-4 w-4 text-blue-500" />
              Módulos em Modo Simulado
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-muted-foreground">
            <p>Alguns módulos novos operam em <strong>modo simulado</strong>:</p>
            <ul className="space-y-1.5">
              <li className="flex items-start gap-2">
                <span className="text-blue-500">•</span>
                <strong>Vida do Influencer:</strong> agente, decisões e canais são simulações
              </li>
              <li className="flex items-start gap-2">
                <span className="text-blue-500">•</span>
                <strong>Métricas:</strong> followers, likes e engagement são simulados
              </li>
              <li className="flex items-start gap-2">
                <span className="text-blue-500">•</span>
                <strong>MercadoPago:</strong> pagamentos são mocked (nada é cobrado)
              </li>
            </ul>
            <div className="flex items-start gap-2 p-2.5 rounded-lg bg-blue-500/10 border border-blue-500/20">
              <Shield className="h-4 w-4 text-blue-500 shrink-0 mt-0.5" />
              <span className="text-xs">
                Nenhum módulo simulado afeta dados reais ou interage com sistemas externos.
              </span>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
