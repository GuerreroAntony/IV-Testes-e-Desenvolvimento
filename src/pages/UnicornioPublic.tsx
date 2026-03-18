import { useState, useEffect, useCallback } from "react";
import { Helmet } from "react-helmet-async";
import { UnicornHero } from "@/components/unicorn/UnicornHero";
import { UnicornProblem } from "@/components/unicorn/UnicornProblem";
import { UnicornSolution } from "@/components/unicorn/UnicornSolution";
import { UnicornLifecycle } from "@/components/unicorn/UnicornLifecycle";
import { UnicornAgency } from "@/components/unicorn/UnicornAgency";
import { UnicornCommerce } from "@/components/unicorn/UnicornCommerce";
import { UnicornControl } from "@/components/unicorn/UnicornControl";
import { UnicornMarket } from "@/components/unicorn/UnicornMarket";
import { UnicornTiming } from "@/components/unicorn/UnicornTiming";
import { UnicornVision } from "@/components/unicorn/UnicornVision";
import { UnicornFooter } from "@/components/unicorn/UnicornFooter";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Lock, LogOut, ShieldAlert } from "lucide-react";

const PASS = "Unicornio2027";
const SESSION_TIMEOUT_MS = 10 * 60 * 1000; // 10 minutes

export default function UnicornioPublic() {
  const [unlocked, setUnlocked] = useState(false);
  const [password, setPassword] = useState("");
  const [error, setError] = useState(false);

  const handleLogout = useCallback(() => {
    setUnlocked(false);
    setPassword("");
  }, []);

  // Auto-logout after 10 minutes
  useEffect(() => {
    if (!unlocked) return;
    const timer = setTimeout(handleLogout, SESSION_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [unlocked, handleLogout]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (password === PASS) {
      setUnlocked(true);
    } else {
      setError(true);
    }
  };

  if (!unlocked) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Helmet>
          <title>Unicórnio — Acesso Restrito</title>
        </Helmet>
        <form onSubmit={handleSubmit} className="w-full max-w-sm space-y-4 text-center">
          <div className="mx-auto h-14 w-14 rounded-2xl bg-primary/10 flex items-center justify-center">
            <Lock className="h-7 w-7 text-primary" />
          </div>
          <h1 className="text-2xl font-bold text-foreground">Acesso Restrito</h1>
          <p className="text-sm text-muted-foreground">Digite a senha para acessar este conteúdo.</p>
          <Input
            type="password"
            placeholder="Senha"
            value={password}
            onChange={(e) => { setPassword(e.target.value); setError(false); }}
            className={error ? "border-destructive" : ""}
            autoFocus
          />
          {error && <p className="text-sm text-destructive">Senha incorreta.</p>}
          <Button type="submit" className="w-full">Entrar</Button>
        </form>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Helmet>
        <title>Unicórnio — Influencer OS</title>
        <meta name="description" content="A primeira infraestrutura de vida digital para influenciadores virtuais." />
      </Helmet>

      {/* Top bar with logout */}
      <div className="sticky top-0 z-50 bg-background/80 backdrop-blur border-b border-border">
        <div className="max-w-5xl mx-auto flex items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <ShieldAlert className="h-4 w-4 text-destructive" />
            <span>Documento confidencial — divulgação não autorizada constitui quebra de sigilo.</span>
          </div>
          <Button variant="ghost" size="sm" onClick={handleLogout} className="gap-1.5 text-muted-foreground">
            <LogOut className="h-4 w-4" />
            Sair
          </Button>
        </div>
      </div>

      <div id="unicorn-pdf-content" className="max-w-5xl mx-auto space-y-24 py-12 px-4 pb-20">
        <UnicornHero />
        <UnicornProblem />
        <UnicornSolution />
        <UnicornLifecycle />
        <UnicornAgency />
        <UnicornCommerce />
        <UnicornControl />
        <UnicornMarket />
        <UnicornTiming />
        <UnicornVision />
        <UnicornFooter />
      </div>

      {/* Bottom disclaimer */}
      <div className="border-t border-border bg-muted/50 py-4 px-4">
        <p className="max-w-5xl mx-auto text-xs text-muted-foreground text-center leading-relaxed">
          <ShieldAlert className="inline h-3.5 w-3.5 mr-1 -mt-0.5 text-destructive" />
          As informações contidas neste documento são <strong>confidenciais e protegidas por lei</strong>. 
          A divulgação, reprodução ou compartilhamento sem autorização prévia e expressa será tratada como <strong>quebra de sigilo</strong>, 
          sujeita às medidas legais cabíveis.
        </p>
      </div>
    </div>
  );
}
