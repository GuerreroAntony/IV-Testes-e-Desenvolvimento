import React, { createContext, useContext, useEffect, useState, useRef } from 'react';
import { User, Session } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';

interface BrandClientData {
  id: string;
  name: string;
  contact_email: string;
  contact_name?: string | null;
  status: 'active' | 'past_due' | 'suspended';
  logo_url?: string | null;
}

interface BrandSubscriptionData {
  id: string;
  plan_id: string;
  cycle_start: string;
  cycle_end: string;
  status: 'active' | 'grace' | 'suspended';
  plan_name?: string;
  plan_code?: string;
  // New fields for pricing and revenue share
  monthly_price: number;
  revenue_share_percent: number;
  is_legacy: boolean;
  // Plan limits for content delivery display
  included_static_posts: number;
  monthly_stories: number;
  included_videos: number;
  included_internal_assets: number;
}

interface BrandClientAuthContextType {
  user: User | null;
  session: Session | null;
  brandClient: BrandClientData | null;
  subscription: BrandSubscriptionData | null;
  isLoading: boolean;
  isBrandClient: boolean;
  daysRemaining: number;
  creditBalance: {
    static_post: number;
    story: number;
    video: number;
    internal_asset: number;
  };
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  signOut: () => Promise<void>;
  refetch: () => Promise<void>;
}

const BrandClientAuthContext = createContext<BrandClientAuthContextType | undefined>(undefined);

export function BrandClientAuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [brandClient, setBrandClient] = useState<BrandClientData | null>(null);
  const [subscription, setSubscription] = useState<BrandSubscriptionData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [creditBalance, setCreditBalance] = useState({ static_post: 0, story: 0, video: 0, internal_asset: 0 });
  const initializedRef = useRef(false);

  const fetchBrandClientData = async (userId: string) => {
    try {
      // Get brand client linked to this user
      const { data: client, error: clientError } = await supabase
        .from('brand_clients')
        .select('id, name, contact_email, contact_name, status, logo_url')
        .eq('user_id', userId)
        .maybeSingle();

      if (clientError) {
        console.error('Error fetching brand client:', clientError);
        setBrandClient(null);
        return;
      }

      if (!client) {
        setBrandClient(null);
        return;
      }

      setBrandClient(client as BrandClientData);

      // Get subscription with price/revenue info and plan limits
      const { data: sub } = await supabase
        .from('brand_subscriptions')
        .select(`
          id, plan_id, cycle_start, cycle_end, status,
          agreed_monthly_price, revenue_share_percent, is_legacy,
          brand_plans(
            name, code, monthly_price_brl, campaign_revenue_share_percent,
            included_static_posts, monthly_stories, included_videos, included_internal_campaign_assets
          )
        `)
        .eq('brand_client_id', client.id)
        .maybeSingle();

      if (sub) {
        const plan = sub.brand_plans as any;
        const monthlyPrice = (sub as any).agreed_monthly_price ?? plan?.monthly_price_brl ?? 0;
        const revenueShare = (sub as any).revenue_share_percent ?? plan?.campaign_revenue_share_percent ?? 40;
        
        setSubscription({
          id: sub.id,
          plan_id: sub.plan_id,
          cycle_start: sub.cycle_start,
          cycle_end: sub.cycle_end,
          status: sub.status as 'active' | 'grace' | 'suspended',
          plan_name: plan?.name,
          plan_code: plan?.code,
          monthly_price: monthlyPrice,
          revenue_share_percent: revenueShare,
          is_legacy: (sub as any).is_legacy ?? false,
          included_static_posts: plan?.included_static_posts ?? 0,
          monthly_stories: plan?.monthly_stories ?? 0,
          included_videos: plan?.included_videos ?? 0,
          included_internal_assets: plan?.included_internal_campaign_assets ?? 0,
        });
      }

      // Get credits for current cycle
      const now = new Date();
      const cycleKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
      
      const { data: credits } = await supabase
        .from('brand_credits_ledger')
        .select('credit_type, delta')
        .eq('brand_client_id', client.id)
        .eq('cycle_key', cycleKey);

      const balance = { static_post: 0, story: 0, video: 0, internal_asset: 0 };
      credits?.forEach((c: any) => {
        if (c.credit_type in balance) {
          balance[c.credit_type as keyof typeof balance] += c.delta;
        }
      });
      setCreditBalance(balance);

    } catch (error) {
      console.error('Error in fetchBrandClientData:', error);
      setBrandClient(null);
    }
  };

  useEffect(() => {
    let isMounted = true;
    initializedRef.current = false;

    // Listener for ONGOING auth changes — only acts AFTER initial load is done
    const { data: { subscription: authSub } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        if (!isMounted) return;

        // Skip INITIAL_SESSION — initializeAuth handles it
        if (!initializedRef.current) return;

        // Only clear user state on explicit sign-out.
        // TOKEN_REFRESHED can briefly fire with null session during refresh —
        // we must NOT redirect to login in that case.
        if (event === 'SIGNED_OUT') {
          setSession(null);
          setUser(null);
          setBrandClient(null);
          setSubscription(null);
          setCreditBalance({ static_post: 0, story: 0, video: 0, internal_asset: 0 });
          setIsLoading(false);
          return;
        }

        // For all other events, only update if we have a valid session
        if (session?.user) {
          setSession(session);
          setUser(session.user);
          // Refetch brand data on token refresh to keep subscription fresh
          fetchBrandClientData(session.user.id);
        }
      }
    );

    // INITIAL load (sole controller of isLoading on first render)
    const initializeAuth = async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (!isMounted) return;

        setSession(session);
        setUser(session?.user ?? null);

        if (session?.user) {
          await fetchBrandClientData(session.user.id);
        }
      } finally {
        if (isMounted) {
          initializedRef.current = true;
          setIsLoading(false);
        }
      }
    };

    initializeAuth();

    return () => {
      isMounted = false;
      authSub.unsubscribe();
    };
  }, []);

  const signIn = async (email: string, password: string) => {
    try {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      return { error };
    } catch (error) {
      return { error: error as Error };
    }
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setUser(null);
    setSession(null);
    setBrandClient(null);
    setSubscription(null);
  };

  const refetch = async () => {
    if (user) {
      await fetchBrandClientData(user.id);
    }
  };

  // Calculate days remaining
  const daysRemaining = subscription?.cycle_end
    ? Math.max(0, Math.ceil((new Date(subscription.cycle_end).getTime() - Date.now()) / (1000 * 60 * 60 * 24)))
    : 0;

  const value: BrandClientAuthContextType = {
    user,
    session,
    brandClient,
    subscription,
    isLoading,
    isBrandClient: !!brandClient,
    daysRemaining,
    creditBalance,
    signIn,
    signOut,
    refetch,
  };

  return (
    <BrandClientAuthContext.Provider value={value}>
      {children}
    </BrandClientAuthContext.Provider>
  );
}

export function useBrandClientAuth() {
  const context = useContext(BrandClientAuthContext);
  if (context === undefined) {
    throw new Error('useBrandClientAuth must be used within a BrandClientAuthProvider');
  }
  return context;
}
