'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { Home, Receipt, Wallet, Target, Settings, Sparkles } from 'lucide-react';
import { BrandLogo } from './brand';
import { cn } from '@/lib/utils';

const ITEMS = [
  { href: '/dashboard', label: 'nav.home', icon: Home },
  { href: '/transactions', label: 'nav.transactions', icon: Receipt },
  { href: '/budgets', label: 'nav.budgets', icon: Wallet },
  { href: '/zakat', label: 'nav.zakat', icon: Sparkles },
  { href: '/goals', label: 'nav.goals', icon: Target },
  { href: '/settings', label: 'nav.settings', icon: Settings },
];

export function Sidebar() {
  const pathname = usePathname();
  const { t } = useTranslation();
  return (
    <aside
      aria-label={t('nav.sidebarLabel')}
      className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-e border-slate-200 bg-white/70 backdrop-blur-md md:flex"
    >
      <div className="px-5 py-6">
        <Link href="/dashboard" className="inline-flex">
          <BrandLogo />
        </Link>
      </div>
      <nav aria-label={t('nav.primaryNavLabel')} className="flex-1 space-y-1 px-3">
        {ITEMS.map((it) => {
          const Icon = it.icon;
          const active = pathname === it.href || pathname.startsWith(`${it.href}/`);
          return (
            <Link
              key={it.href}
              href={it.href}
              className={cn(
                'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors',
                active
                  ? 'bg-[var(--color-primary-soft)] text-[var(--color-primary-deep)]'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
              )}
            >
              <Icon className="h-4 w-4" />
              {t(it.label)}
            </Link>
          );
        })}
      </nav>
      <div className="px-4 py-4 text-xs text-slate-400">
        © {new Date().getFullYear()} Halal Wallet
      </div>
    </aside>
  );
}
