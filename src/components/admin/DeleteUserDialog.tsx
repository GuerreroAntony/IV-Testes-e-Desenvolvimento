import { useState } from "react";
import { Trash2, AlertTriangle, Users, Target, ArrowRight, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useUserOptions } from "@/hooks/useAssignOwner";
import { supabase } from "@/integrations/supabase/client";
import { getAdminSessionToken } from "@/lib/adminSession";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";

interface DeleteUserDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  user: {
    id: string;
    email: string | null;
    full_name: string | null;
    influencer_count: number;
    campaign_count: number;
  };
}

export function DeleteUserDialog({ open, onOpenChange, user }: DeleteUserDialogProps) {
  const queryClient = useQueryClient();
  const { data: users } = useUserOptions();
  
  const [action, setAction] = useState<"reassign" | "delete">("reassign");
  const [targetUserId, setTargetUserId] = useState<string>("");
  const [confirmText, setConfirmText] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);

  const hasAssets = user.influencer_count > 0 || user.campaign_count > 0;
  const userDisplayName = user.full_name || user.email || "usuário";
  const confirmRequired = userDisplayName.toLowerCase().trim();
  const isConfirmed = confirmText.toLowerCase().trim() === confirmRequired;

  // Filter out the user being deleted from target options
  const availableTargets = users?.filter(u => u.id !== user.id) || [];

  const handleDelete = async () => {
    if (!isConfirmed) {
      toast.error("Digite o nome/email do usuário para confirmar");
      return;
    }

    if (hasAssets && action === "reassign" && !targetUserId) {
      toast.error("Selecione um usuário para reassignar os assets");
      return;
    }

    setIsDeleting(true);

    try {
      const sessionToken = getAdminSessionToken();
      const { data, error } = await supabase.functions.invoke("admin-delete-user", {
        body: {
          sessionToken,
          userId: user.id,
          action: hasAssets ? action : "delete",
          targetUserId: action === "reassign" ? targetUserId : null,
        },
      });

      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      toast.success("Usuário deletado com sucesso");
      queryClient.invalidateQueries({ queryKey: ["admin-users-list"] });
      onOpenChange(false);
    } catch (err: any) {
      console.error("Error deleting user:", err);
      toast.error(err.message || "Erro ao deletar usuário");
    } finally {
      setIsDeleting(false);
    }
  };

  const resetState = () => {
    setAction("reassign");
    setTargetUserId("");
    setConfirmText("");
  };

  return (
    <Dialog open={open} onOpenChange={(open) => {
      if (!open) resetState();
      onOpenChange(open);
    }}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-destructive">
            <Trash2 className="h-5 w-5" />
            Deletar Usuário
          </DialogTitle>
          <DialogDescription>
            Deletar <strong>{userDisplayName}</strong> permanentemente.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Asset warning */}
          {hasAssets && (
            <Alert variant="destructive" className="border-orange-500/50 bg-orange-500/10">
              <AlertTriangle className="h-4 w-4 text-orange-500" />
              <AlertDescription className="text-orange-700 dark:text-orange-300">
                <div className="font-medium mb-2">Este usuário possui:</div>
                <div className="flex gap-4 text-sm">
                  {user.influencer_count > 0 && (
                    <span className="flex items-center gap-1">
                      <Users className="h-4 w-4" />
                      {user.influencer_count} influenciador(es)
                    </span>
                  )}
                  {user.campaign_count > 0 && (
                    <span className="flex items-center gap-1">
                      <Target className="h-4 w-4" />
                      {user.campaign_count} campanha(s)
                    </span>
                  )}
                </div>
              </AlertDescription>
            </Alert>
          )}

          {/* Action selection - only show if user has assets */}
          {hasAssets && (
            <div className="space-y-3">
              <Label>O que fazer com os assets?</Label>
              <RadioGroup value={action} onValueChange={(v) => setAction(v as any)}>
                <div className="flex items-start gap-3 p-3 border rounded-lg cursor-pointer hover:bg-muted/50"
                     onClick={() => setAction("reassign")}>
                  <RadioGroupItem value="reassign" id="reassign" className="mt-1" />
                  <div className="flex-1">
                    <Label htmlFor="reassign" className="cursor-pointer font-medium">
                      Reassignar para outro usuário
                    </Label>
                    <p className="text-sm text-muted-foreground">
                      Transfere influenciadores e campanhas para outro usuário
                    </p>
                  </div>
                </div>
                
                <div className="flex items-start gap-3 p-3 border border-destructive/50 rounded-lg cursor-pointer hover:bg-destructive/5"
                     onClick={() => setAction("delete")}>
                  <RadioGroupItem value="delete" id="delete" className="mt-1" />
                  <div className="flex-1">
                    <Label htmlFor="delete" className="cursor-pointer font-medium text-destructive">
                      Deletar tudo permanentemente
                    </Label>
                    <p className="text-sm text-muted-foreground">
                      Remove todos os influenciadores, campanhas e conteúdos associados
                    </p>
                  </div>
                </div>
              </RadioGroup>
            </div>
          )}

          {/* Target user selection */}
          {hasAssets && action === "reassign" && (
            <div className="space-y-2">
              <Label>Transferir para:</Label>
              <Select value={targetUserId} onValueChange={setTargetUserId}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecione um usuário..." />
                </SelectTrigger>
                <SelectContent>
                  {availableTargets.map((u) => (
                    <SelectItem key={u.id} value={u.id}>
                      <div className="flex items-center gap-2">
                        <span>{u.full_name || "Sem nome"}</span>
                        <span className="text-muted-foreground text-xs">({u.email})</span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {/* Confirmation input */}
          <div className="space-y-2 pt-2 border-t">
            <Label>
              Digite <strong className="text-destructive">{userDisplayName}</strong> para confirmar:
            </Label>
            <Input
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              placeholder={userDisplayName}
              className="font-mono"
            />
          </div>
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isDeleting}>
            Cancelar
          </Button>
          <Button
            variant="destructive"
            onClick={handleDelete}
            disabled={!isConfirmed || isDeleting || (hasAssets && action === "reassign" && !targetUserId)}
            className="gap-2"
          >
            {isDeleting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Deletando...
              </>
            ) : (
              <>
                <Trash2 className="h-4 w-4" />
                {action === "delete" ? "Deletar Tudo" : "Deletar Usuário"}
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
