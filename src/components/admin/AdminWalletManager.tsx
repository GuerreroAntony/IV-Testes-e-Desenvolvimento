import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useAdminAddWalletCredits, formatCentsToBRL } from "@/hooks/useUserWallet";
import { DollarSign, Plus } from "lucide-react";
import { toast } from "sonner";

export function AdminWalletManager() {
  const [userId, setUserId] = useState("");
  const [amountBRL, setAmountBRL] = useState("");
  const [description, setDescription] = useState("");
  
  const addCredits = useAdminAddWalletCredits();

  const handleAddCredits = async () => {
    if (!userId.trim()) {
      toast.error("Informe o ID do usuário");
      return;
    }

    const amountCents = Math.round(parseFloat(amountBRL.replace(",", ".")) * 100);
    if (isNaN(amountCents) || amountCents <= 0) {
      toast.error("Informe um valor válido");
      return;
    }

    await addCredits.mutateAsync({
      userId: userId.trim(),
      amountCents,
      description: description.trim() || `Crédito manual de ${formatCentsToBRL(amountCents)}`,
    });

    // Reset form
    setUserId("");
    setAmountBRL("");
    setDescription("");
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <DollarSign className="w-5 h-5" />
          Adicionar Saldo
        </CardTitle>
        <CardDescription>
          Adicione créditos à carteira de um usuário
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="userId">ID do Usuário</Label>
          <Input
            id="userId"
            placeholder="uuid do usuário"
            value={userId}
            onChange={(e) => setUserId(e.target.value)}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="amount">Valor (R$)</Label>
          <Input
            id="amount"
            type="text"
            placeholder="49,00"
            value={amountBRL}
            onChange={(e) => setAmountBRL(e.target.value)}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="description">Descrição (opcional)</Label>
          <Textarea
            id="description"
            placeholder="Motivo do crédito..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={2}
          />
        </div>

        <Button 
          className="w-full" 
          onClick={handleAddCredits}
          disabled={addCredits.isPending}
        >
          <Plus className="w-4 h-4 mr-2" />
          {addCredits.isPending ? "Adicionando..." : "Adicionar Créditos"}
        </Button>
      </CardContent>
    </Card>
  );
}
