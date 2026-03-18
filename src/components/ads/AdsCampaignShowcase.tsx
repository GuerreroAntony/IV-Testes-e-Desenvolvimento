import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { NicheBadge } from "@/components/ui/NicheBadge";

// Import demo campaign images
import pizzahutImage from "@/assets/demo-campaigns/pizzahut-luca.png";
import krispykremeImage from "@/assets/demo-campaigns/krispykreme-ana.png";
import morumbiImage from "@/assets/demo-campaigns/morumbi-sofia.png";
import volkswagenImage from "@/assets/demo-campaigns/volkswagen-daniel.png";

type CampaignRow = {
  id: string;
  name: string;
  brand_name: string | null;
  brand_segment: string | null;
  objective: string | null;
  created_at: string;
  campaign_type: string;
  generated_at: string | null;
};

// Fallback demo campaigns with static images
const DEMO_CAMPAIGNS = [
  {
    id: "demo-pizzahut",
    brand_name: "Pizza Hut",
    brand_segment: "Alimentação",
    objective: "Divulgar a nova pizza artesanal com borda recheada",
    items: [
      {
        id: "demo-pizzahut-1",
        image: pizzahutImage,
        influencer: {
          name: "Luca Moretti",
          handle: "lucamoretti.food",
          niche: "Food",
        },
        caption: "Tem coisa melhor do que aquele queijo puxando na hora de morder?",
      },
    ],
  },
  {
    id: "demo-krispykreme",
    brand_name: "Krispy Kreme",
    brand_segment: "Alimentação",
    objective: "Promover momentos especiais em família com donuts glazed",
    items: [
      {
        id: "demo-krispykreme-1",
        image: krispykremeImage,
        influencer: {
          name: "Ana Ribeiro",
          handle: "anaribeiro.mae",
          niche: "Parenthood",
        },
        caption: "Esses momentos simples são os mais valiosos",
      },
    ],
  },
  {
    id: "demo-morumbi",
    brand_name: "MorumbiShopping",
    brand_segment: "Varejo",
    objective: "Divulgar a 6ª expansão do shopping mais sofisticado de SP",
    items: [
      {
        id: "demo-morumbi-1",
        image: morumbiImage,
        influencer: {
          name: "Sofia Martins",
          handle: "sofiamartins.style",
          niche: "Fashion",
        },
        caption: "Shopping mais amado de SP ficou ainda mais completo",
      },
    ],
  },
  {
    id: "demo-volkswagen",
    brand_name: "Volkswagen",
    brand_segment: "Automotivo",
    objective: "Celebrar os 70 anos da Volkswagen no Brasil",
    items: [
      {
        id: "demo-volkswagen-1",
        image: volkswagenImage,
        influencer: {
          name: "Daniel Rocha",
          handle: "danielrocha.viver",
          niche: "Lifestyle",
        },
        caption: "70 anos de história, inovação e paixão pelo Brasil",
      },
    ],
  },
];

// Demo content card component - display only, no click
function DemoContentCard({
  item,
}: {
  item: (typeof DEMO_CAMPAIGNS)[0]["items"][0];
}) {
  return (
    <div className="group relative overflow-hidden rounded-xl bg-muted aspect-[4/5]">
      <img
        src={item.image}
        alt={item.caption}
        className="w-full h-full object-cover"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent opacity-80" />
      
      {/* Influencer info overlay */}
      <div className="absolute bottom-0 left-0 right-0 p-3">
        <div className="flex items-center gap-2 mb-2">
          <div className="w-6 h-6 rounded-full bg-primary/20 flex items-center justify-center text-xs font-bold text-primary-foreground">
            {item.influencer.name.charAt(0)}
          </div>
          <span className="text-white text-xs font-medium truncate">
            @{item.influencer.handle}
          </span>
        </div>
        <p className="text-white/90 text-xs line-clamp-2">{item.caption}</p>
      </div>
      
      {/* Niche badge */}
      <div className="absolute top-2 left-2">
        <NicheBadge niche={item.influencer.niche as any} />
      </div>
    </div>
  );
}

export function AdsCampaignShowcase() {

  // Fetch Bruno Loves campaign image from DB
  const { data: brunoImage } = useQuery({
    queryKey: ["bruno-dodge-ram-image"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("content_items")
        .select("visual_asset_url")
        .eq("id", "c0000002-0001-4000-8000-000000000001")
        .single();
      
      if (error) return null;
      return data?.visual_asset_url || null;
    },
  });

  const { data: campaigns } = useQuery({
    queryKey: ["ads-b2c-campaigns"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("campaigns")
        .select("id,name,brand_name,brand_segment,objective,created_at,campaign_type,generated_at")
        .eq("campaign_type", "B2C")
        .not("id", "like", "a0000001-%") // Exclude demo campaigns from DB query
        .order("created_at", { ascending: false })
        .limit(6);

      if (error) throw error;
      return (data || []) as CampaignRow[];
    },
  });

  const { data: campaignContent } = useQuery({
    queryKey: ["ads-b2c-campaigns-content", campaigns?.map((c) => c.id).join(",")],
    queryFn: async () => {
      if (!campaigns?.length) return [] as Array<{ campaign: CampaignRow; items: any[] }>;

      const results = await Promise.all(
        campaigns.map(async (c) => {
          const { data, error } = await supabase
            .from("content_items")
            .select(
              `
              id, type, format, status, created_at, language,
              visual_status, visual_asset_url, visual_error, visual_locked, visual_seed,
              video_status, video_asset_url, video_error, video_duration_seconds,
              platform_targets, influencer_id,
              influencer:influencers!content_items_influencer_id_fkey(id, name, handle, niche, profile_photo_url)
            `
            )
            .eq("campaign_id", c.id)
            .or("visual_asset_url.neq.null,video_asset_url.neq.null")
            .order("created_at", { ascending: false })
            .limit(6);

          if (error) throw error;

          const list = (data || []) as any[];
          const videos = list.filter((i) => typeof i.video_asset_url === "string" && i.video_asset_url.toLowerCase().includes(".mp4"));
          const rest = list.filter((i) => !(typeof i.video_asset_url === "string" && i.video_asset_url.toLowerCase().includes(".mp4")));
          const curated = [...videos.slice(0, 1), ...rest].slice(0, 2);

          return { campaign: c, items: curated };
        })
      );

      return results.filter((r) => r.items.length > 0);
    },
    enabled: !!campaigns?.length,
  });

  const dbRows = useMemo(() => campaignContent || [], [campaignContent]);

  // Prepare demo campaigns with dynamic Bruno image
  const demoCampaignsWithImages = useMemo(() => {
    return DEMO_CAMPAIGNS.map(campaign => {
      if (campaign.id === "demo-dodgeram-bruno" && brunoImage) {
        return {
          ...campaign,
          items: campaign.items.map(item => ({
            ...item,
            image: brunoImage,
          })),
        };
      }
      return campaign;
    }).filter(campaign => {
      // Only show Bruno campaign if image is available
      if (campaign.id === "demo-dodgeram-bruno") {
        return !!brunoImage;
      }
      return true;
    });
  }, [brunoImage]);

  // Always show demo campaigns if no real campaigns exist
  const showDemoFallback = dbRows.length === 0;

  return (
    <section className="py-20 md:py-24 px-4 bg-background">
      <div className="max-w-7xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center mb-12"
        >
          <h2 className="text-3xl md:text-5xl font-bold text-foreground">Inúmeras possibilidades de campanhas!</h2>
          <p className="mt-3 text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto">
            Posts e vídeos reais, prontos para engajar. Veja alguns exemplos:
          </p>
        </motion.div>

        {/* Demo campaigns grid - always show if no DB content */}
        {showDemoFallback && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {demoCampaignsWithImages.map((campaign, idx) => (
              <motion.div
                key={campaign.id}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: Math.min(0.3, idx * 0.08) }}
              >
                <Card className="border-border bg-card overflow-hidden hover:border-primary/50 transition-colors">
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between gap-3 mb-4">
                      <div className="min-w-0">
                        <p className="text-lg font-bold text-foreground truncate">{campaign.brand_name}</p>
                        <p className="text-muted-foreground text-sm line-clamp-1">{campaign.objective}</p>
                      </div>
                      <Badge variant="secondary" className="bg-secondary text-secondary-foreground border-0 shrink-0">
                        {campaign.brand_segment}
                      </Badge>
                    </div>

                    <div className="grid grid-cols-1 gap-3">
                      {campaign.items.map((item) => (
                        <DemoContentCard
                          key={item.id}
                          item={item}
                        />
                      ))}
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>
        )}

        {/* Real campaigns from DB */}
        {!showDemoFallback && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {dbRows.map(({ campaign, items }, idx) => (
              <motion.div
                key={campaign.id}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: Math.min(0.3, idx * 0.08) }}
              >
                <Card className="border-border bg-card overflow-hidden">
                  <CardContent className="p-6">
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <p className="text-xl font-bold text-foreground truncate">{campaign.brand_name || campaign.name}</p>
                        <p className="text-muted-foreground mt-1 line-clamp-2">{campaign.objective || "Campanha em execução"}</p>
                      </div>
                      {campaign.brand_segment && (
                        <Badge variant="secondary" className="bg-secondary text-secondary-foreground border-0">
                          {campaign.brand_segment}
                        </Badge>
                      )}
                    </div>

                    <div className="mt-5 grid grid-cols-2 gap-3">
                      {items.map((item) => (
                        <div
                          key={item.id}
                          className="group relative overflow-hidden rounded-xl bg-muted aspect-[4/5]"
                        >
                          {item.visual_asset_url && (
                            <img
                              src={item.visual_asset_url}
                              alt="Campaign content"
                              className="w-full h-full object-cover"
                            />
                          )}
                          {item.video_asset_url && (
                            <video
                              src={item.video_asset_url}
                              className="w-full h-full object-cover"
                              autoPlay
                              muted
                              loop
                              playsInline
                              preload="metadata"
                            />
                          )}
                          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent opacity-80" />
                          <div className="absolute bottom-2 left-2">
                            {item.influencer && (
                              <span className="text-white text-xs font-medium">
                                @{item.influencer.handle}
                              </span>
                            )}
                          </div>
                          {item.influencer?.niche && (
                            <div className="absolute top-2 left-2">
                              <NicheBadge niche={item.influencer.niche} />
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
