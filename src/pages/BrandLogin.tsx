import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Building2, Loader2, Eye, EyeOff, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useBrandAuth } from "@/contexts/BrandAuthContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { z } from "zod";

const loginSchema = z.object({
  email: z.string().email("Email inválido").max(255),
  password: z.string().min(6, "Senha deve ter pelo menos 6 caracteres").max(128),
});

export default function BrandLogin() {
  const navigate = useNavigate();
  const { signIn, user, isBrandViewer, isAdmin, isLoading: authLoading } = useBrandAuth();
  const { language } = useLanguage();
  const isPtBr = language === 'pt-BR';

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && user) {
      if (isAdmin) {
        navigate('/');
      } else if (isBrandViewer) {
        navigate('/brand-portal');
      }
    }
  }, [user, isAdmin, isBrandViewer, authLoading, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);

    try {
      // Validate input
      const validatedData = loginSchema.parse({ email, password });

      const { error: signInError } = await signIn(validatedData.email, validatedData.password);

      if (signInError) {
        if (signInError.message.includes('Invalid login credentials')) {
          setError(isPtBr ? "Email ou senha incorretos" : "Invalid email or password");
        } else {
          setError(signInError.message);
        }
      }
    } catch (err) {
      if (err instanceof z.ZodError) {
        setError(err.errors[0].message);
      } else {
        setError(isPtBr ? "Erro ao fazer login" : "Login error");
      }
    } finally {
      setIsLoading(false);
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-background to-muted flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="h-16 w-16 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto mb-4">
            <Building2 className="h-8 w-8 text-primary" />
          </div>
          <h1 className="text-2xl font-bold">
            {isPtBr ? "Portal da Marca" : "Brand Portal"}
          </h1>
          <p className="text-muted-foreground mt-2">
            {isPtBr 
              ? "Acesse suas campanhas e resultados" 
              : "Access your campaigns and results"}
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>{isPtBr ? "Entrar" : "Sign In"}</CardTitle>
            <CardDescription>
              {isPtBr 
                ? "Use as credenciais fornecidas pela sua agência" 
                : "Use the credentials provided by your agency"}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <Alert variant="destructive">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="marca@empresa.com"
                  disabled={isLoading}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="password">
                  {isPtBr ? "Senha" : "Password"}
                </Label>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    disabled={isLoading}
                    required
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="absolute right-0 top-0 h-full px-3"
                    onClick={() => setShowPassword(!showPassword)}
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4 text-muted-foreground" />
                    ) : (
                      <Eye className="h-4 w-4 text-muted-foreground" />
                    )}
                  </Button>
                </div>
              </div>

              <Button type="submit" className="w-full" disabled={isLoading}>
                {isLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    {isPtBr ? "Entrando..." : "Signing in..."}
                  </>
                ) : (
                  isPtBr ? "Entrar" : "Sign In"
                )}
              </Button>
            </form>
          </CardContent>
        </Card>

        <p className="text-center text-xs text-muted-foreground mt-6">
          {isPtBr 
            ? "Acesso restrito para marcas parceiras" 
            : "Restricted access for partner brands"}
        </p>
      </div>
    </div>
  );
}
