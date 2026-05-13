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

type MillimesInput = number | string | bigint | null | undefined;

/** Coerce a value to bigint millimes (or null when undefined/invalid). */
function toBigIntMillimes(value: MillimesInput): bigint | null {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value === 'bigint') return value;
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return null;
    return BigInt(Math.trunc(value));
  }
  // string: strip whitespace
  const trimmed = String(value).trim();
  if (!trimmed) return null;
  try {
    return BigInt(trimmed);
  } catch {
    // last-ditch: try parsing as number, then to bigint
    const n = Number(trimmed);
    if (!Number.isFinite(n)) return null;
    return BigInt(Math.trunc(n));
  }
}

/**
 * Format an amount stored as integer millimes (1 DT = 1000 millimes) into a
 * locale-aware display string. All app monetary values are millimes — only the
 * UI layer ever sees DT. This avoids floating-point drift on Zakat math.
 *
 * Accepts `number | string | bigint | null | undefined` so the function is
 * resilient even when the API hasn't migrated off the BigInt-as-string
 * serializer yet.
 */
export function formatDT(
  millimes: MillimesInput,
  locale: Locale = 'en',
  opts: FormatOptions = {},
): string {
  const { useArabicNumerals = false, showCurrency = true, alwaysShowFraction = false } = opts;
  const big = toBigIntMillimes(millimes);
  const intlLocale = locale === 'ar' ? 'ar-TN' : locale === 'fr' ? 'fr-TN' : 'en-US';
  const suffix = locale === 'ar' ? 'د.ت' : 'DT';

  if (big === null) {
    let formatted = new Intl.NumberFormat(intlLocale, {
      minimumFractionDigits: alwaysShowFraction ? 3 : 0,
      maximumFractionDigits: 3,
    }).format(0);
    if (useArabicNumerals) formatted = toArabicDigits(formatted);
    return showCurrency ? `${formatted} ${suffix}` : formatted;
  }

  // Above MAX_SAFE_INTEGER: render the integer DT part as bigint string,
  // append the millimes remainder as ".xxx" fraction.
  if (
    big > BigInt(Number.MAX_SAFE_INTEGER) ||
    big < BigInt(Number.MIN_SAFE_INTEGER)
  ) {
    const negative = big < 0n;
    const abs = negative ? -big : big;
    const dtPart = abs / BigInt(MILLIMES_PER_DT);
    const milliPart = abs % BigInt(MILLIMES_PER_DT);
    const fraction = milliPart.toString().padStart(3, '0');
    let result = `${negative ? '-' : ''}${dtPart.toString()}.${fraction}`;
    if (useArabicNumerals) result = toArabicDigits(result);
    return showCurrency ? `${result} ${suffix}` : result;
  }

  const safe = Number(big);
  const dt = safe / MILLIMES_PER_DT;

  const fractionDigits =
    alwaysShowFraction || Math.abs(safe % MILLIMES_PER_DT) > 0 ? 3 : 0;

  let formatted = new Intl.NumberFormat(intlLocale, {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: 3,
  }).format(dt);

  if (useArabicNumerals) {
    formatted = toArabicDigits(formatted);
  }

  if (!showCurrency) return formatted;
  return `${formatted} ${suffix}`;
}

/**
 * Convert a DT decimal (user input) to integer millimes.
 *
 * Accepts:
 * - Latin digits (0-9)
 * - Arabic-Indic digits (٠-٩)
 * - Persian/Eastern Arabic digits (۰-۹)
 * - `,` or `.` as decimal separator (collapses to last `.`)
 * - whitespace (including NBSP)
 *
 * Negatives are rejected (returns 0) since amount fields are always positive.
 */
export function dtToMillimes(dt: number | string): number {
  if (typeof dt === 'number') {
    if (!Number.isFinite(dt) || dt < 0) return 0;
    return Math.round(dt * MILLIMES_PER_DT);
  }
  let s = String(dt);
  // strip whitespace including NBSP, thin spaces, narrow NBSP
  s = s.replace(/[\s   ]/g, '');
  if (!s) return 0;
  // map Eastern-Arabic ٠-٩ → 0-9
  s = s.replace(/[٠-٩]/g, (ch) =>
    String.fromCharCode(ch.charCodeAt(0) - 0x0660 + 0x30),
  );
  // map Persian ۰-۹ → 0-9
  s = s.replace(/[۰-۹]/g, (ch) =>
    String.fromCharCode(ch.charCodeAt(0) - 0x06F0 + 0x30),
  );
  // unify decimal separators: replace all commas with dots
  s = s.replace(/,/g, '.');
  // if multiple dots, keep only the LAST as decimal — earlier dots are thousands
  const lastDot = s.lastIndexOf('.');
  if (lastDot !== -1) {
    s = s.slice(0, lastDot).replace(/\./g, '') + s.slice(lastDot);
  }
  // reject negatives — strip leading minus and return 0 if negative
  if (s.startsWith('-')) return 0;
  const n = Number(s);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.round(n * MILLIMES_PER_DT);
}

/** Convert integer millimes to a DT decimal (for form inputs). */
export function millimesToDt(millimes: MillimesInput): number {
  const big = toBigIntMillimes(millimes);
  if (big === null) return 0;
  // For huge values we lose precision; the form-input use case is fine.
  return Number(big) / MILLIMES_PER_DT;
}

/** Coerce a money field (possibly string from API) to a safe number for math. */
export function asNumber(millimes: MillimesInput): number {
  const big = toBigIntMillimes(millimes);
  if (big === null) return 0;
  if (big > BigInt(Number.MAX_SAFE_INTEGER)) return Number.MAX_SAFE_INTEGER;
  if (big < BigInt(Number.MIN_SAFE_INTEGER)) return Number.MIN_SAFE_INTEGER;
  return Number(big);
}
