import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useEffect, useCallback, useRef } from "react";
import { toast } from "sonner";

export interface SimMetrics {
  id: string;
  influencer_id: string;
  followers_count: number;
  following_count: number;
  posts_count: number;
  reach_7d: number;
  impressions_7d: number;
  profile_visits_7d: number;
  saves_7d: number;
  shares_7d: number;
  comments_7d: number;
  likes_7d: number;
  engagement_rate: number;
  tier: string;
  updated_at: string;
}

export interface InfluencerMetricsCurrent {
  influencer_id: string;
  name: string;
  handle: string;
  niche: string;
  status: string;
  profile_photo_url: string | null;
  language: string | null;
  followers_count: number;
  following_count: number;
  posts_count: number;
  reach_7d: number;
  impressions_7d: number;
  profile_visits_7d: number;
  saves_7d: number;
  shares_7d: number;
  comments_7d: number;
  likes_7d: number;
  engagement_rate: number;
  tier: string;
  metrics_updated_at: string | null;
}

export interface AggregatedMetrics {
  total_followers: number;
  total_reach: number;
  total_impressions: number;
  total_likes: number;
  total_comments: number;
  total_shares: number;
  total_saves: number;
  avg_engagement_rate: number;
  influencer_count: number;
}

// Format number with K/M suffix
export const formatMetricValue = (value: number): string => {
  if (value >= 1000000) {
    return (value / 1000000).toFixed(1).replace(/\.0$/, '') + 'M';
  }
  if (value >= 1000) {
    return (value / 1000).toFixed(1).replace(/\.0$/, '') + 'K';
  }
  return value.toLocaleString();
};

// Format engagement rate with %
export const formatEngagementRate = (rate: number): string => {
  return rate.toFixed(1) + '%';
};

// Hook for fetching all simulated metrics
export const useSimMetrics = () => {
  return useQuery({
    queryKey: ["sim-metrics"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("influencer_metrics_sim")
        .select("*");
      
      if (error) throw error;
      return data as SimMetrics[];
    },
    staleTime: 5000, // Consider fresh for 5 seconds
  });
};

// Hook for fetching single influencer metrics
export const useInfluencerMetrics = (influencerId: string) => {
  return useQuery({
    queryKey: ["sim-metrics", influencerId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("influencer_metrics_sim")
        .select("*")
        .eq("influencer_id", influencerId)
        .maybeSingle();
      
      if (error) throw error;
      return data as SimMetrics | null;
    },
    enabled: !!influencerId,
    staleTime: 5000,
  });
};

// Hook for aggregated metrics across all influencers
export const useAggregatedMetrics = () => {
  const { data: metrics } = useSimMetrics();
  
  if (!metrics || metrics.length === 0) {
    return {
      total_followers: 0,
      total_reach: 0,
      total_impressions: 0,
      total_likes: 0,
      total_comments: 0,
      total_shares: 0,
      total_saves: 0,
      avg_engagement_rate: 0,
      influencer_count: 0,
    } as AggregatedMetrics;
  }
  
  const aggregated: AggregatedMetrics = {
    total_followers: metrics.reduce((sum, m) => sum + m.followers_count, 0),
    total_reach: metrics.reduce((sum, m) => sum + m.reach_7d, 0),
    total_impressions: metrics.reduce((sum, m) => sum + m.impressions_7d, 0),
    total_likes: metrics.reduce((sum, m) => sum + m.likes_7d, 0),
    total_comments: metrics.reduce((sum, m) => sum + m.comments_7d, 0),
    total_shares: metrics.reduce((sum, m) => sum + m.shares_7d, 0),
    total_saves: metrics.reduce((sum, m) => sum + m.saves_7d, 0),
    avg_engagement_rate: metrics.reduce((sum, m) => sum + m.engagement_rate, 0) / metrics.length,
    influencer_count: metrics.length,
  };
  
  return aggregated;
};

// Hook for seeding metrics
export const useSeedSimMetrics = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.functions.invoke("seed-sim-metrics");
      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["sim-metrics"] });
      toast.success(`Métricas inicializadas: ${data.seeded} influenciadores`);
    },
    onError: (error: Error) => {
      toast.error("Erro ao inicializar métricas: " + error.message);
    },
  });
};

// Hook for manually triggering a tick
export const useTickSimMetrics = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.functions.invoke("tick-sim-metrics");
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["sim-metrics"] });
    },
    onError: (error: Error) => {
      console.error("Tick error:", error.message);
    },
  });
};

// Hook for realtime subscription to metrics updates
export const useRealtimeSimMetrics = () => {
  const queryClient = useQueryClient();
  
  useEffect(() => {
    const channel = supabase
      .channel('sim-metrics-changes')
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'influencer_metrics_sim',
        },
        (payload) => {
          // Update cache with new data
          queryClient.setQueryData<SimMetrics[]>(["sim-metrics"], (old) => {
            if (!old) return old;
            return old.map(m => 
              m.id === payload.new.id ? { ...m, ...payload.new } : m
            );
          });
          
          // Also update individual queries
          const newData = payload.new as SimMetrics;
          queryClient.setQueryData(
            ["sim-metrics", newData.influencer_id], 
            newData
          );
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'influencer_metrics_sim',
        },
        () => {
          queryClient.invalidateQueries({ queryKey: ["sim-metrics"] });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [queryClient]);
};

// Hook for auto-ticking with localStorage lock to prevent duplicate calls
export const useAutoTickSimMetrics = (enabled: boolean, intervalMs: number = 10000) => {
  const tickMutation = useTickSimMetrics();
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const lockKey = 'sim_metrics_tick_lock';
  
  const acquireLock = useCallback((): boolean => {
    const now = Date.now();
    const lockData = localStorage.getItem(lockKey);
    
    if (lockData) {
      const lockTime = parseInt(lockData, 10);
      // Lock expires after intervalMs + 5 seconds buffer
      if (now - lockTime < intervalMs + 5000) {
        return false; // Lock is held by another tab
      }
    }
    
    localStorage.setItem(lockKey, now.toString());
    return true;
  }, [intervalMs]);
  
  const releaseLock = useCallback(() => {
    localStorage.removeItem(lockKey);
  }, []);
  
  useEffect(() => {
    if (!enabled) {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      return;
    }
    
    const tick = () => {
      if (acquireLock()) {
        tickMutation.mutate();
      }
    };
    
    // Initial tick
    tick();
    
    // Set up interval
    intervalRef.current = setInterval(tick, intervalMs);
    
    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      releaseLock();
    };
  }, [enabled, intervalMs, tickMutation, acquireLock, releaseLock]);
};

// Combined hook for easy usage in components
export const useSimMetricsWithRealtime = () => {
  const metrics = useSimMetrics();
  useRealtimeSimMetrics();
  
  return metrics;
};
