import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { LogoCompact } from "@/components/brand/Logo";
import { LogOut, Home } from "lucide-react";
import { useBrandClientAuth } from "@/contexts/BrandClientAuthContext";

/**
 * Header padrão do Portal do Cliente.
 * Logo clicável volta para /client. Botão Sair à direita.
 * Usado em TODAS as páginas /client/*.
 */
export function ClientPortalHeader() {
  const navigate = useNavigate();
  const { brandClient, signOut } = useBrandClientAuth();

  const handleSignOut = async () => {
    await signOut();
    navigate("/client/login");
  };

  return (
    <header className="border-b bg-card sticky top-0 z-50">
        <div className="container max-w-6xl mx-auto px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => navigate("/client")}
            className="flex items-center hover:opacity-80 transition-opacity focus:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-lg"
            aria-label="Voltar ao painel"
          >
            {brandClient?.logo_url ? (
              <img
                src={brandClient.logo_url}
                alt={brandClient?.name || "Logo"}
                className="h-9 w-9 object-contain rounded-lg border bg-white p-0.5"
              />
            ) : (
              <LogoCompact size="sm" />
            )}
          </button>

          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate("/client")}
            className="text-muted-foreground"
          >
            <Home className="h-4 w-4 mr-1.5" />
            Home
          </Button>
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden sm:block text-right">
            <p className="font-semibold text-sm leading-tight">{brandClient?.name}</p>
            <p className="text-xs text-muted-foreground">{brandClient?.contact_email}</p>
          </div>
          <Button variant="ghost" size="sm" onClick={handleSignOut}>
            <LogOut className="h-4 w-4 mr-2" />
            Sair
          </Button>
        </div>
      </div>
    </header>
  );
}
