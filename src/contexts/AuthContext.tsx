import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { arthadeskSupabase } from '@/services/supabase';
import type { User, Session } from '@supabase/supabase-js';

export interface RestaurantProfile {
  id: string;
  user_id: string;
  restaurant_name: string;
  restaurant_code: string;
  tableo_api_url: string;
  tableo_api_key: string;
  gst_rate: number;
  currency: string;
  created_at: string;
}

interface AuthState {
  user: User | null;
  session: Session | null;
  profile: RestaurantProfile | null;
  loading: boolean;
  apiReady: boolean;   // FIX #4: signals that API config is set and ready
  error: string | null;
}

interface AuthContextValue extends AuthState {
  signIn: (email: string, password: string) => Promise<string | null>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AuthState>({
    user: null,
    session: null,
    profile: null,
    loading: true,
    apiReady: false,
    error: null,
  });

  // FIX #6: memoize loadProfile so it doesn't recreate on every render
  const loadProfile = useCallback(async (userId: string): Promise<RestaurantProfile | null> => {
    const { data, error } = await arthadeskSupabase
      .from('restaurant_profiles')
      .select('*')
      .eq('user_id', userId)
      .single();

    if (error) {
      console.error('[Auth] Profile load error:', error.message);
      return null;
    }
    return data as RestaurantProfile;
  }, []);

  useEffect(() => {
    let mounted = true;

    arthadeskSupabase.auth.getSession().then(async ({ data: { session } }) => {
      if (!mounted) return;
      if (session?.user) {
        const profile = await loadProfile(session.user.id);
        if (!mounted) return;
        setState({ user: session.user, session, profile, loading: false, apiReady: !!profile, error: null });
      } else {
        setState((s) => ({ ...s, loading: false, apiReady: false }));
      }
    });

    const { data: { subscription } } = arthadeskSupabase.auth.onAuthStateChange(
      async (_event, session) => {
        if (!mounted) return;
        if (session?.user) {
          const profile = await loadProfile(session.user.id);
          if (!mounted) return;
          setState({ user: session.user, session, profile, loading: false, apiReady: !!profile, error: null });
        } else {
          setState({ user: null, session: null, profile: null, loading: false, apiReady: false, error: null });
        }
      }
    );

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [loadProfile]);

  const signIn = useCallback(async (email: string, password: string): Promise<string | null> => {
    setState((s) => ({ ...s, loading: true, error: null }));
    const { error } = await arthadeskSupabase.auth.signInWithPassword({ email, password });
    if (error) {
      setState((s) => ({ ...s, loading: false, error: error.message }));
      return error.message;
    }
    return null;
  }, []);

  const signOut = useCallback(async () => {
    await arthadeskSupabase.auth.signOut();
    setState({ user: null, session: null, profile: null, loading: false, apiReady: false, error: null });
  }, []);

  return (
    <AuthContext.Provider value={{ ...state, signIn, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
