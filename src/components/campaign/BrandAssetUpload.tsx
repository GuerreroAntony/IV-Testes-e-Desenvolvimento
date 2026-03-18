import { useState, useRef } from "react";
import { Upload, X, Image as ImageIcon, FileImage, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useLanguage } from "@/contexts/LanguageContext";

interface BrandAssetUploadProps {
  logoUrl: string | null;
  productImages: string[];
  onLogoChange: (url: string | null) => void;
  onProductImagesChange: (urls: string[]) => void;
  campaignId?: string;
}

export function BrandAssetUpload({
  logoUrl,
  productImages,
  onLogoChange,
  onProductImagesChange,
  campaignId,
}: BrandAssetUploadProps) {
  const { language } = useLanguage();
  const isPtBr = language === 'pt-BR';
  const [isUploadingLogo, setIsUploadingLogo] = useState(false);
  const [isUploadingProduct, setIsUploadingProduct] = useState(false);
  const logoInputRef = useRef<HTMLInputElement>(null);
  const productInputRef = useRef<HTMLInputElement>(null);

  const uploadFile = async (file: File, type: 'logo' | 'product'): Promise<string | null> => {
    const fileExt = file.name.split('.').pop();
    const fileName = `${type}_${Date.now()}_${Math.random().toString(36).substring(7)}.${fileExt}`;
    const filePath = `${campaignId || 'temp'}/${fileName}`;

    const { error: uploadError } = await supabase.storage
      .from('brand-assets')
      .upload(filePath, file);

    if (uploadError) {
      console.error('Upload error:', uploadError);
      toast.error(isPtBr ? 'Erro ao fazer upload' : 'Upload failed');
      return null;
    }

    const { data: { publicUrl } } = supabase.storage
      .from('brand-assets')
      .getPublicUrl(filePath);

    return publicUrl;
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploadingLogo(true);
    const url = await uploadFile(file, 'logo');
    if (url) {
      onLogoChange(url);
      toast.success(isPtBr ? 'Logo enviado' : 'Logo uploaded');
    }
    setIsUploadingLogo(false);
    if (logoInputRef.current) logoInputRef.current.value = '';
  };

  const handleProductUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files?.length) return;

    setIsUploadingProduct(true);
    const newUrls: string[] = [];

    for (const file of Array.from(files)) {
      const url = await uploadFile(file, 'product');
      if (url) newUrls.push(url);
    }

    if (newUrls.length > 0) {
      onProductImagesChange([...productImages, ...newUrls]);
      toast.success(isPtBr 
        ? `${newUrls.length} imagem(s) enviada(s)` 
        : `${newUrls.length} image(s) uploaded`);
    }
    setIsUploadingProduct(false);
    if (productInputRef.current) productInputRef.current.value = '';
  };

  const removeLogo = () => {
    onLogoChange(null);
  };

  const removeProductImage = (index: number) => {
    const newImages = [...productImages];
    newImages.splice(index, 1);
    onProductImagesChange(newImages);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 mb-2">
        <FileImage className="h-4 w-4 text-primary" />
        <Label className="font-semibold">
          {isPtBr ? "Ativos da Marca" : "Brand Assets"}
        </Label>
      </div>
      <p className="text-xs text-muted-foreground -mt-2">
        {isPtBr 
          ? "Envie imagens para a IA gerar conteúdo mais fiel à realidade da marca" 
          : "Upload images so AI can generate content true to your brand"}
      </p>

      {/* Logo Upload */}
      <div className="space-y-2">
        <Label className="text-sm">{isPtBr ? "Logotipo" : "Logo"}</Label>
        <div className="flex items-center gap-3">
          {logoUrl ? (
            <div className="relative group">
              <img 
                src={logoUrl} 
                alt="Logo" 
                className="h-16 w-16 object-contain rounded-lg border bg-white"
              />
              <button
                onClick={removeLogo}
                className="absolute -top-2 -right-2 h-5 w-5 bg-destructive text-destructive-foreground rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          ) : (
            <div 
              onClick={() => logoInputRef.current?.click()}
              className="h-16 w-16 border-2 border-dashed rounded-lg flex items-center justify-center cursor-pointer hover:border-primary transition-colors"
            >
              {isUploadingLogo ? (
                <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
              ) : (
                <Upload className="h-5 w-5 text-muted-foreground" />
              )}
            </div>
          )}
          <input
            ref={logoInputRef}
            type="file"
            accept="image/*"
            onChange={handleLogoUpload}
            className="hidden"
          />
        </div>
      </div>

      {/* Product Images Upload */}
      <div className="space-y-2">
        <Label className="text-sm">
          {isPtBr ? "Imagens do Produto/Serviço" : "Product/Service Images"}
        </Label>
        <div className="flex flex-wrap gap-2">
          {productImages.map((url, index) => (
            <div key={index} className="relative group">
              <img 
                src={url} 
                alt={`Product ${index + 1}`} 
                className="h-16 w-16 object-cover rounded-lg border"
              />
              <button
                onClick={() => removeProductImage(index)}
                className="absolute -top-2 -right-2 h-5 w-5 bg-destructive text-destructive-foreground rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          ))}
          <div 
            onClick={() => productInputRef.current?.click()}
            className="h-16 w-16 border-2 border-dashed rounded-lg flex items-center justify-center cursor-pointer hover:border-primary transition-colors"
          >
            {isUploadingProduct ? (
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            ) : (
              <ImageIcon className="h-5 w-5 text-muted-foreground" />
            )}
          </div>
          <input
            ref={productInputRef}
            type="file"
            accept="image/*"
            multiple
            onChange={handleProductUpload}
            className="hidden"
          />
        </div>
        <p className="text-xs text-muted-foreground">
          {isPtBr 
            ? "Adicione fotos do produto, espaço físico ou material visual de referência" 
            : "Add photos of products, physical space, or reference visual material"}
        </p>
      </div>
    </div>
  );
}
