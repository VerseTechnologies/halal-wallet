import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

/** Concatenate Tailwind classes with conflict resolution. */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

/** Convert Western digits to Arabic-Indic numerals. */
export function toArabicDigits(input: string): string {
  const map: Record<string, string> = {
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
  return input.replace(/[0-9]/g, (d) => map[d] ?? d);
}

/** Detect whether the current document is RTL. */
export function isRtl(locale: string): boolean {
  return locale === 'ar';
}
