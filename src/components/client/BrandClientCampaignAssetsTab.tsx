import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Palette } from "lucide-react";
import { useCampaignAssets } from "@/hooks/useCampaignAssets";
import { CampaignAssetCard } from "@/components/campaign/CampaignAssetCard";

interface BrandClientCampaignAssetsTabProps {
  brandClientId: string;
}

export function BrandClientCampaignAssetsTab({ brandClientId }: BrandClientCampaignAssetsTabProps) {
  const { data: assets, isLoading } = useCampaignAssets(brandClientId);

  if (isLoading) {
    return (
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <Card key={i}>
            <Skeleton className="aspect-square" />
            <CardContent className="p-3 space-y-2">
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-3 w-1/2" />
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  if (!assets || assets.length === 0) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center py-12">
          <Palette className="h-12 w-12 text-muted-foreground mb-4" />
          <h3 className="text-lg font-medium mb-2">Nenhuma arte de campanha</h3>
          <p className="text-muted-foreground text-center max-w-md">
            As artes geradas em campanhas internas deste cliente aparecerão aqui
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          {assets.length} {assets.length === 1 ? 'arte' : 'artes'} geradas
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {assets.map(asset => (
          <CampaignAssetCard key={asset.id} asset={asset} showClient={false} />
        ))}
      </div>
    </div>
  );
}
