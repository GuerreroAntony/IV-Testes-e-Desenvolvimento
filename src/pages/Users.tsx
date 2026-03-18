import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Users as UsersIcon, Search, Filter, Target, UserCheck, Calendar, Mail, Shield, ChevronRight, Plus, Loader2, Megaphone, Trash2, Briefcase, KeyRound, Copy, Check } from "lucide-react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useLanguage } from "@/contexts/LanguageContext";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { getAdminSessionToken } from "@/lib/adminSession";
import { toast } from "sonner";
import { format } from "date-fns";
import { ptBR, enUS } from "date-fns/locale";
import { DeleteUserDialog } from "@/components/admin/DeleteUserDialog";

interface AdminUserRole {
  user_email: string;
  role: string;
}

interface UserWithCounts {
  id: string;
  email: string | null;
  full_name: string | null;
  avatar_url: string | null;
  created_at: string;
  influencer_count: number;
  campaign_count: number;
  roles: string[];
  admin_role?: string; // from admin_user_roles table
}

const Users = () => {
  const navigate = useNavigate();
  const { language } = useLanguage();
  const isPtBr = language === 'pt-BR';
  const locale = isPtBr ? ptBR : enUS;

  const queryClient = useQueryClient();

  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<string>("all");

  const [createOpen, setCreateOpen] = useState(false);
  const [createEmail, setCreateEmail] = useState("");
  const [createName, setCreateName] = useState("");
  const [createRole, setCreateRole] = useState<"creator" | "advertiser" | "admin">("creator");
  const [createPassword, setCreatePassword] = useState("");
  const [isCreating, setIsCreating] = useState(false);

  // Delete user state
  const [deleteUser, setDeleteUser] = useState<UserWithCounts | null>(null);

  // Reset password state
  const [resetPwUser, setResetPwUser] = useState<UserWithCounts | null>(null);
  const [resetPwValue, setResetPwValue] = useState("");
  const [isResettingPw, setIsResettingPw] = useState(false);
  const [generatedPw, setGeneratedPw] = useState<string | null>(null);
  const [copiedPw, setCopiedPw] = useState(false);

  const handleResetPassword = async () => {
    if (!resetPwUser) return;
    try {
      setIsResettingPw(true);
      const sessionToken = getAdminSessionToken();
      const { data, error } = await supabase.functions.invoke("admin-users", {
        body: { action: "resetPassword", sessionToken, userId: resetPwUser.id, newPassword: resetPwValue.trim() || undefined },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      setGeneratedPw(data.generatedPassword);
      toast.success(isPtBr ? "Senha redefinida com sucesso" : "Password reset successfully");
    } catch (e) {
      console.error(e);
      toast.error(isPtBr ? "Erro ao redefinir senha" : "Failed to reset password");
    } finally {
      setIsResettingPw(false);
    }
  };

  const handleCopyPw = () => {
    if (generatedPw) {
      navigator.clipboard.writeText(generatedPw);
      setCopiedPw(true);
      setTimeout(() => setCopiedPw(false), 2000);
    }
  };

  // Fetch users with counts
  const { data: users, isLoading } = useQuery({
    queryKey: ["admin-users-list"],
    queryFn: async () => {
      const sessionToken = getAdminSessionToken();
      // Fetch users and admin roles in parallel
      const [usersRes, rolesRes] = await Promise.all([
        supabase.functions.invoke("admin-users", {
          body: { action: "list", sessionToken },
        }),
        supabase.functions.invoke("admin-users", {
          body: { action: "listAdminRoles", sessionToken },
        }),
      ]);

      if (usersRes.error) throw usersRes.error;
      if (usersRes.data?.error) throw new Error(usersRes.data.error);

      const adminRoles = (rolesRes.data?.roles || []) as AdminUserRole[];
      const adminRoleMap = new Map(adminRoles.map((r: AdminUserRole) => [r.user_email, r.role]));

      const enrichedUsers = (usersRes.data?.users || []).map((u: any) => ({
        ...u,
        admin_role: u.email ? adminRoleMap.get(u.email) || undefined : undefined,
      }));

      return enrichedUsers as UserWithCounts[];
    },
  });

  // Filter users
  const filteredUsers = users?.filter(user => {
    // Search filter
    const searchLower = search.toLowerCase();
    const matchesSearch = !search || 
      user.email?.toLowerCase().includes(searchLower) ||
      user.full_name?.toLowerCase().includes(searchLower);

    // Role filter
    const matchesRole = roleFilter === "all" || 
      (roleFilter === "admin" && user.roles.includes("admin")) ||
      (roleFilter === "creator" && user.roles.includes("creator")) ||
      (roleFilter === "advertiser" && user.roles.includes("advertiser")) ||
      (roleFilter === "no_role" && user.roles.length === 0);

    return matchesSearch && matchesRole;
  });

  const handleCreateUser = async () => {
    try {
      setIsCreating(true);
      const sessionToken = getAdminSessionToken();
      const { data, error } = await supabase.functions.invoke("admin-create-user", {
        body: {
          sessionToken,
          email: createEmail.trim(),
          full_name: createName.trim() || null,
          password: createPassword.trim() || undefined,
          role: createRole,
        },
      });

      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      const generatedPassword = data?.generatedPassword as string | undefined;
      toast.success(
        generatedPassword
          ? (isPtBr
              ? `Usuário criado. Senha: ${generatedPassword}`
              : `User created. Password: ${generatedPassword}`)
          : (isPtBr ? "Usuário criado" : "User created")
      );

      setCreateOpen(false);
      setCreateEmail("");
      setCreateName("");
      setCreatePassword("");
      setCreateRole("creator");
      queryClient.invalidateQueries({ queryKey: ["admin-users-list"] });
    } catch (e) {
      console.error(e);
      toast.error(isPtBr ? "Erro ao criar usuário" : "Failed to create user");
    } finally {
      setIsCreating(false);
    }
  };

  const getInitials = (name: string | null, email: string | null) => {
    if (name) {
      return name.split(" ").map(n => n[0]).join("").slice(0, 2).toUpperCase();
    }
    return email?.slice(0, 2).toUpperCase() || "??";
  };

  const [updatingRole, setUpdatingRole] = useState<string | null>(null);


  const getUnifiedRole = (roles: string[], adminRole?: string) => {
    // Admin in user_roles or admin_user_roles = same thing
    if (roles.includes("admin") || adminRole === "admin") return "admin";
    if (adminRole === "sales") return "sales";
    const hasCreator = roles.includes("creator");
    const hasAdvertiser = roles.includes("advertiser");
    if (hasCreator && hasAdvertiser) return "both";
    if (hasCreator) return "creator";
    if (hasAdvertiser) return "advertiser";
    return "none";
  };

  const handleUnifiedRoleChange = async (user: UserWithCounts, newRole: string) => {
    try {
      setUpdatingRole(user.id);
      const sessionToken = getAdminSessionToken();
      const currentRoles = user.roles;

      // 1) Clear existing user_roles
      for (const existingRole of currentRoles) {
        if (["admin", "creator", "advertiser"].includes(existingRole)) {
          await supabase.functions.invoke("admin-users", {
            body: { action: "updateRole", sessionToken, userId: user.id, role: existingRole, add: false },
          });
        }
      }

      // 2) Clear admin_user_roles
      if (user.email) {
        await supabase.functions.invoke("admin-users", {
          body: { action: "deleteAdminRole", sessionToken, email: user.email },
        });
      }

      // 3) Set new combined role
      if (newRole === "admin") {
        await supabase.functions.invoke("admin-users", {
          body: { action: "updateRole", sessionToken, userId: user.id, role: "admin", add: true },
        });
        if (user.email) {
          await supabase.functions.invoke("admin-users", {
            body: { action: "setAdminRole", sessionToken, email: user.email, role: "admin" },
          });
        }
      } else if (newRole === "sales") {
        if (user.email) {
          await supabase.functions.invoke("admin-users", {
            body: { action: "setAdminRole", sessionToken, email: user.email, role: "sales" },
          });
        }
      } else if (newRole === "both") {
        await supabase.functions.invoke("admin-users", {
          body: { action: "updateRole", sessionToken, userId: user.id, role: "creator", add: true },
        });
        await supabase.functions.invoke("admin-users", {
          body: { action: "updateRole", sessionToken, userId: user.id, role: "advertiser", add: true },
        });
      } else if (newRole !== "none") {
        await supabase.functions.invoke("admin-users", {
          body: { action: "updateRole", sessionToken, userId: user.id, role: newRole, add: true },
        });
      }

      toast.success(isPtBr ? "Papel atualizado" : "Role updated");
      queryClient.invalidateQueries({ queryKey: ["admin-users-list"] });
    } catch (e) {
      console.error(e);
      toast.error(isPtBr ? "Erro ao atualizar papel" : "Failed to update role");
    } finally {
      setUpdatingRole(null);
    }
  };


  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
              <UsersIcon className="h-8 w-8 text-primary" />
              {isPtBr ? "Usuários" : "Users"}
            </h1>
            <p className="text-muted-foreground mt-1">
              {isPtBr 
                ? `${filteredUsers?.length || 0} usuários cadastrados na plataforma`
                : `${filteredUsers?.length || 0} users registered on the platform`}
            </p>
          </div>

          <Dialog open={createOpen} onOpenChange={setCreateOpen}>
            <DialogTrigger asChild>
              <Button className="gap-2">
                <Plus className="h-4 w-4" />
                {isPtBr ? "Adicionar usuário" : "Add user"}
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-lg">
              <DialogHeader>
                <DialogTitle>{isPtBr ? "Adicionar usuário" : "Add user"}</DialogTitle>
                <DialogDescription>
                  {isPtBr ? "Cria um novo usuário de acesso (email + senha)." : "Creates a new login user (email + password)."}
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-4">
                <div className="space-y-2">
                  <Label>{isPtBr ? "Email" : "Email"}</Label>
                  <Input value={createEmail} onChange={(e) => setCreateEmail(e.target.value)} placeholder="email@dominio.com" />
                </div>

                <div className="space-y-2">
                  <Label>{isPtBr ? "Nome" : "Name"}</Label>
                  <Input value={createName} onChange={(e) => setCreateName(e.target.value)} placeholder={isPtBr ? "Nome completo (opcional)" : "Full name (optional)"} />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label>{isPtBr ? "Role" : "Role"}</Label>
                    <Select value={createRole} onValueChange={(v) => setCreateRole(v as any)}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="creator">Creator</SelectItem>
                        <SelectItem value="advertiser">Advertiser</SelectItem>
                        <SelectItem value="admin">Admin</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label>{isPtBr ? "Senha (opcional)" : "Password (optional)"}</Label>
                    <Input value={createPassword} onChange={(e) => setCreatePassword(e.target.value)} placeholder={isPtBr ? "Deixe vazio p/ gerar" : "Leave blank to generate"} />
                  </div>
                </div>
              </div>

              <DialogFooter>
                <Button variant="outline" onClick={() => setCreateOpen(false)}>
                  {isPtBr ? "Cancelar" : "Cancel"}
                </Button>
                <Button
                  onClick={handleCreateUser}
                  disabled={isCreating || !createEmail.trim()}
                  className="gap-2"
                >
                  {isCreating ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                  {isPtBr ? "Criar" : "Create"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>

        {/* Filters */}
        <Card className="p-4">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder={isPtBr ? "Buscar por nome ou email..." : "Search by name or email..."}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-10"
              />
            </div>
            <Select value={roleFilter} onValueChange={setRoleFilter}>
              <SelectTrigger className="w-[180px]">
                <Filter className="h-4 w-4 mr-2" />
                <SelectValue placeholder={isPtBr ? "Filtrar por role" : "Filter by role"} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{isPtBr ? "Todos" : "All"}</SelectItem>
                <SelectItem value="admin">Admin</SelectItem>
                <SelectItem value="creator">Creator</SelectItem>
                <SelectItem value="advertiser">Advertiser</SelectItem>
                <SelectItem value="no_role">{isPtBr ? "Sem role" : "No role"}</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </Card>

        {/* Users Table */}
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[280px]">{isPtBr ? "Usuário" : "User"}</TableHead>
                  <TableHead>{isPtBr ? "Papel" : "Role"}</TableHead>
                  <TableHead className="text-center">{isPtBr ? "Influenciadores" : "Influencers"}</TableHead>
                  <TableHead className="text-center">{isPtBr ? "Campanhas" : "Campaigns"}</TableHead>
                  <TableHead>{isPtBr ? "Cadastro" : "Registered"}</TableHead>
                  <TableHead className="w-[100px]"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <TableRow key={i}>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <Skeleton className="h-10 w-10 rounded-full" />
                          <div className="space-y-1">
                            <Skeleton className="h-4 w-32" />
                            <Skeleton className="h-3 w-40" />
                          </div>
                        </div>
                      </TableCell>
                      <TableCell><Skeleton className="h-5 w-24" /></TableCell>
                      <TableCell className="text-center"><Skeleton className="h-5 w-8 mx-auto" /></TableCell>
                      <TableCell className="text-center"><Skeleton className="h-5 w-8 mx-auto" /></TableCell>
                      <TableCell><Skeleton className="h-4 w-20" /></TableCell>
                      <TableCell><Skeleton className="h-8 w-8" /></TableCell>
                    </TableRow>
                  ))
                ) : filteredUsers?.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-12">
                      <UsersIcon className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" />
                      <p className="text-muted-foreground">
                        {isPtBr ? "Nenhum usuário encontrado" : "No users found"}
                      </p>
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredUsers?.map((user) => (
                    <TableRow 
                      key={user.id} 
                      className="cursor-pointer hover:bg-muted/50"
                      onClick={() => navigate(`/users/${user.id}`)}
                    >
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <Avatar className="h-10 w-10 border">
                            <AvatarImage src={user.avatar_url || undefined} />
                            <AvatarFallback className="bg-primary/10 text-primary font-medium">
                              {getInitials(user.full_name, user.email)}
                            </AvatarFallback>
                          </Avatar>
                          <div>
                            <p className="font-medium">{user.full_name || (isPtBr ? "Sem nome" : "No name")}</p>
                            <p className="text-sm text-muted-foreground flex items-center gap-1">
                              <Mail className="h-3 w-3" />
                              {user.email || "-"}
                            </p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell onClick={(e) => e.stopPropagation()}>
                        <Select
                          value={getUnifiedRole(user.roles, user.admin_role)}
                          onValueChange={(newRole) => handleUnifiedRoleChange(user, newRole)}
                          disabled={updatingRole === user.id}
                        >
                          <SelectTrigger className="w-[170px] h-8">
                            {updatingRole === user.id ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <SelectValue />
                            )}
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="admin">
                              <div className="flex items-center gap-1.5">
                                <Shield className="h-3 w-3 text-destructive" /> Admin (total)
                              </div>
                            </SelectItem>
                            <SelectItem value="sales">
                              <div className="flex items-center gap-1.5">
                                <Briefcase className="h-3 w-3 text-primary" /> Equipe Comercial
                              </div>
                            </SelectItem>
                            <SelectItem value="creator">
                              <div className="flex items-center gap-1.5">
                                <UserCheck className="h-3 w-3 text-primary" /> Creator
                              </div>
                            </SelectItem>
                            <SelectItem value="advertiser">
                              <div className="flex items-center gap-1.5">
                                <Megaphone className="h-3 w-3 text-primary" /> Advertiser
                              </div>
                            </SelectItem>
                            <SelectItem value="both">
                              <div className="flex items-center gap-1.5">
                                <UserCheck className="h-3 w-3 text-primary" /> Creator + Advertiser
                              </div>
                            </SelectItem>
                            <SelectItem value="none">
                              <span className="text-muted-foreground">{isPtBr ? "Sem papel" : "No role"}</span>
                            </SelectItem>
                          </SelectContent>
                        </Select>
                      </TableCell>
                      <TableCell className="text-center">
                        <div className="flex items-center justify-center gap-1">
                          <UsersIcon className="h-4 w-4 text-muted-foreground" />
                          <span className="font-medium">{user.influencer_count}</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-center">
                        <div className="flex items-center justify-center gap-1">
                          <Target className="h-4 w-4 text-muted-foreground" />
                          <span className="font-medium">{user.campaign_count}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1 text-sm text-muted-foreground">
                          <Calendar className="h-3 w-3" />
                          {format(new Date(user.created_at), "dd MMM yyyy", { locale })}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1">
                          <Button 
                            variant="ghost" 
                            size="icon" 
                            aria-label={isPtBr ? "Ver detalhes" : "View details"}
                          >
                            <ChevronRight className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="text-muted-foreground hover:text-primary"
                            aria-label={isPtBr ? "Resetar senha" : "Reset password"}
                            onClick={(e) => {
                              e.stopPropagation();
                              setResetPwUser(user);
                              setResetPwValue("");
                              setGeneratedPw(null);
                              setCopiedPw(false);
                            }}
                          >
                            <KeyRound className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="text-muted-foreground hover:text-destructive"
                            aria-label={isPtBr ? "Deletar" : "Delete"}
                            onClick={(e) => {
                              e.stopPropagation();
                              setDeleteUser(user);
                            }}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        {/* Delete User Dialog */}
        {deleteUser && (
          <DeleteUserDialog
            open={!!deleteUser}
            onOpenChange={(open) => !open && setDeleteUser(null)}
            user={deleteUser}
          />
        )}

        {/* Reset Password Dialog */}
        <Dialog open={!!resetPwUser} onOpenChange={(open) => { if (!open) { setResetPwUser(null); setGeneratedPw(null); } }}>
          <DialogContent className="max-w-sm">
            <DialogHeader>
              <DialogTitle>{isPtBr ? "Redefinir Senha" : "Reset Password"}</DialogTitle>
              <DialogDescription>
                {resetPwUser?.full_name || resetPwUser?.email}
              </DialogDescription>
            </DialogHeader>
            {generatedPw ? (
              <div className="space-y-3">
                <p className="text-sm text-muted-foreground">{isPtBr ? "Nova senha gerada:" : "New password:"}</p>
                <div className="flex items-center gap-2">
                  <code className="flex-1 bg-muted px-3 py-2 rounded text-sm font-mono select-all">{generatedPw}</code>
                  <Button variant="outline" size="icon" onClick={handleCopyPw}>
                    {copiedPw ? <Check className="h-4 w-4 text-primary" /> : <Copy className="h-4 w-4" />}
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">{isPtBr ? "Copie e envie ao usuário. Esta senha não será exibida novamente." : "Copy and send to the user."}</p>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="space-y-2">
                  <Label>{isPtBr ? "Nova senha (opcional)" : "New password (optional)"}</Label>
                  <Input
                    type="text"
                    value={resetPwValue}
                    onChange={(e) => setResetPwValue(e.target.value)}
                    placeholder={isPtBr ? "Deixe vazio para gerar automaticamente" : "Leave blank to auto-generate"}
                  />
                </div>
              </div>
            )}
            <DialogFooter>
              {generatedPw ? (
                <Button variant="outline" onClick={() => { setResetPwUser(null); setGeneratedPw(null); }}>
                  {isPtBr ? "Fechar" : "Close"}
                </Button>
              ) : (
                <>
                  <Button variant="outline" onClick={() => setResetPwUser(null)}>{isPtBr ? "Cancelar" : "Cancel"}</Button>
                  <Button onClick={handleResetPassword} disabled={isResettingPw} className="gap-2">
                    {isResettingPw && <Loader2 className="h-4 w-4 animate-spin" />}
                    {isPtBr ? "Redefinir" : "Reset"}
                  </Button>
                </>
              )}
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </DashboardLayout>
  );
};

export default Users;
