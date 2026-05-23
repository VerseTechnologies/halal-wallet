'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { Wallet, ListChecks, Wallet2, Coins, EllipsisVertical } from 'lucide-react';
import { cn } from '@/lib/utils';

interface NavItem {
  href: string;
  label: string;
  icon: typeof Wallet;
  match?: string[];
  accent?: boolean;
}

const ITEMS: NavItem[] = [
  { href: '/dashboard', label: 'nav.home', icon: Wallet },
  { href: '/transactions', label: 'nav.transactions', icon: ListChecks },
  { href: '/budgets', label: 'nav.budgets', icon: Wallet2 },
  { href: '/zakat', label: 'nav.zakat', icon: Coins, accent: true },
  // The "More" tab is the entry point for Goals, Settings, Help & Sign out.
  // It activates for any of those routes too — so users see the tab as
  // selected when they drill into Goals/Settings from More.
  {
    href: '/more',
    label: 'nav.more',
    icon: EllipsisVertical,
    match: ['/more', '/goals', '/settings'],
  },
];

export function BottomNav() {
  const pathname = usePathname();
  const { t } = useTranslation();
  return (
    <nav
      aria-label={t('nav.bottomNavLabel')}
      className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 backdrop-blur-md md:hidden"
      style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
    >
      <ul className="mx-auto grid max-w-md grid-cols-5">
        {ITEMS.map((it) => {
          const Icon = it.icon;
          const candidates = it.match ?? [it.href];
          const active = candidates.some(
            (h) => pathname === h || pathname.startsWith(`${h}/`),
          );
          // Zakat keeps the gold accent for both icon (always) and the
          // active label colour. Other tabs use the primary deep palette.
          const activeColor = it.accent
            ? 'text-[var(--color-accent)]'
            : 'text-[var(--color-primary-deep)]';
          const iconColor = it.accent
            ? 'text-[var(--color-accent)]'
            : active
              ? 'text-[var(--color-primary-deep)]'
              : 'text-slate-500';
          return (
            <li key={it.href}>
              <Link
                href={it.href}
                aria-label={t(it.label)}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex h-14 flex-col items-center justify-center gap-0.5 px-1 text-[10px] font-medium',
                  active ? activeColor : 'text-slate-500',
                  'active:bg-slate-100/60',
                )}
              >
                <Icon
                  className={cn(
                    'h-5 w-5 transition-colors',
                    iconColor,
                    active && 'stroke-[2.4]',
                  )}
                />
                <span>{t(it.label)}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
