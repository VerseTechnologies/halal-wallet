'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { Home, Receipt, Wallet, Target, Sparkles, Settings } from 'lucide-react';
import { cn } from '@/lib/utils';

const ITEMS = [
  { href: '/dashboard', label: 'nav.home', icon: Home },
  { href: '/transactions', label: 'nav.transactions', icon: Receipt },
  { href: '/budgets', label: 'nav.budgets', icon: Wallet },
  { href: '/zakat', label: 'nav.zakat', icon: Sparkles },
  { href: '/goals', label: 'nav.goals', icon: Target },
  { href: '/settings', label: 'nav.settings', icon: Settings },
];

export function BottomNav() {
  const pathname = usePathname();
  const { t } = useTranslation();
  return (
    <nav
      aria-label={t('nav.bottomNavLabel')}
      className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/90 backdrop-blur-md md:hidden"
    >
      <ul className="mx-auto grid max-w-md grid-cols-6">
        {ITEMS.map((it) => {
          const Icon = it.icon;
          const active = pathname === it.href || pathname.startsWith(`${it.href}/`);
          return (
            <li key={it.href}>
              <Link
                href={it.href}
                className={cn(
                  'flex flex-col items-center gap-1 px-1 py-2.5 text-[10px] font-medium',
                  active
                    ? 'text-[var(--color-primary-deep)]'
                    : 'text-slate-500',
                )}
              >
                <Icon className={cn('h-5 w-5', active && 'stroke-[2.4]')} />
                <span>{t(it.label)}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
