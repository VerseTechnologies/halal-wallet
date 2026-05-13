/**
 * i18n bootstrap for the mobile app.
 *
 * Strings are bundled here for now (the shared `@zubbi/i18n` package will
 * absorb them once it's populated). Three languages: en, fr, ar.
 *
 * Locale flips between LTR and RTL via `I18nManager`. Because RN can't
 * hot-swap layout direction on iOS, we reload via `expo-updates` after toggling.
 */

import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { I18nManager } from 'react-native';
import * as Localization from 'expo-localization';
import * as Updates from 'expo-updates';
import { saveLocale, loadLocale } from '../auth/session';

import en from './locales/en';
import fr from './locales/fr';
import ar from './locales/ar';

export type AppLocale = 'en' | 'fr' | 'ar';

export async function bootstrapI18n(): Promise<AppLocale> {
  const stored = await loadLocale();
  const deviceTag = Localization.getLocales()[0]?.languageCode ?? 'en';
  const fallback: AppLocale =
    deviceTag === 'ar' || deviceTag === 'fr' || deviceTag === 'en' ? deviceTag : 'en';
  const locale: AppLocale = stored ?? fallback;

  await i18n.use(initReactI18next).init({
    lng: locale,
    fallbackLng: 'en',
    resources: {
      en: { translation: en },
      fr: { translation: fr },
      ar: { translation: ar },
    },
    interpolation: { escapeValue: false },
    react: { useSuspense: false },
    returnNull: false,
  });

  // Sync RTL on first launch if needed
  const wantRtl = locale === 'ar';
  if (I18nManager.isRTL !== wantRtl) {
    I18nManager.allowRTL(wantRtl);
    I18nManager.forceRTL(wantRtl);
  }

  return locale;
}

/**
 * Change locale at runtime. If RTL needs to flip, reload the bundle.
 *
 * Returns:
 * - `needsReload`: true when the RTL direction needs to change.
 * - `canAutoReload`: true when the runtime supports `Updates.reloadAsync()`
 *   (production builds and dev builds — NOT Expo Go). When false, the caller
 *   should show a "Please force-quit and reopen" message instead of waiting
 *   for a reload that will never happen.
 */
export async function changeLocale(
  next: AppLocale,
): Promise<{ needsReload: boolean; canAutoReload: boolean }> {
  await saveLocale(next);
  await i18n.changeLanguage(next);
  const wantRtl = next === 'ar';
  if (I18nManager.isRTL !== wantRtl) {
    I18nManager.allowRTL(wantRtl);
    I18nManager.forceRTL(wantRtl);
    const canAutoReload = Updates.isEnabled === true;
    if (canAutoReload) {
      setTimeout(() => {
        Updates.reloadAsync().catch(() => {
          /* fallthrough — caller already shows a restart prompt */
        });
      }, 400);
    }
    return { needsReload: true, canAutoReload };
  }
  return { needsReload: false, canAutoReload: true };
}

export default i18n;
