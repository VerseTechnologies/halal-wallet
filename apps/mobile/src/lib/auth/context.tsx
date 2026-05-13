import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  clearSession,
  getAccessToken,
  loadRefreshToken,
  saveRefreshToken,
  setAccessToken,
} from './session';
import { fetchMe } from '../api/auth';
import { API_BASE_URL } from '../api/client';
import type { Profile, User } from '@zubbi/types';

interface AuthState {
  user: User | null;
  profile: Profile | null;
  status: 'bootstrapping' | 'authenticated' | 'unauthenticated';
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
  /** Call after a successful login/signup/verify so we can hydrate `user`+`profile`. */
  onAuthenticated: (snapshot?: { user: User; profile: Profile }) => Promise<void>;
}

const AuthCtx = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [status, setStatus] = useState<AuthState['status']>('bootstrapping');

  const hydrate = useCallback(async () => {
    try {
      const me = await fetchMe();
      setUser(me.user);
      setProfile(me.profile);
      setStatus('authenticated');
    } catch {
      setUser(null);
      setProfile(null);
      await clearSession();
      setStatus('unauthenticated');
    }
  }, []);

  const bootstrap = useCallback(async () => {
    setStatus('bootstrapping');
    const refreshToken = await loadRefreshToken();
    if (!refreshToken) {
      setStatus('unauthenticated');
      return;
    }
    try {
      const res = await fetch(`${API_BASE_URL}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken }),
      });
      if (!res.ok) throw new Error('refresh failed');
      const data = (await res.json()) as {
        accessToken: string;
        refreshToken: string;
        accessExpiresIn: number;
      };
      setAccessToken(data.accessToken, data.accessExpiresIn);
      await saveRefreshToken(data.refreshToken);
      await hydrate();
    } catch {
      await clearSession();
      setStatus('unauthenticated');
    }
  }, [hydrate]);

  useEffect(() => {
    bootstrap();
  }, [bootstrap]);

  const signOut = useCallback(async () => {
    await clearSession();
    setUser(null);
    setProfile(null);
    setStatus('unauthenticated');
  }, []);

  const onAuthenticated = useCallback(
    async (snapshot?: { user: User; profile: Profile }) => {
      // Tokens were already stored by the login helper.
      if (!getAccessToken()) {
        setStatus('unauthenticated');
        return;
      }
      // Prefer the snapshot returned by the auth endpoint to avoid a round-trip.
      if (snapshot) {
        setUser(snapshot.user);
        setProfile(snapshot.profile);
        setStatus('authenticated');
        return;
      }
      await hydrate();
    },
    [hydrate],
  );

  return (
    <AuthCtx.Provider
      value={{ user, profile, status, refresh: hydrate, signOut, onAuthenticated }}
    >
      {children}
    </AuthCtx.Provider>
  );
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthCtx);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
