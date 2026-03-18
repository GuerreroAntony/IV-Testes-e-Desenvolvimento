import { useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { Loader2, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import { useAuthGate } from "@/contexts/AuthGateContext";
import { LogoFull } from "@/components/brand/Logo";
import { useLanguage } from "@/contexts/LanguageContext";
import { Label } from "@/components/ui/label";

const Login = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const { login } = useAuthGate();
  const navigate = useNavigate();
  const location = useLocation();
  const { t } = useLanguage();

  // Get the original path user was trying to access
  const from = (location.state as { from?: string })?.from || "/dashboard";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!email.trim()) {
      setError("Por favor, insira seu email");
      return;
    }

    setIsLoading(true);

    const result = await login(password, email);

    if (result.success) {
      navigate(from, { replace: true });
    } else {
      setError(result.error || t("login.invalid_password"));
      setPassword("");
    }

    setIsLoading(false);
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      {/* Subtle glow effect in background */}
      <div 
        className="fixed inset-0 opacity-30 pointer-events-none"
        style={{
          background: 'radial-gradient(ellipse at center, hsl(160 84% 39% / 0.08) 0%, transparent 60%)'
        }}
      />

      <Card className="w-full max-w-sm border-border/50 shadow-lg animate-fade-in">
        <CardHeader className="text-center space-y-4 pb-4">
          <div className="flex justify-center">
            <LogoFull size="lg" />
          </div>
          <CardDescription className="text-muted-foreground text-sm">
            {t("login.access_required")}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email" className="text-sm text-muted-foreground">
                Email
              </Label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  id="email"
                  type="email"
                  placeholder="seu@email.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={isLoading}
                  autoFocus
                  autoComplete="username"
                  className="pl-10"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="password" className="text-sm text-muted-foreground">
                Senha
              </Label>
              <Input
                id="password"
                type="password"
                placeholder={t("login.enter_password")}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={isLoading}
                autoComplete="current-password"
              />
            </div>
            {error && (
              <p className="text-sm text-destructive text-center animate-fade-in">
                {error}
              </p>
            )}
            <Button 
              type="submit" 
              className="w-full" 
              disabled={isLoading || !password || !email}
            >
              {isLoading ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  {t("login.verifying")}
                </>
              ) : (
                t("login.enter")
              )}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
};

export default Login;
