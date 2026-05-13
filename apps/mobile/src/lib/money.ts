/**
 * Money helpers — everything is integer millimes (1 DT = 1000 millimes).
 * Some API responses (e.g. very large sums) may arrive as strings — accept both.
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

export function toMillimes(value: number | string | bigint): number {
  if (typeof value === 'bigint') return Number(value);
  if (typeof value === 'string') {
    const parsed = BigInt(value || '0');
    return Number(parsed);
  }
  return Math.trunc(value);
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

  // Locale-aware number formatting
  const localeTag = locale === 'ar' ? 'ar-TN' : locale === 'fr' ? 'fr-TN' : 'en-US';
  const formatter = new Intl.NumberFormat(localeTag, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 3,
  });
  let formatted = formatter.format(dt);

  if (arabicNumerals && locale !== 'ar') {
    // Force Arabic digits even when locale isn't ar (toggle in settings)
    formatted = toArabicDigits(formatted);
  }

  const sign = m < 0 ? '−' : signed ? '+' : '';
  const currency = showCurrency ? (locale === 'ar' ? ' د.ت' : ' DT') : '';
  return `${sign}${formatted}${currency}`;
}

export function toArabicDigits(input: string): string {
  return input.replace(/[0-9]/g, (d) => ARABIC_DIGITS[d] ?? d);
}

export function parseDtToMillimes(input: string): number {
  if (!input) return 0;
  // Accept comma or dot as decimal separator
  const normalized = input.replace(/\s/g, '').replace(',', '.');
  const n = Number(normalized);
  if (!Number.isFinite(n)) return 0;
  return Math.round(n * 1000);
}
