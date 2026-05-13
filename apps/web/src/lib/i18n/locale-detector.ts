import type { Locale } from '@zubbi/types';

const SUPPORTED: Locale[] = ['en', 'fr', 'ar'];

function isLocale(v: string | undefined | null): v is Locale {
  return !!v && (SUPPORTED as string[]).includes(v);
}

/** Best-effort locale detector for SSR — reads cookie, falls back to Accept-Language. */
export function detectLocale(opts: {
  cookieValue?: string | null;
  acceptLanguage?: string | null;
}): Locale {
  if (isLocale(opts.cookieValue)) return opts.cookieValue;
  const al = (opts.acceptLanguage ?? '').toLowerCase();
  if (al.startsWith('ar')) return 'ar';
  if (al.startsWith('fr')) return 'fr';
  return 'en';
}

/** Client-side detector: cookie + navigator.language. */
export function detectLocaleClient(): Locale {
  if (typeof document === 'undefined') return 'en';
  const cookieLocale = document.cookie
    .split('; ')
    .find((row) => row.startsWith('zubbi.locale='))
    ?.split('=')[1];
  if (isLocale(cookieLocale)) return cookieLocale;
  const nav = navigator.language?.toLowerCase() ?? '';
  if (nav.startsWith('ar')) return 'ar';
  if (nav.startsWith('fr')) return 'fr';
  return 'en';
}

export const SUPPORTED_LOCALES = SUPPORTED;
