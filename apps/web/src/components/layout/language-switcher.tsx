'use client';
import * as React from 'react';
import { useLocale } from '@/components/providers/locale-provider';
import { cn } from '@/lib/utils';
import type { Locale } from '@zubbi/types';

const LABELS: Record<Locale, string> = {
  en: 'EN',
  fr: 'FR',
  ar: 'العربية',
};

export function LanguageSwitcher({
  className,
  compact = false,
}: {
  className?: string;
  compact?: boolean;
}) {
  const { locale, setLocale } = useLocale();
  return (
    <div
      className={cn(
        'inline-flex items-center gap-1 rounded-full bg-slate-100 p-1 text-xs font-medium',
        className,
      )}
    >
      {(['en', 'fr', 'ar'] as Locale[]).map((l) => (
        <button
          key={l}
          type="button"
          onClick={() => void setLocale(l)}
          className={cn(
            'rounded-full px-3 py-1 transition-colors',
            locale === l
              ? 'bg-white text-[var(--color-primary-deep)] shadow-sm'
              : 'text-slate-600 hover:text-slate-800',
          )}
          aria-pressed={locale === l}
        >
          {compact ? l.toUpperCase() : LABELS[l]}
        </button>
      ))}
    </div>
  );
}
