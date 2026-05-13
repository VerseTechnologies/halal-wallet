'use client';

import * as React from 'react';
import type { Locale } from '@zubbi/types';
import { initI18n, setLocale as i18nSet } from '@/lib/i18n/config';

interface LocaleContextValue {
  locale: Locale;
  useArabicNumerals: boolean;
  setLocale: (l: Locale) => Promise<void>;
  setUseArabicNumerals: (v: boolean) => void;
}

const LocaleContext = React.createContext<LocaleContextValue | null>(null);

export function useLocale(): LocaleContextValue {
  const ctx = React.useContext(LocaleContext);
  if (!ctx) throw new Error('useLocale must be used inside <LocaleProvider />');
  return ctx;
}

export function LocaleProvider({
  initialLocale,
  children,
}: {
  initialLocale: Locale;
  children: React.ReactNode;
}) {
  // initialize i18n once on the client
  React.useMemo(() => initI18n(initialLocale), [initialLocale]);

  const [locale, setLocaleState] = React.useState<Locale>(initialLocale);
  const [useArabicNumerals, setUseArabicNumerals] = React.useState<boolean>(() => {
    if (typeof document === 'undefined') return false;
    return document.cookie.includes('zubbi.arNum=1');
  });

  React.useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = locale === 'ar' ? 'rtl' : 'ltr';
  }, [locale]);

  const setLocale = React.useCallback(async (l: Locale) => {
    await i18nSet(l);
    setLocaleState(l);
  }, []);

  const onArabicNumerals = React.useCallback((v: boolean) => {
    setUseArabicNumerals(v);
    if (typeof document !== 'undefined') {
      document.cookie = `zubbi.arNum=${v ? '1' : '0'}; path=/; max-age=31536000; SameSite=Lax`;
    }
  }, []);

  const value = React.useMemo<LocaleContextValue>(
    () => ({ locale, useArabicNumerals, setLocale, setUseArabicNumerals: onArabicNumerals }),
    [locale, useArabicNumerals, setLocale, onArabicNumerals],
  );

  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}
