'use client';

import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import type { Locale } from '@zubbi/types';
import { resources as fallbackResources } from './bundles';

/**
 * react-i18next setup.
 *
 * When `@zubbi/i18n` ships its bundles, we'll do:
 *   import { resources as canonical } from '@zubbi/i18n';
 *   i18n.init({ resources: canonical, ... });
 *
 * For now we use the in-app fallback bundles so the app boots before the
 * sibling package lands. The structure (resources.<locale>.translation) is
 * already the same react-i18next default namespace, so swapping is a 1-liner.
 */

let initialized = false;

export function initI18n(initialLocale: Locale = 'en'): typeof i18n {
  if (initialized) return i18n;
  initialized = true;
  void i18n.use(initReactI18next).init({
    resources: fallbackResources,
    lng: initialLocale,
    fallbackLng: 'en',
    interpolation: { escapeValue: false },
    defaultNS: 'translation',
    returnNull: false,
  });
  return i18n;
}

export async function setLocale(locale: Locale): Promise<void> {
  await i18n.changeLanguage(locale);
  if (typeof document !== 'undefined') {
    document.documentElement.lang = locale;
    document.documentElement.dir = locale === 'ar' ? 'rtl' : 'ltr';
    document.cookie = `zubbi.locale=${locale}; path=/; max-age=31536000; SameSite=Lax`;
  }
}

export { i18n };
