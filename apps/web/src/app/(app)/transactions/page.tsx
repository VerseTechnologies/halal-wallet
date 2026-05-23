'use client';

import * as React from 'react';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { FilterBar, type Filters } from '@/components/transactions/filter-bar';
import { TransactionList } from '@/components/transactions/transaction-list';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/components/providers/auth-provider';
import { listTransactions } from '@/lib/api/transactions';
import type { Transaction } from '@zubbi/types';

export default function TransactionsPage() {
  const { t } = useTranslation();
  const { profile } = useAuth();
  const hideHalal = profile?.classificationStrictness === 'track_only';

  const [items, setItems] = React.useState<Transaction[]>([]);
  const [filters, setFilters] = React.useState<Filters>({ search: '', categories: [], statuses: [] });
  const [loading, setLoading] = React.useState(true);
  const [cursor, setCursor] = React.useState<string | null>(null);
  const [loadingMore, setLoadingMore] = React.useState(false);

  React.useEffect(() => {
    let cancelled = false;
    setLoading(true);
    (async () => {
      try {
        const res = await listTransactions({
          search: filters.search || undefined,
          category: filters.categories.length ? filters.categories : undefined,
          halalStatus: filters.statuses.length ? filters.statuses : undefined,
          limit: 50,
        });
        if (cancelled) return;
        setItems(res.items);
        setCursor(res.nextCursor);
      } catch {
        if (!cancelled) {
          setItems([]);
          setCursor(null);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [filters]);

  async function loadMore() {
    if (!cursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const res = await listTransactions({
        search: filters.search || undefined,
        category: filters.categories.length ? filters.categories : undefined,
        halalStatus: filters.statuses.length ? filters.statuses : undefined,
        cursor,
        limit: 50,
      });
      setItems((cur) => [...cur, ...res.items]);
      setCursor(res.nextCursor);
    } finally {
      setLoadingMore(false);
    }
  }

  function onUpdated(tx: Transaction) {
    setItems((cur) => cur.map((x) => (x.id === tx.id ? tx : x)));
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 md:text-3xl">
            {t('transactions.title')}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {t('transactions.entriesCount', { count: items.length })}
          </p>
        </div>
        {/* Desktop inline action — hidden on mobile where a FAB takes over */}
        <Link href="/transactions/new" className="hidden md:block">
          <Button>
            <Plus className="h-4 w-4" />
            {t('transactions.addOne')}
          </Button>
        </Link>
      </div>

      <FilterBar value={filters} onChange={setFilters} />

      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-20" />
          <Skeleton className="h-20" />
          <Skeleton className="h-20" />
        </div>
      ) : (
        <TransactionList
          transactions={items}
          hideHalal={hideHalal}
          onUpdated={onUpdated}
          emptyHint={
            <Link href="/transactions/new" className="text-[var(--color-primary-deep)] underline">
              {t('transactions.addOne')}
            </Link>
          }
        />
      )}

      {cursor ? (
        <div className="flex justify-center">
          <Button variant="secondary" onClick={() => void loadMore()} disabled={loadingMore}>
            {loadingMore ? t('common.loading') : t('transactions.loadMore')}
          </Button>
        </div>
      ) : null}

      {/* Mobile floating action button (mirrors the native app). Sits
       * above the bottom nav, respects safe-area inset. */}
      <Link
        href="/transactions/new"
        aria-label={t('transactions.addOne')}
        className="fixed end-4 z-30 grid h-14 w-14 place-items-center rounded-full bg-[var(--color-primary)] text-white shadow-[0_8px_20px_rgba(15,118,110,0.35)] transition-transform active:scale-95 md:hidden"
        style={{ bottom: 'calc(env(safe-area-inset-bottom, 0px) + 5rem)' }}
      >
        <Plus className="h-6 w-6" />
      </Link>
    </div>
  );
}
