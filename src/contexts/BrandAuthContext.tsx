import React, { createContext, useContext, useEffect, useState } from 'react';
import { User, Session } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';

type AppRole = 'admin' | 'brand_viewer' | null;

interface BrandUser {
  brand_id: string;
  can_view_active: boolean;
  can_view_ended: boolean;
}

interface BrandAuthContextType {
  user: User | null;
  session: Session | null;
  role: AppRole;
  brandAccess: BrandUser | null;
  isLoading: boolean;
  isAdmin: boolean;
  isBrandViewer: boolean;
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  signOut: () => Promise<void>;
}

const BrandAuthContext = createContext<BrandAuthContextType | undefined>(undefined);

export function BrandAuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [role, setRole] = useState<AppRole>(null);
  const [brandAccess, setBrandAccess] = useState<BrandUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // Set up auth state listener FIRST
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        setSession(session);
        setUser(session?.user ?? null);
        
        // Defer role fetching with setTimeout to prevent deadlock
        if (session?.user) {
          setTimeout(() => {
            fetchUserRole(session.user.id);
            fetchBrandAccess(session.user.id);
          }, 0);
        } else {
          setRole(null);
          setBrandAccess(null);
          setIsLoading(false);
        }
      }
    );

    // THEN check for existing session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);
      
      if (session?.user) {
        fetchUserRole(session.user.id);
        fetchBrandAccess(session.user.id);
      } else {
        setIsLoading(false);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const fetchUserRole = async (userId: string) => {
    try {
      const { data, error } = await supabase
        .from('user_roles')
        .select('role')
        .eq('user_id', userId)
        .maybeSingle();

      if (error) {
        console.error('Error fetching user role:', error);
        setRole(null);
      } else {
        setRole(data?.role as AppRole || null);
      }
    } catch (error) {
      console.error('Error in fetchUserRole:', error);
      setRole(null);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchBrandAccess = async (userId: string) => {
    try {
      const { data, error } = await supabase
        .from('brand_users')
        .select('brand_id, can_view_active, can_view_ended')
        .eq('user_id', userId)
        .maybeSingle();

      if (error) {
        console.error('Error fetching brand access:', error);
        setBrandAccess(null);
      } else if (data) {
        setBrandAccess({
          brand_id: data.brand_id,
          can_view_active: data.can_view_active,
          can_view_ended: data.can_view_ended
        });
        
        // Update last login
        await supabase
          .from('brand_users')
          .update({ last_login_at: new Date().toISOString() })
          .eq('user_id', userId);
      }
    } catch (error) {
      console.error('Error in fetchBrandAccess:', error);
      setBrandAccess(null);
    }
  };

  const signIn = async (email: string, password: string) => {
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      return { error };
    } catch (error) {
      return { error: error as Error };
    }
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setUser(null);
    setSession(null);
    setRole(null);
    setBrandAccess(null);
  };

  const value: BrandAuthContextType = {
    user,
    session,
    role,
    brandAccess,
    isLoading,
    isAdmin: role === 'admin',
    isBrandViewer: role === 'brand_viewer',
    signIn,
    signOut,
  };

  return (
    <BrandAuthContext.Provider value={value}>
      {children}
    </BrandAuthContext.Provider>
  );
}

export function useBrandAuth() {
  const context = useContext(BrandAuthContext);
  if (context === undefined) {
    throw new Error('useBrandAuth must be used within a BrandAuthProvider');
  }
  return context;
}
