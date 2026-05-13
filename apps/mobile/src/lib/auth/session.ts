/**
 * Auth session storage.
 * - Refresh token: persisted in `expo-secure-store` (encrypted on iOS/Android).
 * - Access token: held only in memory.
 */

import * as SecureStore from 'expo-secure-store';

const REFRESH_KEY = 'zubbi.refreshToken';
const LOCALE_KEY = 'zubbi.locale';
const ARABIC_NUMERALS_KEY = 'zubbi.arabicNumerals';

let accessTokenInMemory: string | null = null;
let accessExpiresAtMs: number | null = null;

export function setAccessToken(token: string | null, expiresInSeconds?: number) {
  accessTokenInMemory = token;
  accessExpiresAtMs = token && expiresInSeconds ? Date.now() + expiresInSeconds * 1000 : null;
}

export function getAccessToken(): string | null {
  return accessTokenInMemory;
}

export function isAccessTokenExpired(): boolean {
  if (!accessTokenInMemory || !accessExpiresAtMs) return true;
  // Refresh 60s before expiry
  return Date.now() > accessExpiresAtMs - 60_000;
}

export async function saveRefreshToken(token: string): Promise<void> {
  await SecureStore.setItemAsync(REFRESH_KEY, token);
}

export async function loadRefreshToken(): Promise<string | null> {
  try {
    return await SecureStore.getItemAsync(REFRESH_KEY);
  } catch {
    return null;
  }
}

export async function clearSession(): Promise<void> {
  accessTokenInMemory = null;
  accessExpiresAtMs = null;
  try {
    await SecureStore.deleteItemAsync(REFRESH_KEY);
  } catch {
    /* ignore */
  }
}

export async function saveLocale(locale: 'en' | 'fr' | 'ar'): Promise<void> {
  await SecureStore.setItemAsync(LOCALE_KEY, locale);
}

export async function loadLocale(): Promise<'en' | 'fr' | 'ar' | null> {
  try {
    const v = await SecureStore.getItemAsync(LOCALE_KEY);
    if (v === 'en' || v === 'fr' || v === 'ar') return v;
    return null;
  } catch {
    return null;
  }
}

export async function saveArabicNumerals(enabled: boolean): Promise<void> {
  await SecureStore.setItemAsync(ARABIC_NUMERALS_KEY, enabled ? '1' : '0');
}

export async function loadArabicNumerals(): Promise<boolean> {
  try {
    const v = await SecureStore.getItemAsync(ARABIC_NUMERALS_KEY);
    return v === '1';
  } catch {
    return false;
  }
}
