import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium transition-colors',
  {
    variants: {
      variant: {
        default: 'bg-slate-100 text-slate-700',
        primary: 'bg-[var(--color-primary-soft)] text-[var(--color-primary-deep)]',
        accent: 'bg-[var(--color-accent-soft)] text-[var(--color-accent)]',
        halal: 'bg-[var(--color-halal-soft)] text-[var(--color-halal)]',
        haram: 'bg-[var(--color-haram-soft)] text-[var(--color-haram)]',
        doubtful: 'bg-[var(--color-doubtful-soft)] text-[var(--color-doubtful)]',
        outline: 'border border-slate-200 text-slate-700',
      },
    },
    defaultVariants: { variant: 'default' },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { badgeVariants };
