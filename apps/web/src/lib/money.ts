import { MILLIMES_PER_DT, type Locale } from '@zubbi/types';
import { toArabicDigits } from './utils';

export interface FormatOptions {
  /** Use Arabic-Indic numerals when the locale is 'ar'. */
  useArabicNumerals?: boolean;
  /** Show the currency suffix (defaults to true). */
  showCurrency?: boolean;
  /** Always show fraction digits, even when amount is a whole DT. */
  alwaysShowFraction?: boolean;
}

/**
 * Format an amount stored as integer millimes (1 DT = 1000 millimes) into a
 * locale-aware display string. All app monetary values are millimes — only the
 * UI layer ever sees DT. This avoids floating-point drift on Zakat math.
 */
export function formatDT(
  millimes: number | null | undefined,
  locale: Locale = 'en',
  opts: FormatOptions = {},
): string {
  const { useArabicNumerals = false, showCurrency = true, alwaysShowFraction = false } = opts;
  const safe = typeof millimes === 'number' && Number.isFinite(millimes) ? millimes : 0;
  const dt = safe / MILLIMES_PER_DT;

  const fractionDigits =
    alwaysShowFraction || Math.abs(safe % MILLIMES_PER_DT) > 0 ? 3 : 0;

  const intlLocale = locale === 'ar' ? 'ar-TN' : locale === 'fr' ? 'fr-TN' : 'en-US';

  let formatted = new Intl.NumberFormat(intlLocale, {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: 3,
  }).format(dt);

  // If we asked for Arabic numerals explicitly (even in en/fr modes), convert.
  if (useArabicNumerals) {
    formatted = toArabicDigits(formatted);
  }

  if (!showCurrency) return formatted;
  return locale === 'ar' ? `${formatted} د.ت` : `${formatted} DT`;
}

/** Convert a DT decimal (user input) to integer millimes. */
export function dtToMillimes(dt: number | string): number {
  const n = typeof dt === 'string' ? Number(dt.replace(',', '.')) : dt;
  if (!Number.isFinite(n)) return 0;
  return Math.round(n * MILLIMES_PER_DT);
}

/** Convert integer millimes to a DT decimal (for form inputs). */
export function millimesToDt(millimes: number | null | undefined): number {
  const safe = typeof millimes === 'number' && Number.isFinite(millimes) ? millimes : 0;
  return safe / MILLIMES_PER_DT;
}
