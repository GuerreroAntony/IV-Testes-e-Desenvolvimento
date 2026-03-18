import { useState, useEffect } from "react";
import { Building2, Plus, Users, Mail, Trash2, Eye, EyeOff, Loader2, AlertCircle, Check, Copy } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { useLanguage } from "@/contexts/LanguageContext";
import { toast } from "sonner";

interface Brand {
  id: string;
  name: string;
  logo_url: string | null;
  description: string | null;
  website: string | null;
  is_active: boolean;
}

interface BrandUser {
  id: string;
  user_id: string;
  brand_id: string;
  can_view_active: boolean;
  can_view_ended: boolean;
  invited_at: string;
  last_login_at: string | null;
  user_email?: string;
}

export function BrandManagementSection() {
  const { language } = useLanguage();
  const isPtBr = language === 'pt-BR';

  const [brands, setBrands] = useState<Brand[]>([]);
  const [brandUsers, setBrandUsers] = useState<Record<string, BrandUser[]>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [inviteDialogOpen, setInviteDialogOpen] = useState(false);
  const [selectedBrand, setSelectedBrand] = useState<Brand | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [isInviting, setIsInviting] = useState(false);

  const [newBrand, setNewBrand] = useState({
    name: "",
    description: "",
    website: "",
  });

  const [newInvite, setNewInvite] = useState({
    email: "",
    password: "",
    can_view_active: true,
    can_view_ended: true,
  });

  const [generatedPassword, setGeneratedPassword] = useState("");

  useEffect(() => {
    fetchBrands();
  }, []);

  const fetchBrands = async () => {
    try {
      const { data, error } = await supabase
        .from('brands')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setBrands(data || []);

      // Fetch users for each brand
      for (const brand of data || []) {
        const { data: users } = await supabase
          .from('brand_users')
          .select('*')
          .eq('brand_id', brand.id);

        if (users) {
          setBrandUsers(prev => ({ ...prev, [brand.id]: users }));
        }
      }
    } catch (error) {
      console.error('Error fetching brands:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCreateBrand = async () => {
    if (!newBrand.name.trim()) return;
    setIsCreating(true);

    try {
      const { error } = await supabase
        .from('brands')
        .insert({
          name: newBrand.name.trim(),
          description: newBrand.description.trim() || null,
          website: newBrand.website.trim() || null,
        });

      if (error) throw error;

      toast.success(isPtBr ? "Marca criada com sucesso" : "Brand created successfully");
      setNewBrand({ name: "", description: "", website: "" });
      setCreateDialogOpen(false);
      fetchBrands();
    } catch (error) {
      console.error('Error creating brand:', error);
      toast.error(isPtBr ? "Erro ao criar marca" : "Error creating brand");
    } finally {
      setIsCreating(false);
    }
  };

  const generatePassword = () => {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%';
    let password = '';
    for (let i = 0; i < 12; i++) {
      password += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setNewInvite(prev => ({ ...prev, password }));
    setGeneratedPassword(password);
  };

  const handleInviteUser = async () => {
    if (!selectedBrand || !newInvite.email.trim() || !newInvite.password) return;
    setIsInviting(true);

    try {
      // Create user in Supabase Auth using admin function
      const { data: authData, error: authError } = await supabase.functions.invoke('create-brand-user', {
        body: {
          email: newInvite.email.trim(),
          password: newInvite.password,
          brand_id: selectedBrand.id,
          can_view_active: newInvite.can_view_active,
          can_view_ended: newInvite.can_view_ended,
        }
      });

      if (authError) throw authError;

      toast.success(isPtBr ? "Usuário convidado com sucesso" : "User invited successfully");
      setNewInvite({ email: "", password: "", can_view_active: true, can_view_ended: true });
      setGeneratedPassword("");
      setInviteDialogOpen(false);
      fetchBrands();
    } catch (error: any) {
      console.error('Error inviting user:', error);
      toast.error(error.message || (isPtBr ? "Erro ao convidar usuário" : "Error inviting user"));
    } finally {
      setIsInviting(false);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast.success(isPtBr ? "Copiado!" : "Copied!");
  };

  const openInviteDialog = (brand: Brand) => {
    setSelectedBrand(brand);
    setInviteDialogOpen(true);
    generatePassword();
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent className="py-8">
          <div className="flex items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold flex items-center gap-2">
            <Building2 className="h-5 w-5 text-primary" />
            {isPtBr ? "Gestão de Marcas" : "Brand Management"}
          </h3>
          <p className="text-sm text-muted-foreground">
            {isPtBr 
              ? "Gerencie marcas e seus acessos ao Portal" 
              : "Manage brands and their Portal access"}
          </p>
        </div>
        <Dialog open={createDialogOpen} onOpenChange={setCreateDialogOpen}>
          <DialogTrigger asChild>
            <Button className="gap-2">
              <Plus className="h-4 w-4" />
              {isPtBr ? "Nova Marca" : "New Brand"}
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{isPtBr ? "Criar Marca" : "Create Brand"}</DialogTitle>
              <DialogDescription>
                {isPtBr 
                  ? "Adicione uma nova marca para gerenciar campanhas" 
                  : "Add a new brand to manage campaigns"}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label>{isPtBr ? "Nome da Marca *" : "Brand Name *"}</Label>
                <Input
                  value={newBrand.name}
                  onChange={(e) => setNewBrand(prev => ({ ...prev, name: e.target.value }))}
                  placeholder="Ex: Café do Centro"
                />
              </div>
              <div className="space-y-2">
                <Label>{isPtBr ? "Descrição" : "Description"}</Label>
                <Textarea
                  value={newBrand.description}
                  onChange={(e) => setNewBrand(prev => ({ ...prev, description: e.target.value }))}
                  placeholder={isPtBr ? "Sobre a marca..." : "About the brand..."}
                  rows={3}
                />
              </div>
              <div className="space-y-2">
                <Label>Website</Label>
                <Input
                  value={newBrand.website}
                  onChange={(e) => setNewBrand(prev => ({ ...prev, website: e.target.value }))}
                  placeholder="https://..."
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setCreateDialogOpen(false)}>
                {isPtBr ? "Cancelar" : "Cancel"}
              </Button>
              <Button onClick={handleCreateBrand} disabled={!newBrand.name.trim() || isCreating}>
                {isCreating && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                {isPtBr ? "Criar" : "Create"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {/* Brands List */}
      {brands.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Building2 className="h-12 w-12 mx-auto text-muted-foreground/30 mb-4" />
            <p className="text-muted-foreground">
              {isPtBr ? "Nenhuma marca cadastrada" : "No brands registered"}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {brands.map((brand) => (
            <Card key={brand.id}>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    {brand.logo_url ? (
                      <Avatar className="h-10 w-10">
                        <AvatarImage src={brand.logo_url} />
                        <AvatarFallback>{brand.name.charAt(0)}</AvatarFallback>
                      </Avatar>
                    ) : (
                      <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
                        <Building2 className="h-5 w-5 text-primary" />
                      </div>
                    )}
                    <div>
                      <CardTitle className="text-base">{brand.name}</CardTitle>
                      {brand.description && (
                        <CardDescription className="line-clamp-1">
                          {brand.description}
                        </CardDescription>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={brand.is_active ? "default" : "secondary"}>
                      {brand.is_active 
                        ? (isPtBr ? "Ativa" : "Active") 
                        : (isPtBr ? "Inativa" : "Inactive")}
                    </Badge>
                    <Button 
                      variant="outline" 
                      size="sm"
                      onClick={() => openInviteDialog(brand)}
                      className="gap-1"
                    >
                      <Mail className="h-3 w-3" />
                      {isPtBr ? "Convidar" : "Invite"}
                    </Button>
                  </div>
                </div>
              </CardHeader>
              
              {brandUsers[brand.id]?.length > 0 && (
                <CardContent className="pt-0">
                  <div className="border-t pt-3">
                    <p className="text-xs text-muted-foreground mb-2 flex items-center gap-1">
                      <Users className="h-3 w-3" />
                      {isPtBr ? "Usuários com acesso:" : "Users with access:"}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {brandUsers[brand.id].map((user) => (
                        <Badge key={user.id} variant="outline" className="gap-1">
                          <Mail className="h-3 w-3" />
                          {user.user_email || "—"}
                          {user.can_view_active && user.can_view_ended && (
                            <span className="text-green-500">●</span>
                          )}
                        </Badge>
                      ))}
                    </div>
                  </div>
                </CardContent>
              )}
            </Card>
          ))}
        </div>
      )}

      {/* Invite Dialog */}
      <Dialog open={inviteDialogOpen} onOpenChange={setInviteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {isPtBr ? "Convidar Usuário" : "Invite User"}
            </DialogTitle>
            <DialogDescription>
              {isPtBr 
                ? `Crie um acesso ao Portal para ${selectedBrand?.name}` 
                : `Create Portal access for ${selectedBrand?.name}`}
            </DialogDescription>
          </DialogHeader>
          
          <Alert>
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              {isPtBr 
                ? "Anote as credenciais! A senha não poderá ser visualizada novamente." 
                : "Save these credentials! The password cannot be viewed again."}
            </AlertDescription>
          </Alert>

          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Email *</Label>
              <Input
                type="email"
                value={newInvite.email}
                onChange={(e) => setNewInvite(prev => ({ ...prev, email: e.target.value }))}
                placeholder="marca@empresa.com"
              />
            </div>
            
            <div className="space-y-2">
              <Label>{isPtBr ? "Senha *" : "Password *"}</Label>
              <div className="flex gap-2">
                <Input
                  value={newInvite.password}
                  onChange={(e) => setNewInvite(prev => ({ ...prev, password: e.target.value }))}
                  placeholder="••••••••"
                />
                <Button 
                  type="button" 
                  variant="outline" 
                  onClick={generatePassword}
                  className="flex-shrink-0"
                >
                  {isPtBr ? "Gerar" : "Generate"}
                </Button>
                {newInvite.password && (
                  <Button 
                    type="button" 
                    variant="outline" 
                    size="icon"
                    onClick={() => copyToClipboard(newInvite.password)}
                    className="flex-shrink-0"
                  >
                    <Copy className="h-4 w-4" />
                  </Button>
                )}
              </div>
            </div>

            <div className="space-y-3 p-3 rounded-lg border bg-muted/30">
              <p className="text-sm font-medium">{isPtBr ? "Permissões" : "Permissions"}</p>
              <div className="flex items-center justify-between">
                <Label className="text-sm font-normal">
                  {isPtBr ? "Ver campanhas ativas" : "View active campaigns"}
                </Label>
                <Switch
                  checked={newInvite.can_view_active}
                  onCheckedChange={(v) => setNewInvite(prev => ({ ...prev, can_view_active: v }))}
                />
              </div>
              <div className="flex items-center justify-between">
                <Label className="text-sm font-normal">
                  {isPtBr ? "Ver campanhas encerradas" : "View ended campaigns"}
                </Label>
                <Switch
                  checked={newInvite.can_view_ended}
                  onCheckedChange={(v) => setNewInvite(prev => ({ ...prev, can_view_ended: v }))}
                />
              </div>
            </div>

            {generatedPassword && (
              <div className="p-3 rounded-lg bg-green-500/10 border border-green-500/30">
                <p className="text-xs text-muted-foreground mb-1">
                  {isPtBr ? "Credenciais para enviar:" : "Credentials to share:"}
                </p>
                <p className="text-sm font-mono">
                  <strong>Email:</strong> {newInvite.email || "—"}
                </p>
                <p className="text-sm font-mono">
                  <strong>{isPtBr ? "Senha:" : "Password:"}</strong> {generatedPassword}
                </p>
                <p className="text-sm font-mono">
                  <strong>URL:</strong> /brand-login
                </p>
              </div>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setInviteDialogOpen(false)}>
              {isPtBr ? "Cancelar" : "Cancel"}
            </Button>
            <Button 
              onClick={handleInviteUser} 
              disabled={!newInvite.email.trim() || !newInvite.password || isInviting}
            >
              {isInviting && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              {isPtBr ? "Criar Acesso" : "Create Access"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
