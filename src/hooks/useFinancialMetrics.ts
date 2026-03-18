import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { startOfMonth, subDays, startOfDay, format } from "date-fns";

export interface UserMetrics {
  totalUsers: number;
  activeUsers: number;
  inactiveUsers: number;
  dormantUsers: number;
}

export interface RevenueMetrics {
  todayRevenue: number;
  monthRevenue: number;
  totalRevenue: number;
  campaignRevenue: number;
  subscriptionRevenue: number;
}

export interface DailyRevenue {
  date: string;
  subscriptions: number;
  campaigns: number;
  total: number;
}

// Format cents to BRL
export function formatCentsToBRL(cents: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(cents / 100);
}

export function useUserMetrics() {
  return useQuery({
    queryKey: ["financial-user-metrics"],
    queryFn: async (): Promise<UserMetrics> => {
      const now = new Date();
      const sixtyDaysAgo = subDays(now, 60);

      // Get all users with wallets
      const { data: wallets, error: walletsError } = await supabase
        .from("user_wallets")
        .select("user_id, created_at");

      if (walletsError) throw walletsError;

      const totalUsers = wallets?.length || 0;

      // Get users with recent transactions (active = paid in last 60 days)
      const { data: recentTransactions, error: txError } = await supabase
        .from("wallet_transactions")
        .select("user_id, created_at, transaction_type")
        .gte("created_at", sixtyDaysAgo.toISOString())
        .in("transaction_type", ["subscription", "debit"]);

      if (txError) throw txError;

      const activeUserIds = new Set(recentTransactions?.map((t) => t.user_id) || []);

      // Get users who ever paid but not in last 60 days (dormant)
      const { data: allPayments, error: allPayError } = await supabase
        .from("wallet_transactions")
        .select("user_id, created_at")
        .in("transaction_type", ["subscription", "debit"]);

      if (allPayError) throw allPayError;

      const everPaidUserIds = new Set(allPayments?.map((t) => t.user_id) || []);
      
      let dormantUsers = 0;
      everPaidUserIds.forEach((userId) => {
        if (!activeUserIds.has(userId)) {
          dormantUsers++;
        }
      });

      const activeUsers = activeUserIds.size;
      const inactiveUsers = totalUsers - activeUsers - dormantUsers;

      return {
        totalUsers,
        activeUsers,
        inactiveUsers: Math.max(0, inactiveUsers),
        dormantUsers,
      };
    },
    staleTime: 60000, // 1 minute
  });
}

export function useRevenueMetrics() {
  return useQuery({
    queryKey: ["financial-revenue-metrics"],
    queryFn: async (): Promise<RevenueMetrics> => {
      const now = new Date();
      const todayStart = startOfDay(now);
      const monthStart = startOfMonth(now);

      // Get all revenue transactions
      const { data: transactions, error } = await supabase
        .from("wallet_transactions")
        .select("amount_cents, transaction_type, created_at")
        .in("transaction_type", ["subscription", "debit"]);

      if (error) throw error;

      let todayRevenue = 0;
      let monthRevenue = 0;
      let totalRevenue = 0;
      let subscriptionRevenue = 0;
      let campaignRevenue = 0;

      transactions?.forEach((tx) => {
        const amount = Math.abs(tx.amount_cents);
        const txDate = new Date(tx.created_at);

        totalRevenue += amount;

        if (txDate >= todayStart) {
          todayRevenue += amount;
        }

        if (txDate >= monthStart) {
          monthRevenue += amount;
        }

        if (tx.transaction_type === "subscription") {
          subscriptionRevenue += amount;
        } else {
          campaignRevenue += amount;
        }
      });

      // Also get campaign wallet transactions
      const { data: campaignTx, error: campaignError } = await supabase
        .from("campaign_wallet_transactions")
        .select("amount_cents, transaction_type, created_at")
        .eq("transaction_type", "charge");

      if (campaignError) throw campaignError;

      campaignTx?.forEach((tx) => {
        const amount = Math.abs(tx.amount_cents);
        const txDate = new Date(tx.created_at);

        totalRevenue += amount;
        campaignRevenue += amount;

        if (txDate >= todayStart) {
          todayRevenue += amount;
        }

        if (txDate >= monthStart) {
          monthRevenue += amount;
        }
      });

      return {
        todayRevenue,
        monthRevenue,
        totalRevenue,
        campaignRevenue,
        subscriptionRevenue,
      };
    },
    staleTime: 60000,
  });
}

export function useDailyRevenue(days: number = 30) {
  return useQuery({
    queryKey: ["financial-daily-revenue", days],
    queryFn: async (): Promise<DailyRevenue[]> => {
      const now = new Date();
      const startDate = subDays(now, days);

      // Get wallet transactions
      const { data: walletTx, error: walletError } = await supabase
        .from("wallet_transactions")
        .select("amount_cents, transaction_type, created_at")
        .gte("created_at", startDate.toISOString())
        .in("transaction_type", ["subscription", "debit"]);

      if (walletError) throw walletError;

      // Get campaign transactions
      const { data: campaignTx, error: campaignError } = await supabase
        .from("campaign_wallet_transactions")
        .select("amount_cents, created_at")
        .gte("created_at", startDate.toISOString())
        .eq("transaction_type", "charge");

      if (campaignError) throw campaignError;

      // Group by day
      const dailyMap: Record<string, { subscriptions: number; campaigns: number }> = {};

      // Initialize all days
      for (let i = 0; i <= days; i++) {
        const date = format(subDays(now, i), "yyyy-MM-dd");
        dailyMap[date] = { subscriptions: 0, campaigns: 0 };
      }

      walletTx?.forEach((tx) => {
        const date = format(new Date(tx.created_at), "yyyy-MM-dd");
        if (dailyMap[date]) {
          if (tx.transaction_type === "subscription") {
            dailyMap[date].subscriptions += Math.abs(tx.amount_cents);
          } else {
            dailyMap[date].campaigns += Math.abs(tx.amount_cents);
          }
        }
      });

      campaignTx?.forEach((tx) => {
        const date = format(new Date(tx.created_at), "yyyy-MM-dd");
        if (dailyMap[date]) {
          dailyMap[date].campaigns += Math.abs(tx.amount_cents);
        }
      });

      // Convert to array and sort
      return Object.entries(dailyMap)
        .map(([date, data]) => ({
          date,
          subscriptions: data.subscriptions / 100,
          campaigns: data.campaigns / 100,
          total: (data.subscriptions + data.campaigns) / 100,
        }))
        .sort((a, b) => a.date.localeCompare(b.date));
    },
    staleTime: 60000,
  });
}

export function useInfluencerStats() {
  return useQuery({
    queryKey: ["financial-influencer-stats"],
    queryFn: async () => {
      const { data: influencers, error } = await supabase
        .from("influencers")
        .select("id, subscription_status, subscription_plan, owner_type")
        .is("deleted_at", null);

      if (error) throw error;

      const userCreated = influencers?.filter((i) => i.owner_type === "user_created") || [];
      const activeSubscriptions = userCreated.filter(
        (i) => i.subscription_status === "active"
      ).length;

      const byPlan = {
        basic: userCreated.filter((i) => i.subscription_plan === "basic").length,
        intermediate: userCreated.filter((i) => i.subscription_plan === "intermediate").length,
        advanced: userCreated.filter((i) => i.subscription_plan === "advanced").length,
      };

      return {
        totalUserInfluencers: userCreated.length,
        activeSubscriptions,
        byPlan,
      };
    },
    staleTime: 60000,
  });
}
