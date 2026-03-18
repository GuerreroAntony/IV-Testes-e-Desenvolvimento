import { type CrmQuote } from "@/hooks/useCrmQuotes";
import { type CrmLead } from "@/hooks/useCrmLeads";
import { Badge } from "@/components/ui/badge";
import { Sparkles, Users, Video, ImageIcon, Layers, Megaphone } from "lucide-react";

interface QuoteImageCardProps {
  quote: CrmQuote;
  lead: CrmLead;
  clientLogoUrl?: string | null;
}

const AGENCY_LOGO_URL = "https://xsnctpdzlffqhvzauxnf.supabase.co/storage/v1/object/public/campaign-assets/brand%2Finfluencers-virtuais-logo.png";

export function QuoteImageCard({ quote, lead, clientLogoUrl }: QuoteImageCardProps) {
  const deliverables = quote.included_deliverables || {};
  const price = quote.override_price_brl || quote.monthly_price_brl;

  const formatCurrency = (val: number) =>
    new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(val);

  const influencerCount = (deliverables as any)?.influencer_count || 0;
  const posts = (deliverables as any)?.posts_month || 0;
  const stories = (deliverables as any)?.stories_month || 0;
  const videos = (deliverables as any)?.videos_month || 0;
  const paidTraffic = (deliverables as any)?.paid_traffic_monthly || 0;
  const internalAssets = (deliverables as any)?.internal_campaign_assets || 0;
  const agencyAssets = (deliverables as any)?.agency_internal_assets || 0;
  const totalAgencyArts = internalAssets + agencyAssets;
  const discountPct = (deliverables as any)?.discount_percent || 0;

  // Build deliverable items to display
  const deliverableItems: { icon: React.ReactNode; value: string; label: string }[] = [];
  if (influencerCount > 0) deliverableItems.push({ icon: <Users className="h-3.5 w-3.5 text-amber-400" />, value: String(influencerCount), label: `Influencer${influencerCount > 1 ? 's' : ''}` });
  if (posts > 0) deliverableItems.push({ icon: <ImageIcon className="h-3.5 w-3.5 text-amber-400" />, value: String(posts), label: "Posts/mês" });
  if (stories > 0) deliverableItems.push({ icon: <Layers className="h-3.5 w-3.5 text-amber-400" />, value: String(stories), label: "Stories/mês" });
  if (videos > 0) deliverableItems.push({ icon: <Video className="h-3.5 w-3.5 text-amber-400" />, value: String(videos), label: "Vídeos/mês" });
  if (totalAgencyArts > 0) deliverableItems.push({ icon: <Sparkles className="h-3.5 w-3.5 text-amber-400" />, value: String(totalAgencyArts), label: "Artes agência" });
  if (paidTraffic > 0) deliverableItems.push({ icon: <Megaphone className="h-3.5 w-3.5 text-amber-400" />, value: formatCurrency(paidTraffic), label: "Tráfego pago" });

  return (
    <div data-quote-id={quote.id} className="w-full max-w-[480px] mx-auto rounded-2xl overflow-hidden shadow-2xl border border-border/30 bg-[#0a0f1c]">
      {/* AI Image — hero area, no text overlay on image itself */}
      <div className="relative">
        <img
          src={quote.ai_quote_image_url!}
          alt="Arte da proposta"
          className="w-full h-auto"
          crossOrigin="anonymous"
        />
        {/* Subtle gradient at bottom of image to blend into dark panel */}
        <div className="absolute bottom-0 left-0 right-0 h-16 bg-gradient-to-t from-[#0a0f1c] to-transparent" />

        {/* Top logos row — stays on the image */}
        <div className="absolute top-4 left-4 right-4 flex items-center justify-between">
          <img
            src={AGENCY_LOGO_URL}
            alt="Influencers Virtuais"
            className="h-14 w-auto object-contain drop-shadow-lg"
            crossOrigin="anonymous"
          />
          {clientLogoUrl && (
            <img
              src={clientLogoUrl}
              alt="Logo do cliente"
              className="h-12 w-auto max-w-[120px] object-contain drop-shadow-lg rounded bg-white/10 backdrop-blur-sm p-1"
              crossOrigin="anonymous"
            />
          )}
        </div>

        {/* Badge on top of image */}
        <div className="absolute left-4" style={{ top: '5.5rem' }}>
          <div className="bg-amber-500/90 backdrop-blur-sm rounded-md px-3 py-1.5 flex items-center gap-1.5">
            <Sparkles className="h-3 w-3 text-white" />
            <span className="text-white text-[10px] font-semibold tracking-wide">PROPOSTA COMERCIAL</span>
          </div>
        </div>
      </div>

      {/* Info panel — separate from image, guaranteed readable */}
      <div className="p-5 space-y-4">
        {/* Client name */}
        <div>
          <p className="text-white/50 text-[10px] uppercase tracking-widest font-medium">Preparado para</p>
          <h3 className="text-white text-xl font-bold leading-tight mt-0.5">
            {lead.company_name || lead.full_name}
          </h3>
        </div>

        {/* Deliverables grid — clean rows */}
        {deliverableItems.length > 0 && (
          <div className="grid grid-cols-3 gap-2">
            {deliverableItems.map((item, i) => (
              <div key={i} className="bg-white/[0.06] rounded-lg p-2 text-center space-y-0.5">
                <div className="flex justify-center">{item.icon}</div>
                <p className="text-white text-sm font-bold leading-none">{item.value}</p>
                <p className="text-white/50 text-[9px] leading-none">{item.label}</p>
              </div>
            ))}
          </div>
        )}

        {/* Discount badge */}
        {discountPct > 0 && (
          <div className="bg-emerald-500/15 rounded-lg px-3 py-1.5 inline-flex items-center">
            <span className="text-emerald-400 text-xs font-bold">🏷️ {discountPct}% OFF</span>
          </div>
        )}

        {/* Extra negotiations */}
        {((deliverables as any)?.extra_negotiations || quote.commercial_notes) && (
          <div className="bg-white/[0.06] rounded-lg px-3 py-2">
            <p className="text-white/60 text-[10px] italic whitespace-pre-wrap">📝 {(deliverables as any)?.extra_negotiations || quote.commercial_notes}</p>
          </div>
        )}

        {/* Price section */}
        <div className="flex items-end justify-between border-t border-white/10 pt-3">
          <div>
            <p className="text-white/40 text-[10px]">Investimento mensal</p>
            <p className="text-white text-2xl font-extrabold tracking-tight">
              {formatCurrency(price)}
              <span className="text-white/40 text-sm font-normal ml-1">/mês</span>
            </p>
          </div>
          <div className="text-right">
            <p className="text-white/40 text-[10px]">Setup</p>
            {quote.setup_fee_brl && quote.setup_fee_brl > 0 ? (
              <p className="text-white text-sm font-semibold">{formatCurrency(quote.setup_fee_brl)}</p>
            ) : (
              <p className="text-emerald-400 text-sm font-semibold">🎁 Bônus</p>
            )}
          </div>
        </div>

        {/* Validity */}
        <p className="text-white/30 text-[9px] text-center">
          Proposta válida por {quote.validity_days} dias
        </p>
      </div>
    </div>
  );
}
