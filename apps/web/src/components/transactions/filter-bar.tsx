'use client';

import * as React from 'react';
import { useTranslation } from 'react-i18next';
import { Search, X } from 'lucide-react';
import type { Category, HalalStatus } from '@zubbi/types';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

export interface Filters {
  search: string;
  categories: Category[];
  statuses: HalalStatus[];
}

const ALL_CATEGORIES: Category[] = [
  'groceries',
  'restaurants',
  'transport',
  'fuel',
  'utilities',
  'rent',
  'healthcare',
  'education',
  'family',
  'charity',
  'entertainment',
  'subscriptions',
  'shopping',
  'travel',
  'fees',
  'salary',
  'gift',
  'other',
];

export function FilterBar({ value, onChange }: { value: Filters; onChange: (v: Filters) => void }) {
  const { t } = useTranslation();
  const has = value.search || value.categories.length || value.statuses.length;

  function toggleStatus(s: HalalStatus) {
    onChange({
      ...value,
      statuses: value.statuses.includes(s)
        ? value.statuses.filter((x) => x !== s)
        : [...value.statuses, s],
    });
  }

  function toggleCategory(c: Category) {
    onChange({
      ...value,
      categories: value.categories.includes(c)
        ? value.categories.filter((x) => x !== c)
        : [...value.categories, c],
    });
  }

  return (
    <div className="space-y-3">
      <div className="relative">
        <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <Input
          value={value.search}
          onChange={(e) => onChange({ ...value, search: e.target.value })}
          placeholder={t('common.search')}
          className="ps-9"
        />
      </div>
      <div className="-mx-4 flex items-center gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
        {(['halal', 'doubtful', 'haram'] as HalalStatus[]).map((s) => {
          const active = value.statuses.includes(s);
          return (
            <button
              key={s}
              type="button"
              onClick={() => toggleStatus(s)}
              className={cn(
                'shrink-0 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors',
                active
                  ? s === 'halal'
                    ? 'border-[var(--color-halal-soft)] bg-[var(--color-halal-soft)] text-[var(--color-halal-deep)]'
                    : s === 'haram'
                      ? 'border-[var(--color-haram-soft)] bg-[var(--color-haram-soft)] text-[var(--color-haram-deep)]'
                      : 'border-[var(--color-doubtful-soft)] bg-[var(--color-doubtful-soft)] text-[var(--color-doubtful-deep)]'
                  : 'border-slate-200 bg-white text-slate-600 active:bg-slate-50 hover:border-slate-300',
              )}
            >
              {t(`transactions.${s}`)}
            </button>
          );
        })}
        {has ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="shrink-0"
            onClick={() => onChange({ search: '', categories: [], statuses: [] })}
          >
            <X className="h-3.5 w-3.5" />
            {t('transactions.clearFilters')}
          </Button>
        ) : null}
      </div>
      <details className="rounded-xl border border-slate-200 bg-white p-3">
        <summary className="cursor-pointer text-xs font-medium text-slate-600">
          {t('transactions.filters')}
        </summary>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {ALL_CATEGORIES.map((c) => {
            const active = value.categories.includes(c);
            return (
              <button key={c} type="button" onClick={() => toggleCategory(c)}>
                <Badge variant={active ? 'primary' : 'outline'}>{t(`categories.${c}`)}</Badge>
              </button>
            );
          })}
        </div>
      </details>
    </div>
  );
}
