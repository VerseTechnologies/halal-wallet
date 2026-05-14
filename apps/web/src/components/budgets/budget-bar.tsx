'use client';

import { cn } from '@/lib/utils';

export function BudgetBar({
  spent,
  limit,
}: {
  spent: number | string | bigint;
  limit: number | string | bigint;
}) {
  const s = Number(BigInt(spent as unknown as bigint | number | string));
  const l = Number(BigInt(limit as unknown as bigint | number | string));
  const pct = l > 0 ? Math.min(120, (s / l) * 100) : 0;
  // Tiers: 0–80% green, 80–100% gold/amber (doubtful), 100%+ red (haram).
  const tone =
    pct >= 100
      ? 'bg-[var(--color-haram)]'
      : pct >= 80
        ? 'bg-[var(--color-doubtful)]'
        : 'bg-[var(--color-halal)]';
  return (
    <div className="space-y-1.5">
      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
        <div className={cn('h-full transition-all', tone)} style={{ width: `${Math.min(pct, 100)}%` }} />
      </div>
    </div>
  );
}
