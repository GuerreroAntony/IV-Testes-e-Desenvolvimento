import { useState, useEffect } from "react";
import { Users, Plus, Trash2, Shield, Briefcase, Loader2 } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { getAdminSessionToken } from "@/lib/adminSession";
import { toast } from "sonner";

interface AdminUserRole {
  id: string;
  user_email: string;
  role: string;
  created_at: string;
}

export function AdminRolesManager() {
  const [roles, setRoles] = useState<AdminUserRole[]>([]);
  const [loading, setLoading] = useState(true);
  const [newEmail, setNewEmail] = useState("");
  const [newRole, setNewRole] = useState<string>("sales");
  const [saving, setSaving] = useState(false);

  const fetchRoles = async () => {
    setLoading(true);
    const { data } = await supabase.functions.invoke("admin-users", {
      body: { action: "listAdminRoles", sessionToken: getAdminSessionToken() },
    });
    setRoles(data?.roles ?? []);
    setLoading(false);
  };

  useEffect(() => {
    fetchRoles();
  }, []);

  const handleAdd = async () => {
    if (!newEmail.trim()) return;
    setSaving(true);
    const { data, error } = await supabase.functions.invoke("admin-users", {
      body: {
        action: "setAdminRole",
        sessionToken: getAdminSessionToken(),
        email: newEmail.trim().toLowerCase(),
        role: newRole,
      },
    });
    if (error || data?.error) {
      toast.error(data?.error || "Erro ao salvar role");
    } else {
      toast.success("Role atualizada");
      setNewEmail("");
      fetchRoles();
    }
    setSaving(false);
  };

  const handleDelete = async (email: string) => {
    const { data, error } = await supabase.functions.invoke("admin-users", {
      body: {
        action: "deleteAdminRole",
        sessionToken: getAdminSessionToken(),
        email,
      },
    });
    if (error || data?.error) {
      toast.error("Erro ao remover");
    } else {
      toast.success("Role removida (padrão: admin)");
      fetchRoles();
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <Users className="h-5 w-5 text-primary" />
          Papéis do Admin (RBAC)
        </CardTitle>
        <CardDescription>
          Gerencie quem tem acesso completo (Admin) ou parcial (Equipe Comercial).
          Usuários sem role cadastrada são tratados como Admin.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Add new */}
        <div className="flex gap-2 items-end">
          <div className="flex-1 space-y-1">
            <Label className="text-xs text-muted-foreground">Email</Label>
            <Input
              placeholder="usuario@email.com"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
            />
          </div>
          <div className="w-40 space-y-1">
            <Label className="text-xs text-muted-foreground">Papel</Label>
            <Select value={newRole} onValueChange={setNewRole}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="admin">Admin</SelectItem>
                <SelectItem value="sales">Equipe Comercial</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <Button onClick={handleAdd} disabled={saving || !newEmail.trim()} size="sm">
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
          </Button>
        </div>

        {/* List */}
        {loading ? (
          <div className="flex justify-center py-4">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          </div>
        ) : roles.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-4">
            Nenhuma role cadastrada. Todos os usuários são tratados como Admin.
          </p>
        ) : (
          <div className="space-y-2">
            {roles.map((r) => (
              <div key={r.id} className="flex items-center justify-between py-2 px-3 rounded-md border border-border/50 bg-card">
                <div className="flex items-center gap-3">
                  {r.role === "admin" ? (
                    <Shield className="h-4 w-4 text-primary" />
                  ) : (
                    <Briefcase className="h-4 w-4 text-blue-400" />
                  )}
                  <span className="text-sm font-medium">{r.user_email}</span>
                  <Badge variant={r.role === "admin" ? "default" : "secondary"} className="text-xs">
                    {r.role === "admin" ? "Admin" : "Equipe Comercial"}
                  </Badge>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 text-muted-foreground hover:text-destructive"
                  onClick={() => handleDelete(r.user_email)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
