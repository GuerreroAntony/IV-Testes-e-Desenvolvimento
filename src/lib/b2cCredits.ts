/**
 * B2C Credits System
 * 1 credit = 1 real (symbolic value)
 */

// Base costs for different content types (in credits/reais)
export const CONTENT_TYPE_COSTS = {
  FeedPost: 3,
  Story: 1,
  VideoShort: 5,
  ReelVideo: 5,
} as const;

// Multipliers based on influencer tier
export const TIER_MULTIPLIERS = {
  nano: 0.5,      // <1k followers
  micro: 1.0,     // 1k-10k
  small: 1.5,     // 10k-50k
  medium: 2.5,    // 50k-300k
  large: 4.0,     // 300k-1M
  mega: 6.0,      // >1M
} as const;

// Action costs
export const ACTION_COSTS = {
  generateCampaign: 5,        // Base cost to generate
  regenerateCampaign: 10,     // After free limit
  scheduleCampaign: 2,        // Base scheduling fee
} as const;

export type ContentType = keyof typeof CONTENT_TYPE_COSTS;
export type InfluencerTier = keyof typeof TIER_MULTIPLIERS;

export interface InfluencerCostData {
  influencerId: string;
  influencerName: string;
  tier: InfluencerTier;
  followerCount: number;
  estimatedReach: number;
}

export interface ContentCostItem {
  contentType: ContentType;
  count: number;
  baseCost: number;
  multiplier: number;
  totalCost: number;
}

export interface InfluencerCostBreakdown {
  influencer: InfluencerCostData;
  contents: ContentCostItem[];
  subtotal: number;
}

export interface CampaignCostEstimate {
  influencerBreakdowns: InfluencerCostBreakdown[];
  actionCosts: {
    generation: number;
    scheduling: number;
  };
  contentSubtotal: number;
  actionsSubtotal: number;
  totalCost: number;
  estimatedReachTotal: number;
  costPerThousandReach: number;
}

/**
 * Determine influencer tier from follower count
 */
export function getTierFromFollowers(followerCount: number): InfluencerTier {
  if (followerCount < 1000) return 'nano';
  if (followerCount < 10000) return 'micro';
  if (followerCount < 50000) return 'small';
  if (followerCount < 300000) return 'medium';
  if (followerCount < 1000000) return 'large';
  return 'mega';
}

/**
 * Get tier display label
 */
export function getTierLabel(tier: InfluencerTier): string {
  const labels: Record<InfluencerTier, string> = {
    nano: 'Nano (<1K)',
    micro: 'Micro (1K-10K)',
    small: 'Pequeno (10K-50K)',
    medium: 'Médio (50K-300K)',
    large: 'Grande (300K-1M)',
    mega: 'Mega (>1M)',
  };
  return labels[tier];
}

/**
 * Calculate cost for a single content item
 */
export function calculateContentCost(
  contentType: ContentType,
  tier: InfluencerTier
): number {
  const baseCost = CONTENT_TYPE_COSTS[contentType] || CONTENT_TYPE_COSTS.FeedPost;
  const multiplier = TIER_MULTIPLIERS[tier];
  // Add slight variance for realism (±10%)
  const variance = 0.9 + Math.random() * 0.2;
  return Math.round(baseCost * multiplier * variance * 100) / 100;
}

/**
 * Calculate full campaign cost estimate
 */
export function calculateCampaignCost(
  influencers: InfluencerCostData[],
  postsPerInfluencer: number,
  reelsPerInfluencer: number,
  storiesPerInfluencer: number,
  isRegeneration: boolean = false
): CampaignCostEstimate {
  const influencerBreakdowns: InfluencerCostBreakdown[] = [];
  let contentSubtotal = 0;
  let estimatedReachTotal = 0;

  for (const influencer of influencers) {
    const contents: ContentCostItem[] = [];
    let influencerSubtotal = 0;

    // FeedPosts
    if (postsPerInfluencer > 0) {
      const baseCost = CONTENT_TYPE_COSTS.FeedPost;
      const multiplier = TIER_MULTIPLIERS[influencer.tier];
      const totalCost = Math.round(baseCost * multiplier * postsPerInfluencer * 100) / 100;
      contents.push({
        contentType: 'FeedPost',
        count: postsPerInfluencer,
        baseCost,
        multiplier,
        totalCost,
      });
      influencerSubtotal += totalCost;
    }

    // VideoShorts/Reels
    if (reelsPerInfluencer > 0) {
      const baseCost = CONTENT_TYPE_COSTS.VideoShort;
      const multiplier = TIER_MULTIPLIERS[influencer.tier];
      const totalCost = Math.round(baseCost * multiplier * reelsPerInfluencer * 100) / 100;
      contents.push({
        contentType: 'VideoShort',
        count: reelsPerInfluencer,
        baseCost,
        multiplier,
        totalCost,
      });
      influencerSubtotal += totalCost;
    }

    // Stories
    if (storiesPerInfluencer > 0) {
      const baseCost = CONTENT_TYPE_COSTS.Story;
      const multiplier = TIER_MULTIPLIERS[influencer.tier];
      const totalCost = Math.round(baseCost * multiplier * storiesPerInfluencer * 100) / 100;
      contents.push({
        contentType: 'Story',
        count: storiesPerInfluencer,
        baseCost,
        multiplier,
        totalCost,
      });
      influencerSubtotal += totalCost;
    }

    influencerBreakdowns.push({
      influencer,
      contents,
      subtotal: influencerSubtotal,
    });

    contentSubtotal += influencerSubtotal;
    estimatedReachTotal += influencer.estimatedReach;
  }

  const actionCosts = {
    generation: isRegeneration ? ACTION_COSTS.regenerateCampaign : ACTION_COSTS.generateCampaign,
    scheduling: ACTION_COSTS.scheduleCampaign * influencers.length,
  };

  const actionsSubtotal = actionCosts.generation + actionCosts.scheduling;
  const totalCost = Math.round((contentSubtotal + actionsSubtotal) * 100) / 100;
  
  const costPerThousandReach = estimatedReachTotal > 0 
    ? Math.round((totalCost / (estimatedReachTotal / 1000)) * 100) / 100
    : 0;

  return {
    influencerBreakdowns,
    actionCosts,
    contentSubtotal: Math.round(contentSubtotal * 100) / 100,
    actionsSubtotal,
    totalCost,
    estimatedReachTotal,
    costPerThousandReach,
  };
}

/**
 * Format credits as currency
 */
export function formatCredits(credits: number): string {
  return `R$ ${credits.toFixed(2).replace('.', ',')}`;
}

/**
 * Format credits as integer for display
 */
export function formatCreditsShort(credits: number): string {
  if (credits >= 1000) {
    return `${(credits / 1000).toFixed(1)}K`;
  }
  return Math.round(credits).toString();
}

/**
 * Check if user has sufficient credits
 */
export function hasSufficientCredits(balance: number, cost: number): boolean {
  return balance >= cost;
}

/**
 * Generate cost breakdown description for transaction log
 */
export function generateCostDescription(estimate: CampaignCostEstimate, campaignName: string): string {
  const influencerCount = estimate.influencerBreakdowns.length;
  const contentCount = estimate.influencerBreakdowns.reduce(
    (acc, b) => acc + b.contents.reduce((a, c) => a + c.count, 0),
    0
  );
  return `Campanha "${campaignName}": ${influencerCount} influenciador(es), ${contentCount} conteúdo(s)`;
}
