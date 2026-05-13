'use client';

import { cn } from '@/lib/utils';

export function ComponentChip({
  label,
  value,
  weight,
  tone = 'primary',
}: {
  label: string;
  value: number;
  weight: number;
  tone?: 'primary' | 'accent';
}) {
  const safe = Math.max(0, Math.min(100, value));
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4">
      <div className="flex items-center justify-between text-xs text-slate-500">
        <span className="font-medium uppercase tracking-wide">{label}</span>
        <span>{Math.round(weight * 100)}%</span>
      </div>
      <div className="mt-1 flex items-baseline gap-1.5">
        <span className="text-2xl font-semibold tracking-tight text-slate-900">{Math.round(safe)}</span>
        <span className="text-xs text-slate-400">/100</span>
      </div>
      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
        <div
          className={cn(
            'h-full rounded-full',
            tone === 'accent' ? 'bg-[var(--color-accent)]' : 'bg-[var(--color-primary)]',
          )}
          style={{ width: `${safe}%` }}
        />
      </div>
    </div>
  );
}
