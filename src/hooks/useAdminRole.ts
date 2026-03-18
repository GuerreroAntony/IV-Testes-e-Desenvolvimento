import { useAuthGate, AdminRole } from "@/contexts/AuthGateContext";

// Routes accessible to sales role
const SALES_ALLOWED_ROUTES = new Set([
  "/dashboard",        // Influenciadores (read-only)
  "/persona-engine",   // Motor de Persona (read-only)
  "/content-factory",  // Fábrica de Conteúdo (read-only)
  "/unicornio",        // Unicórnio (read-only)
  "/brand-clients",    // Clientes B2B (full)
  "/crm",              // CRM (full)
  "/waitlist-admin",   // Lista de espera (full)
]);

// Routes that are read-only for sales
const SALES_READ_ONLY_ROUTES = new Set([
  "/dashboard",
  "/persona-engine",
  "/content-factory",
  "/unicornio",
]);

export function useAdminRole() {
  const { adminRole } = useAuthGate();

  /** Whether a given sidebar URL should be visible */
  const canSeeRoute = (url: string): boolean => {
    if (adminRole === "admin") return true;
    // Sales: check if route (or prefix) is in allowed set
    return SALES_ALLOWED_ROUTES.has(url);
  };

  /** Whether the current user has read-only access for a route */
  const isReadOnly = (url: string): boolean => {
    if (adminRole === "admin") return false;
    return SALES_READ_ONLY_ROUTES.has(url);
  };

  /** Whether this is a sales user */
  const isSales = adminRole === "sales";

  /** The default redirect for sales users */
  const salesDefaultRoute = "/brand-clients";

  return { adminRole, canSeeRoute, isReadOnly, isSales, salesDefaultRoute };
}
