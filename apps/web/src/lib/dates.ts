import moment from 'moment';
import 'moment/locale/fr';
import 'moment/locale/ar';
import momentHijri from 'moment-hijri';
import type { Locale } from '@zubbi/types';
import { toArabicDigits } from './utils';

const localeMap: Record<Locale, string> = { en: 'en', fr: 'fr', ar: 'ar' };

/** Format an ISO date string in the user's locale. */
export function formatDate(
  iso: string | Date,
  locale: Locale = 'en',
  fmt = 'D MMM YYYY',
  useArabicNumerals = false,
): string {
  const m = moment(iso);
  m.locale(localeMap[locale] ?? 'en');
  let out = m.format(fmt);
  if (useArabicNumerals && locale !== 'ar') out = toArabicDigits(out);
  return out;
}

/** Format a date in the Hijri (Islamic lunar) calendar. */
export function hijriDate(iso: string | Date, locale: Locale = 'en'): string {
  const m = momentHijri(iso);
  // moment-hijri uses iYYYY-iMM-iDD tokens. Output e.g. 12 Ramadan 1446
  const months = {
    en: [
      'Muharram',
      'Safar',
      "Rabi' I",
      "Rabi' II",
      'Jumada I',
      'Jumada II',
      'Rajab',
      "Sha'ban",
      'Ramadan',
      'Shawwal',
      "Dhu'l-Qi'dah",
      "Dhu'l-Hijjah",
    ],
    fr: [
      'Mouharram',
      'Safar',
      "Rabi' I",
      "Rabi' II",
      'Joumada I',
      'Joumada II',
      'Rajab',
      'Chaaban',
      'Ramadan',
      'Chawwal',
      "Dhou'l Qi'da",
      "Dhou'l Hijja",
    ],
    ar: [
      'محرم',
      'صفر',
      'ربيع الأول',
      'ربيع الثاني',
      'جمادى الأولى',
      'جمادى الآخرة',
      'رجب',
      'شعبان',
      'رمضان',
      'شوال',
      'ذو القعدة',
      'ذو الحجة',
    ],
  } as const;
  const day = m.iDate();
  const month = months[locale][m.iMonth()];
  const year = m.iYear();
  const raw = `${day} ${month} ${year}`;
  return locale === 'ar' ? toArabicDigits(raw) + ' هـ' : `${raw} AH`;
}

/**
 * Bucket a date relative to today: "today" | "yesterday" | weekday name (for
 * the last 7 days) | full date for older.
 */
export function relativeDateBucket(iso: string, locale: Locale = 'en'): string {
  const m = moment(iso).startOf('day');
  m.locale(localeMap[locale] ?? 'en');
  const now = moment().startOf('day');
  const diff = now.diff(m, 'days');
  if (diff <= 0) {
    return locale === 'fr' ? "Aujourd'hui" : locale === 'ar' ? 'اليوم' : 'Today';
  }
  if (diff === 1) {
    return locale === 'fr' ? 'Hier' : locale === 'ar' ? 'أمس' : 'Yesterday';
  }
  if (diff < 7) return m.format('dddd');
  return m.format('D MMM YYYY');
}

/** Days remaining in the current calendar month. */
export function daysLeftInMonth(): number {
  return moment().endOf('month').diff(moment(), 'days') + 1;
}

export { moment };
