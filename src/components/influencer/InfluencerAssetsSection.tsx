import { useState, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Package, Plus, Trash2, Loader2, Upload, X, ImageIcon, Pencil } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

const CATEGORIES = [
  { value: "produto", label: "Produto", color: "bg-blue-500/10 text-blue-700" },
  { value: "roupa", label: "Roupa", color: "bg-indigo-500/10 text-indigo-700" },
  { value: "logotipo", label: "Logotipo", color: "bg-violet-500/10 text-violet-700" },
  { value: "restaurante", label: "Restaurante", color: "bg-orange-500/10 text-orange-700" },
  { value: "lugar", label: "Lugar", color: "bg-green-500/10 text-green-700" },
  { value: "objeto", label: "Objeto", color: "bg-purple-500/10 text-purple-700" },
  { value: "cenario", label: "Cenário", color: "bg-pink-500/10 text-pink-700" },
  { value: "comida", label: "Comida", color: "bg-amber-500/10 text-amber-700" },
  { value: "outro", label: "Outro", color: "bg-gray-500/10 text-gray-700" },
];

const getCategoryColor = (cat: string) =>
  CATEGORIES.find((c) => c.value === cat)?.color || "bg-gray-500/10 text-gray-700";

interface InfluencerAssetsSectionProps {
  influencerId: string;
}

export function InfluencerAssetsSection({ influencerId }: InfluencerAssetsSectionProps) {
  const [addOpen, setAddOpen] = useState(false);
  const [editAsset, setEditAsset] = useState<any>(null);
  const queryClient = useQueryClient();

  const { data: assets = [], isLoading } = useQuery({
    queryKey: ["influencer-assets", influencerId],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("influencer_assets")
        .select("*")
        .eq("influencer_id", influencerId)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data || [];
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (assetId: string) => {
      const { error } = await (supabase as any)
        .from("influencer_assets")
        .delete()
        .eq("id", assetId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["influencer-assets", influencerId] });
      toast.success("Asset removido");
    },
  });

  const groupedAssets = CATEGORIES.map((cat) => ({
    ...cat,
    items: assets.filter((a: any) => a.categoria === cat.value),
  })).filter((g) => g.items.length > 0);

  // Uncategorized
  const knownCats = CATEGORIES.map((c) => c.value);
  const uncategorized = assets.filter((a: any) => !knownCats.includes(a.categoria));

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between pb-3">
        <CardTitle className="text-sm flex items-center gap-2">
          <Package className="h-4 w-4" /> Biblioteca de Assets
          {assets.length > 0 && (
            <Badge variant="secondary" className="text-xs ml-1">{assets.length}</Badge>
          )}
        </CardTitle>
        <Button size="sm" variant="outline" onClick={() => setAddOpen(true)} className="gap-1">
          <Plus className="h-3.5 w-3.5" /> Adicionar
        </Button>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="flex justify-center py-6">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          </div>
        ) : assets.length === 0 ? (
          <div className="text-center py-8 space-y-3">
            <ImageIcon className="h-10 w-10 mx-auto text-muted-foreground/40" />
            <div>
              <p className="text-sm text-muted-foreground">Nenhum asset cadastrado.</p>
              <p className="text-xs text-muted-foreground/70">
                Suba fotos de produtos, roupas, lugares, logotipos — a IA usará para gerar conteúdo.
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {groupedAssets.map((group) => (
              <div key={group.value}>
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">
                  {group.label} ({group.items.length})
                </p>
                <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2">
                  {group.items.map((asset: any) => (
                    <AssetCard
                      key={asset.id}
                      asset={asset}
                      onEdit={() => setEditAsset(asset)}
                      onDelete={() => deleteMutation.mutate(asset.id)}
                    />
                  ))}
                </div>
              </div>
            ))}
            {uncategorized.length > 0 && (
              <div>
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">
                  Outros ({uncategorized.length})
                </p>
                <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2">
                  {uncategorized.map((asset: any) => (
                    <AssetCard
                      key={asset.id}
                      asset={asset}
                      onEdit={() => setEditAsset(asset)}
                      onDelete={() => deleteMutation.mutate(asset.id)}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </CardContent>

      <AddAssetDialog
        open={addOpen}
        onOpenChange={setAddOpen}
        influencerId={influencerId}
        onAdded={() => queryClient.invalidateQueries({ queryKey: ["influencer-assets", influencerId] })}
      />

      {editAsset && (
        <EditAssetDialog
          open={!!editAsset}
          onOpenChange={(v) => !v && setEditAsset(null)}
          asset={editAsset}
          onUpdated={() => {
            queryClient.invalidateQueries({ queryKey: ["influencer-assets", influencerId] });
            setEditAsset(null);
          }}
        />
      )}
    </Card>
  );
}

function AssetCard({ asset, onEdit, onDelete }: { asset: any; onEdit: () => void; onDelete: () => void }) {
  return (
    <div className="relative group rounded-lg border bg-card overflow-hidden">
      {asset.asset_url ? (
        <img
          src={asset.asset_url}
          alt={asset.nome || "Asset"}
          className="w-full aspect-square object-cover"
        />
      ) : (
        <div className="w-full aspect-square bg-muted/50 flex items-center justify-center">
          <ImageIcon className="h-6 w-6 text-muted-foreground/40" />
        </div>
      )}
      {/* Overlay on hover */}
      <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1">
        <Button variant="ghost" size="icon" className="h-7 w-7 text-white hover:bg-white/20" onClick={onEdit}>
          <Pencil className="h-3.5 w-3.5" />
        </Button>
        <Button variant="ghost" size="icon" className="h-7 w-7 text-white hover:bg-white/20" onClick={onDelete}>
          <Trash2 className="h-3.5 w-3.5" />
        </Button>
      </div>
      {/* Info bar */}
      <div className="p-1.5">
        <p className="text-[10px] font-medium truncate">{asset.nome || "Sem nome"}</p>
        {asset.descricao && (
          <p className="text-[9px] text-muted-foreground truncate">{asset.descricao}</p>
        )}
      </div>
    </div>
  );
}

function AddAssetDialog({ open, onOpenChange, influencerId, onAdded }: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  influencerId: string;
  onAdded: () => void;
}) {
  const [files, setFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [categoria, setCategoria] = useState("produto");
  const [descricao, setDescricao] = useState("");
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFilesSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files || []);
    if (selected.length === 0) return;
    setFiles((prev) => [...prev, ...selected]);
    selected.forEach((f) => {
      const reader = new FileReader();
      reader.onload = (ev) => setPreviews((prev) => [...prev, ev.target?.result as string]);
      reader.readAsDataURL(f);
    });
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const removeFile = (idx: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== idx));
    setPreviews((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSave = async () => {
    if (files.length === 0) {
      toast.error("Selecione pelo menos uma imagem");
      return;
    }
    setSaving(true);
    try {
      let uploaded = 0;
      for (const file of files) {
        const fileExt = file.name.split(".").pop();
        const fileName = `asset_${Date.now()}_${Math.random().toString(36).substring(7)}.${fileExt}`;
        const filePath = `${influencerId}/${fileName}`;

        const { error: uploadError } = await supabase.storage
          .from("brand-assets")
          .upload(filePath, file);

        if (uploadError) {
          console.error("Upload error:", uploadError);
          continue;
        }

        const { data: { publicUrl } } = supabase.storage
          .from("brand-assets")
          .getPublicUrl(filePath);

        const assetName = file.name.replace(/\.[^/.]+$/, "").replace(/[_-]/g, " ");

        const { error: insertError } = await (supabase as any)
          .from("influencer_assets")
          .insert({
            influencer_id: influencerId,
            nome: assetName,
            categoria,
            descricao: descricao || null,
            asset_url: publicUrl,
            prioridade: 5,
            campanha_ativa: false,
          });

        if (insertError) {
          console.error("Insert error:", insertError);
          continue;
        }
        uploaded++;
      }

      if (uploaded > 0) {
        toast.success(`${uploaded} asset(s) adicionado(s)!`);
        onAdded();
        onOpenChange(false);
        setFiles([]);
        setPreviews([]);
        setDescricao("");
        setCategoria("produto");
      } else {
        toast.error("Nenhum asset foi salvo");
      }
    } catch (e: any) {
      toast.error(e.message || "Erro ao salvar");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Adicionar Assets</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          {/* File drop zone */}
          <div
            onClick={() => fileInputRef.current?.click()}
            className="border-2 border-dashed rounded-lg p-6 text-center cursor-pointer hover:border-primary transition-colors"
          >
            <Upload className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
            <p className="text-sm text-muted-foreground">
              Clique para selecionar fotos
            </p>
            <p className="text-xs text-muted-foreground/60 mt-1">
              Logotipos, roupas, lugares, produtos — o que quiser
            </p>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            onChange={handleFilesSelected}
            className="hidden"
          />

          {/* Previews */}
          {previews.length > 0 && (
            <div className="grid grid-cols-4 gap-2">
              {previews.map((src, idx) => (
                <div key={idx} className="relative group">
                  <img src={src} alt="" className="w-full aspect-square object-cover rounded-lg border" />
                  <button
                    onClick={() => removeFile(idx)}
                    className="absolute -top-1.5 -right-1.5 h-5 w-5 bg-destructive text-destructive-foreground rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Category */}
          <div className="space-y-1.5">
            <Label>Categoria</Label>
            <Select value={categoria} onValueChange={setCategoria}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {CATEGORIES.map((c) => (
                  <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Optional description */}
          <div className="space-y-1.5">
            <Label>
              Descrição <span className="text-muted-foreground font-normal">(opcional)</span>
            </Label>
            <Textarea
              value={descricao}
              onChange={(e) => setDescricao(e.target.value)}
              placeholder="Ex: Tênis Nike usado nos treinos de corrida, bolsa favorita para eventos..."
              rows={2}
            />
            <p className="text-[10px] text-muted-foreground">
              Se não descrever, a IA interpretará as imagens usando a persona do influencer.
            </p>
          </div>

          <Button className="w-full" onClick={handleSave} disabled={saving || files.length === 0}>
            {saving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Plus className="h-4 w-4 mr-2" />}
            {files.length > 0
              ? `Adicionar ${files.length} asset(s)`
              : "Selecione imagens"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function EditAssetDialog({ open, onOpenChange, asset, onUpdated }: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  asset: any;
  onUpdated: () => void;
}) {
  const [nome, setNome] = useState(asset.nome || "");
  const [categoria, setCategoria] = useState(asset.categoria || "outro");
  const [descricao, setDescricao] = useState(asset.descricao || "");
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    try {
      const { error } = await (supabase as any)
        .from("influencer_assets")
        .update({ nome, categoria, descricao: descricao || null })
        .eq("id", asset.id);
      if (error) throw error;
      toast.success("Asset atualizado!");
      onUpdated();
    } catch (e: any) {
      toast.error(e.message || "Erro ao salvar");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Editar Asset</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          {asset.asset_url && (
            <img src={asset.asset_url} alt="" className="w-full max-h-48 object-contain rounded-lg border bg-muted/30" />
          )}
          <div className="space-y-1.5">
            <Label>Nome</Label>
            <Input value={nome} onChange={(e) => setNome(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Categoria</Label>
            <Select value={categoria} onValueChange={setCategoria}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {CATEGORIES.map((c) => (
                  <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Descrição <span className="text-muted-foreground font-normal">(opcional)</span></Label>
            <Textarea
              value={descricao}
              onChange={(e) => setDescricao(e.target.value)}
              placeholder="Descreva o asset para a IA usar na geração..."
              rows={2}
            />
          </div>
          <Button className="w-full" onClick={handleSave} disabled={saving}>
            {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
            Salvar
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
