/**
 * Campaign Pricing Calculator
 * Uses influencer's configured pricing table for campaign cost calculation
 */

import { PricingWithEffective } from "@/hooks/useInfluencerPricing";

export type PublishFrequency = "once" | "weekly" | "3x_week" | "daily";

export interface CampaignContentConfig {
  feedPosts: number;
  stories: number;
  useFeedStoriesPack: boolean;
  videoShort: number;
  videoMedium: number;
  videoLong: number;
}

export interface FrequencyConfig {
  frequency: PublishFrequency;
  durationWeeks: number;
}

export interface InfluencerCampaignCost {
  influencerId: string;
  influencerName: string;
  pricing: PricingWithEffective;
  contentCosts: {
    feedPosts: number;
    stories: number;
    feedStoriesPack: number;
    videoShort: number;
    videoMedium: number;
    videoLong: number;
  };
  totalPublications: number;
  subtotal: number;
}

export interface CampaignCostSummary {
  influencerCosts: InfluencerCampaignCost[];
  totalCost: number;
  totalPublications: number;
  averageCostPerPublication: number;
}

// Get multiplier based on frequency
export function getFrequencyMultiplier(frequency: PublishFrequency, durationWeeks: number): number {
  switch (frequency) {
    case "once":
      return 1;
    case "weekly":
      return durationWeeks;
    case "3x_week":
      return durationWeeks * 3;
    case "daily":
      return durationWeeks * 7;
    default:
      return 1;
  }
}

// Get frequency label
export function getFrequencyLabel(frequency: PublishFrequency): string {
  switch (frequency) {
    case "once":
      return "Publicação única";
    case "weekly":
      return "1x por semana";
    case "3x_week":
      return "3x por semana";
    case "daily":
      return "Diário";
    default:
      return frequency;
  }
}

// Calculate cost for a single influencer
export function calculateInfluencerCampaignCost(
  influencerName: string,
  pricing: PricingWithEffective,
  content: CampaignContentConfig,
  frequencyConfig: FrequencyConfig
): InfluencerCampaignCost {
  const multiplier = getFrequencyMultiplier(frequencyConfig.frequency, frequencyConfig.durationWeeks);
  
  const contentCosts = {
    feedPosts: 0,
    stories: 0,
    feedStoriesPack: 0,
    videoShort: 0,
    videoMedium: 0,
    videoLong: 0,
  };

  // Calculate based on whether pack is used
  if (content.useFeedStoriesPack && content.feedPosts > 0 && content.stories > 0) {
    // Use pack pricing for the base, then add extras
    const packCount = Math.min(content.feedPosts, content.stories);
    contentCosts.feedStoriesPack = packCount * pricing.effective_feed_stories_pack * multiplier;
    
    // Extra posts beyond pack
    const extraPosts = content.feedPosts - packCount;
    if (extraPosts > 0) {
      contentCosts.feedPosts = extraPosts * pricing.effective_feed_post * multiplier;
    }
    
    // Extra stories beyond pack
    const extraStories = content.stories - packCount;
    if (extraStories > 0) {
      contentCosts.stories = extraStories * pricing.effective_story * multiplier;
    }
  } else {
    // Individual pricing
    contentCosts.feedPosts = content.feedPosts * pricing.effective_feed_post * multiplier;
    contentCosts.stories = content.stories * pricing.effective_story * multiplier;
  }

  // Video content
  contentCosts.videoShort = content.videoShort * pricing.effective_video_short * multiplier;
  contentCosts.videoMedium = content.videoMedium * pricing.effective_video_medium * multiplier;
  contentCosts.videoLong = content.videoLong * pricing.effective_video_long * multiplier;

  const totalPublications = (
    content.feedPosts + 
    content.stories + 
    content.videoShort + 
    content.videoMedium + 
    content.videoLong
  ) * multiplier;

  const subtotal = Object.values(contentCosts).reduce((acc, val) => acc + val, 0);

  return {
    influencerId: pricing.influencer_id,
    influencerName,
    pricing,
    contentCosts,
    totalPublications,
    subtotal: Math.round(subtotal * 100) / 100,
  };
}

// Calculate total campaign cost across all influencers
export function calculateCampaignCost(
  influencerCosts: InfluencerCampaignCost[]
): CampaignCostSummary {
  const totalCost = influencerCosts.reduce((acc, ic) => acc + ic.subtotal, 0);
  const totalPublications = influencerCosts.reduce((acc, ic) => acc + ic.totalPublications, 0);
  
  return {
    influencerCosts,
    totalCost: Math.round(totalCost * 100) / 100,
    totalPublications,
    averageCostPerPublication: totalPublications > 0 
      ? Math.round((totalCost / totalPublications) * 100) / 100 
      : 0,
  };
}

// Format cost breakdown for display
export function formatCampaignCostBreakdown(summary: CampaignCostSummary): string {
  const lines: string[] = [];
  
  summary.influencerCosts.forEach(ic => {
    lines.push(`${ic.influencerName}: R$ ${ic.subtotal.toFixed(2)} (${ic.totalPublications} publicações)`);
  });
  
  lines.push(`---`);
  lines.push(`Total: R$ ${summary.totalCost.toFixed(2)}`);
  lines.push(`Custo médio por publicação: R$ ${summary.averageCostPerPublication.toFixed(2)}`);
  
  return lines.join('\n');
}
