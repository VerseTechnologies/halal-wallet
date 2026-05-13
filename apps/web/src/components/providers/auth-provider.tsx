'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import type { Profile, User } from '@zubbi/types';
import { me, logout as apiLogout } from '@/lib/api/auth';
import { getAccessToken, clearTokens } from '@/lib/api/client';

interface AuthState {
  user: User | null;
  profile: Profile | null;
  loading: boolean;
  refresh: () => Promise<void>;
  setSession: (u: User, p: Profile) => void;
  logout: () => Promise<void>;
}

const AuthContext = React.createContext<AuthState | null>(null);

export function useAuth(): AuthState {
  const ctx = React.useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider />');
  return ctx;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [user, setUser] = React.useState<User | null>(null);
  const [profile, setProfile] = React.useState<Profile | null>(null);
  const [loading, setLoading] = React.useState(true);

  const refresh = React.useCallback(async () => {
    if (!getAccessToken()) {
      setUser(null);
      setProfile(null);
      setLoading(false);
      return;
    }
    try {
      const data = await me();
      setUser(data.user);
      setProfile(data.profile);
    } catch {
      clearTokens();
      setUser(null);
      setProfile(null);
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void refresh();
  }, [refresh]);

  const setSession = React.useCallback((u: User, p: Profile) => {
    setUser(u);
    setProfile(p);
  }, []);

  const logout = React.useCallback(async () => {
    await apiLogout();
    setUser(null);
    setProfile(null);
    router.push('/login');
  }, [router]);

  const value = React.useMemo<AuthState>(
    () => ({ user, profile, loading, refresh, setSession, logout }),
    [user, profile, loading, refresh, setSession, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
