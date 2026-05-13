'use client';

import { cn } from '@/lib/utils';

export function BudgetBar({
  spent,
  limit,
}: {
  spent: number;
  limit: number;
}) {
  const pct = limit > 0 ? Math.min(120, (spent / limit) * 100) : 0;
  const tone =
    pct >= 100
      ? 'bg-[var(--color-haram)]'
      : pct >= 80
        ? 'bg-[var(--color-doubtful)]'
        : pct >= 50
          ? 'bg-[var(--color-doubtful-soft)]'
          : 'bg-[var(--color-halal)]';
  return (
    <div className="space-y-1.5">
      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
        <div className={cn('h-full transition-all', tone)} style={{ width: `${Math.min(pct, 100)}%` }} />
      </div>
    </div>
  );
}
