/**
 * Date formatting helpers. Hijri support for Zakat & Arabic locale.
 */

import moment from 'moment';
import hijri from 'moment-hijri';
import type { Locale } from '@zubbi/types';

export function formatDate(
  iso: string,
  locale: Locale = 'en',
  options: { withTime?: boolean; hijri?: boolean } = {},
): string {
  const { withTime = false, hijri: useHijri = false } = options;
  if (useHijri || (locale === 'ar' && options.hijri !== false && useHijri)) {
    const m = hijri(iso);
    return m.format('iD iMMMM iYYYY');
  }
  const localeTag = locale === 'ar' ? 'ar-TN' : locale === 'fr' ? 'fr-TN' : 'en-US';
  const d = new Date(iso);
  const opts: Intl.DateTimeFormatOptions = withTime
    ? { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }
    : { day: 'numeric', month: 'short', year: 'numeric' };
  return new Intl.DateTimeFormat(localeTag, opts).format(d);
}

export function formatHijriDate(iso: string): string {
  return hijri(iso).format('iD iMMMM iYYYY');
}

export function todayIso(): string {
  return new Date().toISOString();
}

export function daysBetween(fromIso: string, toIso: string): number {
  const a = moment(fromIso).startOf('day');
  const b = moment(toIso).startOf('day');
  return b.diff(a, 'days');
}

export function relativeDayLabel(iso: string, locale: Locale = 'en'): string {
  const target = moment(iso).startOf('day');
  const today = moment().startOf('day');
  const diff = today.diff(target, 'days');
  if (diff === 0) {
    if (locale === 'ar') return 'اليوم';
    if (locale === 'fr') return "Aujourd'hui";
    return 'Today';
  }
  if (diff === 1) {
    if (locale === 'ar') return 'أمس';
    if (locale === 'fr') return 'Hier';
    return 'Yesterday';
  }
  return formatDate(iso, locale);
}
