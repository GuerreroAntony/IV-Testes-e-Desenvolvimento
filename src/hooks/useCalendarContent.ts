import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCreatorAuth } from "@/contexts/CreatorAuthContext";
import { addDays, addMonths, format, startOfDay, startOfMonth, endOfMonth, parseISO, isBefore, isAfter } from "date-fns";
import { toast } from "sonner";

export interface CalendarItem {
  id: string;
  date: string; // YYYY-MM-DD
  type: 'FeedPost' | 'Story' | 'VideoShort' | 'ReplySuggestion';
  source: 'organic' | 'campaign';
  status: 'scheduled' | 'ready' | 'posted' | 'delivered' | 'draft';
  influencer: {
    id: string;
    name: string;
    handle: string;
    profile_photo_url: string | null;
  };
  campaign?: {
    id: string;
    name: string;
    brand_name: string | null;
  };
  content: {
    id: string;
    topic: string | null;
    caption: string | null;
    hashtags: string | null;
    visual_asset_url: string | null;
    video_asset_url: string | null;
  };
}

export interface CalendarDay {
  date: string;
  items: CalendarItem[];
  isToday: boolean;
  isPast: boolean;
  isLocked: boolean; // New field for subscription lock
}

export interface SubscriptionStatus {
  isActive: boolean;
  validUntil: Date | null;
  canAccessNextMonth: boolean;
  nextMonthStart: Date;
}

function mapContentStatus(status: string, publishedAt: string | null): CalendarItem['status'] {
  if (publishedAt) return 'posted';
  switch (status) {
    case 'Published': return 'delivered';
    case 'Scheduled': return 'scheduled';
    case 'Approved': return 'ready';
    default: return 'draft';
  }
}

/**
 * Check if subscription allows access to a specific date
 */
function canAccessDate(date: Date, subscriptionValidUntil: Date | null, subscriptionStatus: string | null): boolean {
  const today = startOfDay(new Date());
  const currentMonthEnd = endOfMonth(today);
  
  // Always allow current month
  if (isBefore(date, currentMonthEnd) || format(date, 'yyyy-MM') === format(today, 'yyyy-MM')) {
    return true;
  }
  
  // For future months, check subscription
  if (subscriptionStatus !== 'active') {
    return false;
  }
  
  if (!subscriptionValidUntil) {
    return false;
  }
  
  // Check if subscription covers the date's month
  const dateMonthStart = startOfMonth(date);
  return isAfter(subscriptionValidUntil, dateMonthStart) || 
         format(subscriptionValidUntil, 'yyyy-MM') === format(date, 'yyyy-MM');
}

/**
 * Hook to get subscription status for user's influencers
 */
export function useSubscriptionStatus() {
  const { user, isLoading: authLoading } = useCreatorAuth();
  
  return useQuery({
    queryKey: ["subscription-status", user?.id],
    queryFn: async (): Promise<SubscriptionStatus> => {
      if (!user) {
        return {
          isActive: false,
          validUntil: null,
          canAccessNextMonth: false,
          nextMonthStart: startOfMonth(addMonths(new Date(), 1)),
        };
      }
      
      // Get subscription info from user's influencers
      const { data: influencers, error } = await supabase
        .from("influencers")
        .select("subscription_status, subscription_valid_until")
        .eq("created_by", user.id)
        .is("deleted_at", null);
      
      if (error) throw error;
      
      const today = new Date();
      const nextMonthStart = startOfMonth(addMonths(today, 1));
      
      // Check if any influencer has active subscription covering next month
      const hasActiveSubscription = influencers?.some(inf => 
        inf.subscription_status === 'active' && 
        inf.subscription_valid_until && 
        isAfter(parseISO(inf.subscription_valid_until), nextMonthStart)
      ) || false;
      
      // Get the latest valid_until date
      const latestValidUntil = influencers?.reduce((latest, inf) => {
        if (!inf.subscription_valid_until) return latest;
        const validDate = parseISO(inf.subscription_valid_until);
        if (!latest || isAfter(validDate, latest)) return validDate;
        return latest;
      }, null as Date | null);
      
      return {
        isActive: influencers?.some(inf => inf.subscription_status === 'active') || false,
        validUntil: latestValidUntil,
        canAccessNextMonth: hasActiveSubscription,
        nextMonthStart,
      };
    },
    enabled: !!user && !authLoading,
    refetchInterval: 60000,
  });
}

/**
 * Hook to fetch calendar content for user's influencers (30 days)
 */
export function useCreatorCalendar() {
  const { user, isLoading: authLoading } = useCreatorAuth();
  
  return useQuery({
    queryKey: ["creator-calendar", user?.id],
    queryFn: async (): Promise<{ days: CalendarDay[]; subscriptionStatus: SubscriptionStatus }> => {
      if (!user) {
        return {
          days: [],
          subscriptionStatus: {
            isActive: false,
            validUntil: null,
            canAccessNextMonth: false,
            nextMonthStart: startOfMonth(addMonths(new Date(), 1)),
          },
        };
      }
      
      const today = startOfDay(new Date());
      const nextMonthStart = startOfMonth(addMonths(today, 1));
      
      // Get user's influencers with subscription info
      const { data: influencers, error: infError } = await supabase
        .from("influencers")
        .select("id, name, handle, profile_photo_url, posting_frequency, subscription_status, subscription_valid_until")
        .eq("created_by", user.id)
        .is("deleted_at", null);
      
      if (infError) throw infError;
      
      // Calculate subscription status
      const hasActiveSubscription = influencers?.some(inf => 
        inf.subscription_status === 'active' && 
        inf.subscription_valid_until && 
        isAfter(parseISO(inf.subscription_valid_until), nextMonthStart)
      ) || false;
      
      const latestValidUntil = influencers?.reduce((latest, inf) => {
        if (!inf.subscription_valid_until) return latest;
        const validDate = parseISO(inf.subscription_valid_until);
        if (!latest || isAfter(validDate, latest)) return validDate;
        return latest;
      }, null as Date | null);
      
      const subscriptionStatus: SubscriptionStatus = {
        isActive: influencers?.some(inf => inf.subscription_status === 'active') || false,
        validUntil: latestValidUntil,
        canAccessNextMonth: hasActiveSubscription,
        nextMonthStart,
      };
      
      if (!influencers || influencers.length === 0) {
        return {
          days: generateEmptyCalendar(today, 30, subscriptionStatus),
          subscriptionStatus,
        };
      }
      
      const influencerIds = influencers.map(i => i.id);
      const influencerMap = new Map(influencers.map(i => [i.id, i]));
      
      // Get content items for these influencers in the date range
      const { data: contentItems, error: contentError } = await supabase
        .from("content_items")
        .select(`
          id, type, topic, caption_v1, hashtags, status, 
          scheduled_at, published_at, day_key,
          visual_asset_url, video_asset_url,
          influencer_id, campaign_id,
          campaign:campaigns(id, name, brand_name)
        `)
        .in("influencer_id", influencerIds)
        .or(`scheduled_at.gte.${today.toISOString()},day_key.gte.${format(today, 'yyyy-MM-dd')}`)
        .order("scheduled_at", { ascending: true });
      
      if (contentError) throw contentError;
      
      // Build calendar days
      const calendarDays: CalendarDay[] = [];
      
      for (let i = 0; i < 30; i++) {
        const currentDate = addDays(today, i);
        const dateStr = format(currentDate, 'yyyy-MM-dd');
        
        // Check if this date is locked due to subscription
        const isLocked = !canAccessDate(currentDate, latestValidUntil, 
          influencers?.some(inf => inf.subscription_status === 'active') ? 'active' : null);
        
        const dayItems: CalendarItem[] = isLocked ? [] : (contentItems || [])
          .filter(item => {
            const itemDate = item.day_key || (item.scheduled_at ? format(parseISO(item.scheduled_at), 'yyyy-MM-dd') : null);
            return itemDate === dateStr;
          })
          .map(item => {
            const influencer = influencerMap.get(item.influencer_id);
            const campaign = item.campaign as any;
            
            return {
              id: item.id,
              date: dateStr,
              type: item.type as CalendarItem['type'],
              source: item.campaign_id ? 'campaign' : 'organic',
              status: mapContentStatus(item.status, item.published_at),
              influencer: {
                id: item.influencer_id,
                name: influencer?.name || 'Unknown',
                handle: influencer?.handle || 'unknown',
                profile_photo_url: influencer?.profile_photo_url || null,
              },
              campaign: campaign ? {
                id: campaign.id,
                name: campaign.name,
                brand_name: campaign.brand_name,
              } : undefined,
              content: {
                id: item.id,
                topic: item.topic,
                caption: item.caption_v1,
                hashtags: item.hashtags,
                visual_asset_url: item.visual_asset_url,
                video_asset_url: item.video_asset_url,
              },
            };
          });
        
        calendarDays.push({
          date: dateStr,
          items: dayItems,
          isToday: i === 0,
          isPast: false,
          isLocked,
        });
      }
      
      return { days: calendarDays, subscriptionStatus };
    },
    enabled: !!user && !authLoading,
    refetchInterval: 60000,
  });
}

/**
 * Hook to fetch campaign calendar for advertiser (30 days)
 */
export function useAdvertiserCalendar() {
  const { user, isLoading: authLoading } = useCreatorAuth();
  
  return useQuery({
    queryKey: ["advertiser-calendar", user?.id],
    queryFn: async (): Promise<{ days: CalendarDay[]; lockedInfluencers: string[] }> => {
      if (!user) return { days: [], lockedInfluencers: [] };
      
      const today = startOfDay(new Date());
      const nextMonthStart = startOfMonth(addMonths(today, 1));
      
      // Get user's campaigns (B2C campaigns created by this user)
      const { data: campaigns, error: campError } = await supabase
        .from("campaigns")
        .select("id, name, brand_name")
        .eq("b2c_user_id", user.id)
        .eq("campaign_type", "B2C");
      
      if (campError) throw campError;
      if (!campaigns || campaigns.length === 0) {
        return { 
          days: generateEmptyCalendar(today, 30, null), 
          lockedInfluencers: [] 
        };
      }
      
      const campaignIds = campaigns.map(c => c.id);
      const campaignMap = new Map(campaigns.map(c => [c.id, c]));
      
      // Get content items for these campaigns with influencer subscription info
      const { data: contentItems, error: contentError } = await supabase
        .from("content_items")
        .select(`
          id, type, topic, caption_v1, hashtags, status, 
          scheduled_at, published_at, day_key,
          visual_asset_url, video_asset_url,
          influencer_id, campaign_id,
          influencer:influencers(id, name, handle, profile_photo_url, subscription_status, subscription_valid_until)
        `)
        .in("campaign_id", campaignIds)
        .or(`scheduled_at.gte.${today.toISOString()},day_key.gte.${format(today, 'yyyy-MM-dd')}`)
        .order("scheduled_at", { ascending: true });
      
      if (contentError) throw contentError;
      
      // Track influencers with locked calendars
      const lockedInfluencers: Set<string> = new Set();
      
      // Build calendar days
      const calendarDays: CalendarDay[] = [];
      
      for (let i = 0; i < 30; i++) {
        const currentDate = addDays(today, i);
        const dateStr = format(currentDate, 'yyyy-MM-dd');
        
        const dayItems: CalendarItem[] = (contentItems || [])
          .filter(item => {
            const itemDate = item.day_key || (item.scheduled_at ? format(parseISO(item.scheduled_at), 'yyyy-MM-dd') : null);
            if (itemDate !== dateStr) return false;
            
            // Check influencer subscription for future months
            const influencer = item.influencer as any;
            if (influencer) {
              const isAccessible = canAccessDate(
                currentDate, 
                influencer.subscription_valid_until ? parseISO(influencer.subscription_valid_until) : null,
                influencer.subscription_status
              );
              
              if (!isAccessible) {
                lockedInfluencers.add(influencer.handle);
                return false; // Don't show content for locked dates
              }
            }
            
            return true;
          })
          .map(item => {
            const influencer = item.influencer as any;
            const campaign = campaignMap.get(item.campaign_id!);
            
            return {
              id: item.id,
              date: dateStr,
              type: item.type as CalendarItem['type'],
              source: 'campaign' as const,
              status: mapContentStatus(item.status, item.published_at),
              influencer: {
                id: item.influencer_id,
                name: influencer?.name || 'Unknown',
                handle: influencer?.handle || 'unknown',
                profile_photo_url: influencer?.profile_photo_url || null,
              },
              campaign: campaign ? {
                id: campaign.id,
                name: campaign.name,
                brand_name: campaign.brand_name,
              } : undefined,
              content: {
                id: item.id,
                topic: item.topic,
                caption: item.caption_v1,
                hashtags: item.hashtags,
                visual_asset_url: item.visual_asset_url,
                video_asset_url: item.video_asset_url,
              },
            };
          });
        
        // Mark as locked if it's next month and any influencer has expired subscription
        const isNextMonth = format(currentDate, 'yyyy-MM') !== format(today, 'yyyy-MM');
        
        calendarDays.push({
          date: dateStr,
          items: dayItems,
          isToday: i === 0,
          isPast: false,
          isLocked: isNextMonth && lockedInfluencers.size > 0,
        });
      }
      
      return { days: calendarDays, lockedInfluencers: Array.from(lockedInfluencers) };
    },
    enabled: !!user && !authLoading,
    refetchInterval: 60000,
  });
}

/**
 * Hook to mark content as manually posted
 */
export function useMarkAsPosted() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (contentId: string) => {
      const { error } = await supabase
        .from("content_items")
        .update({ 
          status: 'Published',
          published_at: new Date().toISOString(),
          publish_pipeline_status: 'manual_post'
        })
        .eq("id", contentId);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["creator-calendar"] });
      queryClient.invalidateQueries({ queryKey: ["advertiser-calendar"] });
      queryClient.invalidateQueries({ queryKey: ["content-items"] });
      toast.success("Marcado como postado!");
    },
    onError: (error) => {
      toast.error("Erro ao marcar como postado");
      console.error(error);
    },
  });
}

function generateEmptyCalendar(startDate: Date, days: number, subscriptionStatus: SubscriptionStatus | null): CalendarDay[] {
  const calendar: CalendarDay[] = [];
  const today = startOfDay(new Date());
  
  for (let i = 0; i < days; i++) {
    const currentDate = addDays(startDate, i);
    const isNextMonth = format(currentDate, 'yyyy-MM') !== format(today, 'yyyy-MM');
    
    calendar.push({
      date: format(currentDate, 'yyyy-MM-dd'),
      items: [],
      isToday: i === 0,
      isPast: false,
      isLocked: subscriptionStatus ? (isNextMonth && !subscriptionStatus.canAccessNextMonth) : false,
    });
  }
  return calendar;
}
