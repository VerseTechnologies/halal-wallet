import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { bootstrapI18n, changeLocale as changeLocaleImpl, type AppLocale } from './config';
import { loadArabicNumerals, saveArabicNumerals } from '../auth/session';
import { I18nManager } from 'react-native';

interface LocaleState {
  locale: AppLocale;
  ready: boolean;
  isRTL: boolean;
  arabicNumerals: boolean;
  setLocale: (next: AppLocale) => Promise<{ needsReload: boolean; canAutoReload: boolean }>;
  setArabicNumerals: (enabled: boolean) => Promise<void>;
}

const LocaleCtx = createContext<LocaleState | null>(null);

export function LocaleProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<AppLocale>('en');
  const [ready, setReady] = useState(false);
  const [arabicNumerals, setArabicNumeralsState] = useState(false);

  useEffect(() => {
    let mounted = true;
    (async () => {
      const lc = await bootstrapI18n();
      const an = await loadArabicNumerals();
      if (!mounted) return;
      setLocaleState(lc);
      setArabicNumeralsState(an);
      setReady(true);
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const setLocale = useCallback(async (next: AppLocale) => {
    const res = await changeLocaleImpl(next);
    setLocaleState(next);
    return res;
  }, []);

  const setArabicNumerals = useCallback(async (enabled: boolean) => {
    await saveArabicNumerals(enabled);
    setArabicNumeralsState(enabled);
  }, []);

  return (
    <LocaleCtx.Provider
      value={{
        locale,
        ready,
        isRTL: I18nManager.isRTL,
        arabicNumerals,
        setLocale,
        setArabicNumerals,
      }}
    >
      {children}
    </LocaleCtx.Provider>
  );
}

export function useLocale(): LocaleState {
  const ctx = useContext(LocaleCtx);
  if (!ctx) throw new Error('useLocale must be used within LocaleProvider');
  return ctx;
}
