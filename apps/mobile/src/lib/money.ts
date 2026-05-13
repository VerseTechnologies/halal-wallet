/**
 * Money helpers — everything is integer millimes (1 DT = 1000 millimes).
 *
 * The API now emits monetary amounts as JSON `number` (with a string fallback
 * for values that exceed 2^53), so we accept `number | string | bigint` and
 * normalize defensively.
 */

import type { Locale } from '@zubbi/types';

const ARABIC_DIGITS: Record<string, string> = {
  '0': '٠',
  '1': '١',
  '2': '٢',
  '3': '٣',
  '4': '٤',
  '5': '٥',
  '6': '٦',
  '7': '٧',
  '8': '٨',
  '9': '٩',
};

// Eastern-Arabic (Arabic-Indic) ٠١٢٣٤٥٦٧٨٩
const EASTERN_ARABIC_DIGIT_MAP: Record<string, string> = (() => {
  const map: Record<string, string> = {};
  '٠١٢٣٤٥٦٧٨٩'.split('').forEach((d, i) => {
    map[d] = String(i);
  });
  // Persian (Extended Arabic-Indic) ۰۱۲۳۴۵۶۷۸۹
  '۰۱۲۳۴۵۶۷۸۹'.split('').forEach((d, i) => {
    map[d] = String(i);
  });
  return map;
})();

function normalizeDigits(input: string): string {
  return input.replace(/[٠-٩۰-۹]/g, (d) => EASTERN_ARABIC_DIGIT_MAP[d] ?? d);
}

/**
 * Coerce a value to millimes (integer). Defensive against:
 * - strings with whitespace or decimal trailing zeros (e.g. "4000.000")
 * - signed strings
 * - bigints
 */
export function toMillimes(value: number | string | bigint): number {
  if (typeof value === 'bigint') return Number(value);
  if (typeof value === 'number') return Math.trunc(value);
  // string path — drop everything after the first decimal point (the wire
  // contract is integers, but be defensive against API drift).
  const trimmed = value.trim();
  if (!trimmed) return 0;
  const head = trimmed.split('.')[0] || '0';
  try {
    return Number(BigInt(head));
  } catch {
    // Non-numeric — fall back to Number's lenient parsing.
    const n = Number(head);
    return Number.isFinite(n) ? Math.trunc(n) : 0;
  }
}

export function millimesToDT(millimes: number | string | bigint): number {
  const m = toMillimes(millimes);
  return m / 1000;
}

export interface FormatDtOptions {
  locale?: Locale;
  arabicNumerals?: boolean;
  showCurrency?: boolean;
  signed?: boolean;
}

export function formatDT(
  millimes: number | string | bigint,
  options: FormatDtOptions = {},
): string {
  const {
    locale = 'en',
    arabicNumerals = locale === 'ar',
    showCurrency = true,
    signed = false,
  } = options;

  const m = toMillimes(millimes);
  const abs = Math.abs(m);
  const dt = abs / 1000;

  // Locale-aware number formatting. When the toggle is off we explicitly ask
  // for Latin digits so the user's preference wins over the locale default.
  const localeTag = locale === 'ar' ? 'ar-TN' : locale === 'fr' ? 'fr-TN' : 'en-US';
  const formatter = new Intl.NumberFormat(localeTag, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 3,
    // `numberingSystem` is in the Intl spec but absent from RN's older lib.dom
    // typings; cast through `any` to keep things terse.
    ...({ numberingSystem: arabicNumerals ? 'arab' : 'latn' } as Record<string, unknown>),
  });
  let formatted = formatter.format(dt);

  if (arabicNumerals && locale !== 'ar') {
    // Some Intl builds ignore numberingSystem; force-map digits as a safety net.
    formatted = toArabicDigits(formatted);
  }

  const sign = m < 0 ? '−' : signed ? '+' : '';
  const currency = showCurrency ? (locale === 'ar' ? ' د.ت' : ' DT') : '';
  return `${sign}${formatted}${currency}`;
}

export function toArabicDigits(input: string): string {
  return input.replace(/[0-9]/g, (d) => ARABIC_DIGITS[d] ?? d);
}

/**
 * Parse a user-entered DT amount into integer millimes.
 *
 * Accepts Latin, Eastern-Arabic (٠-٩) and Persian (۰-۹) digits, commas or dots
 * as decimal separators, collapses thousands separators, strips whitespace,
 * and rejects negative input by returning 0.
 */
export function parseDtToMillimes(input: string): number {
  if (!input) return 0;
  // 1. Normalize Eastern-Arabic / Persian digits to ASCII
  let s = normalizeDigits(input);
  // 2. Strip whitespace
  s = s.replace(/\s+/g, '');
  if (!s) return 0;
  // 3. Reject leading minus — caller decides the sign for spend/income.
  if (s.startsWith('-') || s.startsWith('−')) return 0;
  // 4. Replace ALL commas with dots so "1,234,567" or "1 234,5" parses.
  s = s.replace(/,/g, '.');
  // 5. Collapse multiple dots: keep the last one as the decimal separator,
  //    treat earlier ones as thousands separators.
  const lastDot = s.lastIndexOf('.');
  if (lastDot !== -1) {
    const intPart = s.slice(0, lastDot).replace(/\./g, '');
    const fracPart = s.slice(lastDot + 1).replace(/\./g, '');
    s = `${intPart}.${fracPart}`;
  }
  const n = Number(s);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.round(n * 1000);
}

/**
 * Coerce any millimes-shaped value into a JS number suitable for sums.
 * Defends against API drift that might still emit strings for amounts.
 */
export function asMillimesNumber(value: number | string | bigint | null | undefined): number {
  if (value === null || value === undefined) return 0;
  return toMillimes(value);
}
