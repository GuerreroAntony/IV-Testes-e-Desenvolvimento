import { useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { motion } from "framer-motion";
import { z } from "zod";
import { Eye, EyeOff, Loader2, Mail, Lock, User, ArrowLeft, Megaphone } from "lucide-react";
import heroImage from "@/assets/virtual-influencer-hero-v5.png";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useCreatorAuth } from "@/contexts/CreatorAuthContext";
import { LiveContentWall } from "@/components/ads/LiveContentWall";

// Validation schemas
const signInSchema = z.object({
  email: z.string().trim().email({ message: "Email inválido" }),
  password: z.string().min(6, { message: "Senha deve ter pelo menos 6 caracteres" }),
});

const signUpSchema = z.object({
  fullName: z.string().min(2, { message: "Nome deve ter pelo menos 2 caracteres" }),
  email: z.string().trim().email({ message: "Email inválido" }),
  password: z.string().min(6, { message: "Senha deve ter pelo menos 6 caracteres" }),
});

type AuthMode = "signin" | "signup";

export default function AdsAuth() {
  const navigate = useNavigate();
  const location = useLocation();
  const { signIn, signUp, isAuthenticated, isLoading: authLoading } = useCreatorAuth();

  // Get the return URL from query params
  const searchParams = new URLSearchParams(location.search);
  const returnTo = searchParams.get("returnTo");
  const hasReturnTo = !!returnTo;
  const finalReturnTo = returnTo || "/account";

  // Determine initial mode from URL path - only allow signup if coming from a wizard
  const isSignupRoute = location.pathname === "/ads/signup";
  const isMinhaContaRoute = location.pathname === "/minhaconta";
  
  // Only allow signup mode if user came from a wizard (has returnTo)
  const canSignUp = hasReturnTo;
  const [mode, setMode] = useState<AuthMode>(isSignupRoute && canSignUp ? "signup" : "signin");

  // Form state
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Redirect if already authenticated
  useEffect(() => {
    if (isAuthenticated && !authLoading) {
      navigate(finalReturnTo, { replace: true });
    }
  }, [isAuthenticated, authLoading, navigate, finalReturnTo]);

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const validation = signInSchema.safeParse({ email, password });

      if (!validation.success) {
        setError(validation.error.errors[0].message);
        setLoading(false);
        return;
      }

      const { error } = await signIn(email, password);

      if (error) {
        if (error.message.includes("Invalid login credentials")) {
          setError("Email ou senha incorretos");
        } else {
          setError(error.message);
        }
      } else {
        // Redirect demo users to their appropriate dashboards
        const normalizedEmail = email.trim().toLowerCase();
        if (normalizedEmail === "dogeram.demo@influencersvirtuais.com.br") {
          navigate("/advertiser", { replace: true });
        } else if (normalizedEmail === "platform.demo@influencersvirtuais.com.br") {
          navigate("/account", { replace: true });
        } else {
          navigate(finalReturnTo, { replace: true });
        }
      }
    } catch (err) {
      setError("Erro ao fazer login. Tente novamente.");
    } finally {
      setLoading(false);
    }
  };

  // Determine signup origin based on returnTo
  const getSignupOrigin = (): "influencer" | "campaign" | undefined => {
    if (!returnTo) return undefined;
    if (returnTo.includes("create-influencer")) return "influencer";
    if (returnTo.includes("campaign")) return "campaign";
    return undefined;
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const validation = signUpSchema.safeParse({ fullName, email, password });

      if (!validation.success) {
        setError(validation.error.errors[0].message);
        setLoading(false);
        return;
      }

      const signupOrigin = getSignupOrigin();
      const { error } = await signUp(email, password, fullName, signupOrigin);

      if (error) {
        if (error.message.includes("already registered")) {
          setError("Este email já está cadastrado. Faça login.");
        } else {
          setError(error.message);
        }
      } else {
        // After signup, redirect to the returnTo destination
        navigate(finalReturnTo, { replace: true });
      }
    } catch (err) {
      setError("Erro ao criar conta. Tente novamente.");
    } finally {
      setLoading(false);
    }
  };

  const switchMode = (newMode: AuthMode) => {
    if (newMode === "signup" && !canSignUp) return; // Block signup if no returnTo
    setMode(newMode);
    setError("");
    // Update URL to match mode (preserve minhaconta route when switching)
    const basePath = isMinhaContaRoute ? "/minhaconta" : (newMode === "signup" ? "/ads/signup" : "/ads/login");
    const queryString = hasReturnTo ? `?returnTo=${encodeURIComponent(returnTo!)}` : "";
    navigate(`${basePath}${queryString}`, { replace: true });
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <>
      <Helmet>
        <title>{mode === "signin" ? "Entrar" : "Criar Conta"} | Influenciadores Virtuais</title>
      </Helmet>

      <div className="min-h-screen bg-background flex flex-col relative overflow-hidden">
        {/* Live Content Wall Background */}
        <LiveContentWall />
        
        {/* Dark gradient overlay for readability */}
        <div className="absolute inset-0 z-10 pointer-events-none bg-gradient-to-b from-background/90 via-background/70 to-background" />

        <div className="relative z-20 flex-1 flex flex-col items-center justify-center p-4">
          {/* Back to /ads button */}
          <div className="w-full max-w-md mb-4">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate("/ads")}
              className="text-muted-foreground hover:text-foreground"
            >
              <ArrowLeft className="h-4 w-4 mr-2" />
              Voltar
            </Button>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="w-full max-w-md"
          >
            <Card className="border-border/50 shadow-lg bg-card/95 backdrop-blur-sm">
              <CardHeader className="text-center space-y-2 pb-4">
                <div className="w-20 h-20 rounded-full overflow-hidden mx-auto mb-2">
                  <img src={heroImage} alt="Influenciador Virtual" className="w-full h-full object-cover" />
                </div>
                <CardTitle className="text-2xl font-bold">
                  {mode === "signin" ? "Entrar na sua conta" : "Criar sua conta"}
                </CardTitle>
                <CardDescription>
                  {mode === "signin" 
                    ? "Acesse sua conta para continuar" 
                    : "Crie uma conta gratuita para começar"}
                </CardDescription>
              </CardHeader>

              <CardContent>
                {mode === "signin" ? (
                  <form onSubmit={handleSignIn} className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="signin-email">Email</Label>
                      <div className="relative">
                        <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input
                          id="signin-email"
                          type="email"
                          placeholder="seu@email.com"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          disabled={loading}
                          className="pl-10"
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="signin-password">Senha</Label>
                      <div className="relative">
                        <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input
                          id="signin-password"
                          type={showPassword ? "text" : "password"}
                          placeholder="••••••••"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          disabled={loading}
                          className="pl-10 pr-10"
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="absolute right-1 top-1/2 -translate-y-1/2 h-7 w-7"
                          onClick={() => setShowPassword(!showPassword)}
                        >
                          {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </Button>
                      </div>
                    </div>

                    {error && (
                      <Alert variant="destructive">
                        <AlertDescription>{error}</AlertDescription>
                      </Alert>
                    )}

                    <Button
                      type="submit"
                      className="w-full"
                      disabled={loading || !email || !password}
                    >
                      {loading ? (
                        <>
                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                          Entrando...
                        </>
                      ) : (
                        "Entrar"
                      )}
                    </Button>
                  </form>
                ) : (
                  <form onSubmit={handleSignUp} className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="signup-name">Nome completo</Label>
                      <div className="relative">
                        <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input
                          id="signup-name"
                          type="text"
                          placeholder="Seu nome"
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          disabled={loading}
                          className="pl-10"
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="signup-email">Email</Label>
                      <div className="relative">
                        <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input
                          id="signup-email"
                          type="email"
                          placeholder="seu@email.com"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          disabled={loading}
                          className="pl-10"
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="signup-password">Senha</Label>
                      <div className="relative">
                        <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input
                          id="signup-password"
                          type={showPassword ? "text" : "password"}
                          placeholder="Mínimo 6 caracteres"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          disabled={loading}
                          className="pl-10 pr-10"
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="absolute right-1 top-1/2 -translate-y-1/2 h-7 w-7"
                          onClick={() => setShowPassword(!showPassword)}
                        >
                          {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </Button>
                      </div>
                    </div>

                    {error && (
                      <Alert variant="destructive">
                        <AlertDescription>{error}</AlertDescription>
                      </Alert>
                    )}

                    <Button
                      type="submit"
                      className="w-full"
                      disabled={loading || !fullName || !email || !password}
                    >
                      {loading ? (
                        <>
                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                          Criando conta...
                        </>
                      ) : (
                        "Criar conta"
                      )}
                    </Button>
                  </form>
                )}

                {/* Toggle between sign in and sign up - only show if user came from wizard */}
                {mode === "signup" && (
                  <div className="mt-6 text-center text-sm">
                    <p className="text-muted-foreground">
                      Já tem uma conta?{" "}
                      <button
                        type="button"
                        onClick={() => switchMode("signin")}
                        className="text-primary hover:underline font-medium"
                      >
                        Fazer login
                      </button>
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          </motion.div>
        </div>
      </div>
    </>
  );
}
