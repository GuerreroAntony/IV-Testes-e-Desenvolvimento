import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Loader2, CheckCircle, XCircle } from "lucide-react";

export default function OAuthCallback() {
  const [searchParams] = useSearchParams();
  const [status, setStatus] = useState<"loading" | "success" | "error">("loading");
  const [message, setMessage] = useState("Processando autenticação...");

  useEffect(() => {
    const processCallback = async () => {
      // Check for success from edge function redirect
      const success = searchParams.get("success");
      const state = searchParams.get("state");
      
      // Check for direct OAuth flow (code + state)
      const code = searchParams.get("code");
      
      // Check for error from redirect
      const error = searchParams.get("error");
      const errorDescription = searchParams.get("error_description");

      console.log("[OAuthCallback] Params:", {
        success,
        state,
        code: code ? "present" : "missing",
        error,
        errorDescription
      });

      // Case 1: Already processed by edge function (redirected with success=true)
      if (success === "true") {
        console.log("[OAuthCallback] Success redirect from edge function");
        setStatus("success");
        setMessage("Instagram conectado com sucesso!");
        notifyOpener("success", null, state);
        return;
      }

      // Case 2: Error from redirect
      if (error) {
        console.log("[OAuthCallback] Error redirect:", error, errorDescription);
        setStatus("error");
        setMessage(errorDescription || error);
        notifyOpener("error", errorDescription || error, state);
        return;
      }

      // Case 3: Direct OAuth callback with code (needs processing)
      if (code && state) {
        console.log("[OAuthCallback] Processing OAuth code via edge function");
        try {
          const { data, error: fnError } = await supabase.functions.invoke(
            "instagram-oauth-callback",
            {
              body: { code, state },
            }
          );

          console.log("[OAuthCallback] Edge function response:", data, fnError);

          if (fnError) throw fnError;

          if (data?.success) {
            setStatus("success");
            setMessage("Instagram conectado com sucesso!");
            notifyOpener("success", null, state);
          } else {
            throw new Error(data?.error || "Falha ao conectar Instagram");
          }
        } catch (err) {
          console.error("[OAuthCallback] Error:", err);
          setStatus("error");
          setMessage(err instanceof Error ? err.message : "Erro desconhecido");
          notifyOpener("error", err instanceof Error ? err.message : "Unknown error", state);
        }
        return;
      }

      // Case 4: No valid parameters
      console.log("[OAuthCallback] No valid parameters found");
      setStatus("error");
      setMessage("Parâmetros OAuth ausentes");
      notifyOpener("error", "Missing OAuth parameters", null);
    };

    processCallback();
  }, [searchParams]);

  const notifyOpener = (type: "success" | "error", error: string | null, state: string | null) => {
    // Extract influencer ID from state if available
    const influencerId = state?.split(":")[0] || null;
    
    if (window.opener) {
      console.log("[OAuthCallback] Notifying opener window:", type, influencerId);
      window.opener.postMessage(
        {
          type: type === "success" ? "instagram-oauth-success" : "instagram-oauth-error",
          error,
          influencerId,
        },
        "*"
      );
      // Close popup after a short delay
      setTimeout(() => window.close(), 2000);
    } else {
      console.log("[OAuthCallback] No opener window, user should close manually");
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <div className="text-center p-8 max-w-md">
        {status === "loading" && (
          <>
            <Loader2 className="h-12 w-12 animate-spin text-primary mx-auto mb-4" />
            <p className="text-lg text-muted-foreground">{message}</p>
          </>
        )}
        {status === "success" && (
          <>
            <CheckCircle className="h-12 w-12 text-green-500 mx-auto mb-4" />
            <p className="text-lg text-green-600 font-medium">{message}</p>
            <p className="text-sm text-muted-foreground mt-2">
              Esta janela fechará automaticamente...
            </p>
          </>
        )}
        {status === "error" && (
          <>
            <XCircle className="h-12 w-12 text-destructive mx-auto mb-4" />
            <p className="text-lg text-destructive font-medium">Erro na conexão</p>
            <p className="text-sm text-muted-foreground mt-2">{message}</p>
            <button
              onClick={() => window.close()}
              className="mt-4 text-sm text-primary underline"
            >
              Fechar janela
            </button>
          </>
        )}
      </div>
    </div>
  );
}
