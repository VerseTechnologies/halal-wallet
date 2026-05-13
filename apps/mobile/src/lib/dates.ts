/**
 * Date formatting helpers. Hijri support for Zakat & Arabic locale.
 *
 * `moment-hijri` doesn't localize the month names per app locale, so we lift
 * the per-locale tables from the web client and apply them ourselves.
 */

import moment from 'moment';
import hijri from 'moment-hijri';
import type { Locale } from '@zubbi/types';

const HIJRI_MONTHS_AR = [
  'محرّم',
  'صفر',
  'ربيع الأول',
  'ربيع الآخر',
  'جمادى الأولى',
  'جمادى الآخرة',
  'رجب',
  'شعبان',
  'رمضان',
  'شوّال',
  'ذو القعدة',
  'ذو الحجة',
];

const HIJRI_MONTHS_EN = [
  'Muharram',
  'Safar',
  "Rabi' al-Awwal",
  "Rabi' al-Thani",
  'Jumada al-Awwal',
  'Jumada al-Thani',
  'Rajab',
  "Sha'ban",
  'Ramadan',
  'Shawwal',
  "Dhu al-Qi'dah",
  'Dhu al-Hijjah',
];

const HIJRI_MONTHS_FR = [
  'Mouharram',
  'Safar',
  'Rabi al-Awwal',
  'Rabi al-Thani',
  'Joumada al-Oula',
  'Joumada al-Thania',
  'Rajab',
  'Chaabane',
  'Ramadan',
  'Chawwal',
  'Dhou al-Qida',
  'Dhou al-Hijja',
];

function hijriMonths(locale: Locale): string[] {
  if (locale === 'ar') return HIJRI_MONTHS_AR;
  if (locale === 'fr') return HIJRI_MONTHS_FR;
  return HIJRI_MONTHS_EN;
}

/**
 * Format an ISO date.
 * - `useHijri` (or Arabic locale with `hijri !== false`) renders the Hijri
 *   calendar with localized month names.
 * - Otherwise uses `Intl.DateTimeFormat` with the locale tag.
 */
export function formatDate(
  iso: string,
  locale: Locale = 'en',
  options: { withTime?: boolean; hijri?: boolean } = {},
): string {
  const { withTime = false, hijri: hijriOpt } = options;
  // Auto-Hijri when locale is Arabic unless explicitly disabled.
  const useHijri = hijriOpt === true || (locale === 'ar' && hijriOpt !== false);
  if (useHijri) {
    return formatHijriDate(iso, locale);
  }
  const localeTag = locale === 'ar' ? 'ar-TN' : locale === 'fr' ? 'fr-TN' : 'en-US';
  const d = new Date(iso);
  const opts: Intl.DateTimeFormatOptions = withTime
    ? { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }
    : { day: 'numeric', month: 'short', year: 'numeric' };
  return new Intl.DateTimeFormat(localeTag, opts).format(d);
}

export function formatHijriDate(iso: string, locale: Locale = 'en'): string {
  // `moment-hijri` exposes month index via `iMonth()` (0-11).
  const m = hijri(iso);
  const day = m.format('iD');
  const monthIndex = Number(m.format('iM')) - 1;
  const year = m.format('iYYYY');
  const monthName = hijriMonths(locale)[monthIndex] ?? m.format('iMMMM');
  return `${day} ${monthName} ${year}`;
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
