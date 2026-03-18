import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { supabase } from '@/integrations/supabase/client';

export type AdminRole = 'admin' | 'sales';

interface AuthGateContextType {
  isAuthenticated: boolean;
  isLoading: boolean;
  isGateEnabled: boolean;
  currentUserEmail: string | null;
  adminRole: AdminRole;
  login: (password: string, email: string) => Promise<{ success: boolean; error?: string }>;
  logout: () => Promise<void>;
  updatePassword: (newPassword: string) => Promise<{ success: boolean; error?: string }>;
}

const AuthGateContext = createContext<AuthGateContextType | undefined>(undefined);

const SESSION_KEY = 'ai-influencer-os-session';

export function AuthGateProvider({ children }: { children: ReactNode }) {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isGateEnabled, setIsGateEnabled] = useState(true);
  const [currentUserEmail, setCurrentUserEmail] = useState<string | null>(null);
  const [adminRole, setAdminRole] = useState<AdminRole>('admin');

  useEffect(() => {
    checkSession();
  }, []);

  const checkSession = async () => {
    try {
      const { data: enabledData } = await supabase.functions.invoke('auth-gate', {
        body: { action: 'check-enabled' }
      });

      if (enabledData && !enabledData.enabled) {
        setIsGateEnabled(false);
        setIsAuthenticated(true);
        setIsLoading(false);
        return;
      }

      setIsGateEnabled(true);

      const storedSession = localStorage.getItem(SESSION_KEY);
      if (!storedSession) {
        setIsAuthenticated(false);
        setIsLoading(false);
        return;
      }

      const { sessionToken, expiresAt } = JSON.parse(storedSession);

      if (new Date(expiresAt) < new Date()) {
        localStorage.removeItem(SESSION_KEY);
        setIsAuthenticated(false);
        setIsLoading(false);
        return;
      }

      const { data } = await supabase.functions.invoke('auth-gate', {
        body: { action: 'validate', sessionToken }
      });

      if (data?.valid) {
        setIsAuthenticated(true);
        if (data.role) {
          setAdminRole(data.role as AdminRole);
          localStorage.setItem(SESSION_KEY + '-role', data.role);
        } else {
          const storedRole = localStorage.getItem(SESSION_KEY + '-role');
          if (storedRole) setAdminRole(storedRole as AdminRole);
        }
        const storedEmail = localStorage.getItem(SESSION_KEY + '-email');
        if (storedEmail) {
          setCurrentUserEmail(storedEmail);
        }
      } else {
        localStorage.removeItem(SESSION_KEY);
        localStorage.removeItem(SESSION_KEY + '-email');
        localStorage.removeItem(SESSION_KEY + '-role');
        setIsAuthenticated(false);
        setCurrentUserEmail(null);
      }
    } catch (error) {
      console.error('Session check error:', error);
      setIsAuthenticated(false);
      setCurrentUserEmail(null);
    } finally {
      setIsLoading(false);
    }
  };

  const login = async (password: string, email: string): Promise<{ success: boolean; error?: string }> => {
    try {
      const { data, error } = await supabase.functions.invoke('auth-gate', {
        body: { action: 'login', password, email }
      });

      if (error) {
        console.error('Auth gate invoke error:', error);
        return { success: false, error: 'Erro de conexão. Tente novamente.' };
      }
      if (!data?.success) return { success: false, error: data?.error || 'Senha inválida' };

      if (data?.success && data?.sessionToken) {
        localStorage.setItem(SESSION_KEY, JSON.stringify({
          sessionToken: data.sessionToken,
          expiresAt: data.expiresAt
        }));
        localStorage.setItem(SESSION_KEY + '-email', email);
        const role = (data.role as AdminRole) || 'admin';
        localStorage.setItem(SESSION_KEY + '-role', role);
        setIsAuthenticated(true);
        setCurrentUserEmail(email);
        setAdminRole(role);
        return { success: true };
      }

      return { success: false, error: 'Unknown error' };
    } catch (error) {
      console.error('Login error:', error);
      return { success: false, error: 'Connection error' };
    }
  };

  const logout = async () => {
    try {
      const storedSession = localStorage.getItem(SESSION_KEY);
      if (storedSession) {
        const { sessionToken } = JSON.parse(storedSession);
        await supabase.functions.invoke('auth-gate', {
          body: { action: 'logout', sessionToken }
        });
      }
    } catch (error) {
      console.error('Logout error:', error);
    } finally {
      localStorage.removeItem(SESSION_KEY);
      localStorage.removeItem(SESSION_KEY + '-email');
      localStorage.removeItem(SESSION_KEY + '-role');
      setIsAuthenticated(false);
      setCurrentUserEmail(null);
      setAdminRole('admin');
    }
  };

  const updatePassword = async (newPassword: string): Promise<{ success: boolean; error?: string }> => {
    try {
      const storedSession = localStorage.getItem(SESSION_KEY);
      if (!storedSession) return { success: false, error: 'Not authenticated' };

      const { sessionToken } = JSON.parse(storedSession);

      const { data, error } = await supabase.functions.invoke('auth-gate', {
        body: { action: 'update-password', sessionToken, newPassword }
      });

      if (error) return { success: false, error: 'Connection error' };
      if (data?.error) return { success: false, error: data.error };

      return { success: data?.success || false };
    } catch (error) {
      console.error('Update password error:', error);
      return { success: false, error: 'Connection error' };
    }
  };

  return (
    <AuthGateContext.Provider value={{
      isAuthenticated,
      isLoading,
      isGateEnabled,
      currentUserEmail,
      adminRole,
      login,
      logout,
      updatePassword
    }}>
      {children}
    </AuthGateContext.Provider>
  );
}

export function useAuthGate() {
  const context = useContext(AuthGateContext);
  if (context === undefined) {
    throw new Error('useAuthGate must be used within an AuthGateProvider');
  }
  return context;
}
