import { useState } from "react";
import { Upload, Link2, Plus, X, AlertTriangle, Image as ImageIcon, ExternalLink, Sparkles, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { validateB2CContent, getRemainingFreeGenerations } from "@/lib/contentValidation";
import { toast } from "sonner";

interface ExternalLink {
  type: 'website' | 'instagram' | 'menu' | 'landing' | 'other';
  url: string;
  label?: string;
}

export interface B2CCampaignFormData {
  companyDescription: string;
  companyImages: string[];
  externalLinks: ExternalLink[];
  campaignPrompt: string;
}

interface B2CCampaignFormProps {
  value: B2CCampaignFormData;
  onChange: (data: B2CCampaignFormData) => void;
  generationCount: number;
  onValidationError: (errors: string[]) => void;
  isPtBr?: boolean;
}

export const B2CCampaignForm = ({
  value,
  onChange,
  generationCount,
  onValidationError,
  isPtBr = true,
}: B2CCampaignFormProps) => {
  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const [newLink, setNewLink] = useState<ExternalLink>({ type: 'website', url: '' });
  const remainingGenerations = getRemainingFreeGenerations(generationCount);

  const handleCompanyDescriptionChange = (text: string) => {
    onChange({ ...value, companyDescription: text });
    // Clear validation errors when user edits
    if (validationErrors.length > 0) {
      setValidationErrors([]);
    }
  };

  const handleCampaignPromptChange = (text: string) => {
    onChange({ ...value, campaignPrompt: text });
    if (validationErrors.length > 0) {
      setValidationErrors([]);
    }
  };

  const handleAddLink = () => {
    if (!newLink.url) {
      toast.error(isPtBr ? "URL é obrigatória" : "URL is required");
      return;
    }
    
    try {
      new URL(newLink.url);
    } catch {
      toast.error(isPtBr ? "URL inválida" : "Invalid URL");
      return;
    }

    if (value.externalLinks.length >= 5) {
      toast.error(isPtBr ? "Máximo de 5 links permitidos" : "Maximum 5 links allowed");
      return;
    }

    onChange({
      ...value,
      externalLinks: [...value.externalLinks, { ...newLink }],
    });
    setNewLink({ type: 'website', url: '' });
  };

  const handleRemoveLink = (index: number) => {
    onChange({
      ...value,
      externalLinks: value.externalLinks.filter((_, i) => i !== index),
    });
  };

  const handleValidateContent = () => {
    const result = validateB2CContent(value.companyDescription, value.campaignPrompt);
    
    if (!result.isValid) {
      setValidationErrors(result.errors);
      onValidationError(result.errors);
      return false;
    }

    setValidationErrors([]);
    onValidationError([]);
    return true;
  };

  const linkTypeLabels: Record<string, string> = {
    website: isPtBr ? "Site" : "Website",
    instagram: "Instagram",
    menu: isPtBr ? "Cardápio" : "Menu",
    landing: "Landing Page",
    other: isPtBr ? "Outro" : "Other",
  };

  return (
    <div className="space-y-6">
      {/* Free generations indicator */}
      <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50 border">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-primary" />
          <span className="text-sm">
            {isPtBr ? "Gerações gratuitas restantes:" : "Free generations remaining:"}
          </span>
        </div>
        <Badge variant={remainingGenerations > 0 ? "default" : "destructive"}>
          {remainingGenerations}/2
        </Badge>
      </div>

      {/* Validation Errors Alert */}
      {validationErrors.length > 0 && (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>
            {isPtBr ? "Conteúdo Bloqueado" : "Content Blocked"}
          </AlertTitle>
          <AlertDescription>
            <ul className="list-disc pl-4 mt-2 space-y-1">
              {validationErrors.map((error, i) => (
                <li key={i}>{error}</li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      )}

      {/* Company/Product Description - REQUIRED */}
      <Card className="border-2 border-primary/30">
        <CardHeader className="pb-3">
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-full bg-primary/20 flex items-center justify-center">
              <Info className="h-4 w-4 text-primary" />
            </div>
            <div>
              <CardTitle className="text-base flex items-center gap-2">
                {isPtBr ? "Descrição da Empresa / Produto / Serviço" : "Company / Product / Service Description"}
                <Badge variant="default" className="text-xs">
                  {isPtBr ? "Obrigatório" : "Required"}
                </Badge>
              </CardTitle>
              <CardDescription className="text-xs">
                {isPtBr 
                  ? "Descreva sua empresa, produto ou serviço em detalhes" 
                  : "Describe your company, product or service in detail"}
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <Textarea
            value={value.companyDescription}
            onChange={(e) => handleCompanyDescriptionChange(e.target.value)}
            placeholder={isPtBr 
              ? "Ex: Padaria artesanal no centro de São Paulo, especializada em pães de fermentação natural. Trabalhamos com receitas tradicionais da família há 3 gerações. Nosso diferencial é o pão de fermentação longa (48h) e ingredientes 100% orgânicos..." 
              : "Ex: Artisan bakery in downtown, specialized in natural fermentation breads. We work with traditional family recipes for 3 generations..."}
            rows={5}
            className={validationErrors.length > 0 ? "border-destructive" : ""}
            onBlur={handleValidateContent}
          />
          <p className="text-xs text-muted-foreground">
            {value.companyDescription.length}/2000 {isPtBr ? "caracteres" : "characters"}
          </p>

          {/* Image Upload Section */}
          <div className="space-y-2">
            <Label className="text-sm flex items-center gap-2">
              <ImageIcon className="h-4 w-4" />
              {isPtBr ? "Imagens (logos, produtos, fotos)" : "Images (logos, products, photos)"}
            </Label>
            <div className="flex flex-wrap gap-2">
              {value.companyImages.map((img, i) => (
                <div key={i} className="relative group">
                  <img 
                    src={img} 
                    alt={`Upload ${i + 1}`} 
                    className="h-16 w-16 object-cover rounded-lg border"
                  />
                  <button
                    type="button"
                    onClick={() => onChange({
                      ...value,
                      companyImages: value.companyImages.filter((_, idx) => idx !== i),
                    })}
                    className="absolute -top-2 -right-2 h-5 w-5 rounded-full bg-destructive text-destructive-foreground flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-16 w-16 flex flex-col gap-1"
                disabled={value.companyImages.length >= 5}
              >
                <Upload className="h-4 w-4" />
                <span className="text-xs">Upload</span>
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              {isPtBr ? "Máximo 5 imagens" : "Maximum 5 images"}
            </p>
          </div>

          {/* External Links Section */}
          <div className="space-y-2">
            <Label className="text-sm flex items-center gap-2">
              <Link2 className="h-4 w-4" />
              {isPtBr ? "Links Externos" : "External Links"}
            </Label>
            
            {/* Existing links */}
            {value.externalLinks.length > 0 && (
              <div className="space-y-2">
                {value.externalLinks.map((link, i) => (
                  <div key={i} className="flex items-center gap-2 p-2 rounded-lg bg-muted/30">
                    <Badge variant="outline" className="text-xs">
                      {linkTypeLabels[link.type]}
                    </Badge>
                    <a 
                      href={link.url} 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="text-sm text-primary hover:underline flex items-center gap-1 flex-1 truncate"
                    >
                      {link.url}
                      <ExternalLink className="h-3 w-3 flex-shrink-0" />
                    </a>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => handleRemoveLink(i)}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
              </div>
            )}

            {/* Add new link */}
            <div className="flex gap-2">
              <Select
                value={newLink.type}
                onValueChange={(v: ExternalLink['type']) => setNewLink(l => ({ ...l, type: v }))}
              >
                <SelectTrigger className="w-32">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="website">{linkTypeLabels.website}</SelectItem>
                  <SelectItem value="instagram">Instagram</SelectItem>
                  <SelectItem value="menu">{linkTypeLabels.menu}</SelectItem>
                  <SelectItem value="landing">Landing Page</SelectItem>
                  <SelectItem value="other">{linkTypeLabels.other}</SelectItem>
                </SelectContent>
              </Select>
              <Input
                value={newLink.url}
                onChange={(e) => setNewLink(l => ({ ...l, url: e.target.value }))}
                placeholder="https://..."
                className="flex-1"
              />
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={handleAddLink}
                disabled={value.externalLinks.length >= 5}
              >
                <Plus className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Campaign Prompt - REQUIRED */}
      <Card className="border-2 border-primary/30">
        <CardHeader className="pb-3">
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-full bg-primary/20 flex items-center justify-center">
              <Sparkles className="h-4 w-4 text-primary" />
            </div>
            <div>
              <CardTitle className="text-base flex items-center gap-2">
                {isPtBr ? "Descrição da Campanha" : "Campaign Description"}
                <Badge variant="default" className="text-xs">
                  {isPtBr ? "Obrigatório" : "Required"}
                </Badge>
              </CardTitle>
              <CardDescription className="text-xs">
                {isPtBr 
                  ? "O que você quer alcançar com essa campanha?" 
                  : "What do you want to achieve with this campaign?"}
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <Textarea
            value={value.campaignPrompt}
            onChange={(e) => handleCampaignPromptChange(e.target.value)}
            placeholder={isPtBr 
              ? "Ex: Quero divulgar meu novo pão de fermentação longa para pessoas que buscam alimentação saudável. O tom deve ser acolhedor e caseiro, destacando a qualidade e tradição familiar. O objetivo é aumentar visitas à loja e pedidos pelo WhatsApp." 
              : "Ex: I want to promote my new long-fermentation bread to people seeking healthy food. The tone should be warm and homey, highlighting quality and family tradition."}
            rows={4}
            className={validationErrors.length > 0 ? "border-destructive" : ""}
            onBlur={handleValidateContent}
          />
          <p className="text-xs text-muted-foreground mt-2">
            {value.campaignPrompt.length}/1000 {isPtBr ? "caracteres" : "characters"}
          </p>
        </CardContent>
      </Card>

      {/* Remaining generations warning */}
      {remainingGenerations === 0 && (
        <Alert>
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>
            {isPtBr ? "Limite de Gerações Gratuitas" : "Free Generation Limit"}
          </AlertTitle>
          <AlertDescription>
            {isPtBr 
              ? "Você atingiu o limite de 2 gerações gratuitas. Adquira créditos para continuar gerando conteúdo." 
              : "You've reached the limit of 2 free generations. Purchase credits to continue generating content."}
          </AlertDescription>
        </Alert>
      )}
    </div>
  );
};
