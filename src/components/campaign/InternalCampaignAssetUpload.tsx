import { useState, useRef } from "react";
import { Upload, X, Image as ImageIcon, Loader2 } from "lucide-react";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

const MAX_TOTAL_ASSETS = 10;

interface InternalCampaignAssetUploadProps {
  assets: string[];
  onAssetsChange: (urls: string[]) => void;
  brandClientId?: string;
}

export function InternalCampaignAssetUpload({
  assets,
  onAssetsChange,
  brandClientId,
}: InternalCampaignAssetUploadProps) {
  const [isUploading, setIsUploading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const uploadFile = async (file: File): Promise<string | null> => {
    const fileExt = file.name.split('.').pop();
    const fileName = `asset_${Date.now()}_${Math.random().toString(36).substring(7)}.${fileExt}`;
    const filePath = `internal/${brandClientId || 'temp'}/${fileName}`;

    const { error: uploadError } = await supabase.storage
      .from('brand-assets')
      .upload(filePath, file);

    if (uploadError) {
      console.error('Upload error:', uploadError);
      toast.error('Erro ao fazer upload');
      return null;
    }

    const { data: { publicUrl } } = supabase.storage
      .from('brand-assets')
      .getPublicUrl(filePath);

    return publicUrl;
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files?.length) return;

    const remainingSlots = MAX_TOTAL_ASSETS - assets.length;
    if (files.length > remainingSlots) {
      toast.error(`Máximo de ${MAX_TOTAL_ASSETS} imagens no total. Você pode adicionar mais ${remainingSlots}.`);
      return;
    }

    setIsUploading(true);
    const newUrls: string[] = [];

    for (const file of Array.from(files)) {
      const url = await uploadFile(file);
      if (url) newUrls.push(url);
    }

    if (newUrls.length > 0) {
      onAssetsChange([...assets, ...newUrls]);
      toast.success(`${newUrls.length} imagem(s) enviada(s)`);
    }
    setIsUploading(false);
    if (inputRef.current) inputRef.current.value = '';
  };

  const removeAsset = (index: number) => {
    const newAssets = [...assets];
    newAssets.splice(index, 1);
    onAssetsChange(newAssets);
  };

  return (
    <div className="space-y-4 p-4 border rounded-lg">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <ImageIcon className="h-4 w-4 text-primary" />
          <Label className="font-semibold">Assets da Marca (opcional)</Label>
        </div>
        <span className="text-xs text-muted-foreground">
          {assets.length}/{MAX_TOTAL_ASSETS} imagens
        </span>
      </div>
      <p className="text-xs text-muted-foreground -mt-2">
        Envie logotipos, produtos, ambientes ou qualquer referência visual. 
        A IA usará como orientação para gerar o conteúdo.
      </p>

      {/* Asset Grid */}
      <div className="flex flex-wrap gap-2">
        {assets.map((url, index) => (
          <div key={index} className="relative group">
            <img 
              src={url} 
              alt={`Asset ${index + 1}`} 
              className="h-16 w-16 object-cover rounded-lg border"
            />
            <button
              type="button"
              onClick={() => removeAsset(index)}
              className="absolute -top-2 -right-2 h-5 w-5 bg-destructive text-destructive-foreground rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        ))}
        
        {assets.length < MAX_TOTAL_ASSETS && (
          <div 
            onClick={() => inputRef.current?.click()}
            className="h-16 w-16 border-2 border-dashed rounded-lg flex items-center justify-center cursor-pointer hover:border-primary transition-colors"
          >
            {isUploading ? (
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            ) : (
              <Upload className="h-5 w-5 text-muted-foreground" />
            )}
          </div>
        )}
        
        <input
          ref={inputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          multiple
          onChange={handleUpload}
          className="hidden"
        />
      </div>

      <p className="text-xs text-muted-foreground">
        💡 Tipos sugeridos: logotipo, fotos de produto, ambiente/cenário, paleta de cores
      </p>
    </div>
  );
}
