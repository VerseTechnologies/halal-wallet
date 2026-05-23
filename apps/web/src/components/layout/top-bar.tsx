'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { Bell, Settings } from 'lucide-react';
import { BrandLogo } from './brand';
import { LanguageSwitcher } from './language-switcher';
import { useAuth } from '@/components/providers/auth-provider';

const TITLES: Record<string, string> = {
  '/dashboard': 'nav.home',
  '/transactions': 'nav.transactions',
  '/transactions/new': 'transactions.addOne',
  '/budgets': 'nav.budgets',
  '/zakat': 'nav.zakat',
  '/goals': 'nav.goals',
  '/settings': 'nav.settings',
  '/more': 'nav.more',
};

export function TopBar() {
  const pathname = usePathname();
  const { t } = useTranslation();
  const { user, profile } = useAuth();
  const title = TITLES[pathname] ?? Object.entries(TITLES).find(([k]) => pathname.startsWith(`${k}/`))?.[1];

  return (
    <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-slate-200 bg-white/70 px-4 py-3 backdrop-blur-md md:px-6">
      <div className="flex items-center gap-3">
        <Link href="/dashboard" className="inline-flex md:hidden">
          <BrandLogo />
        </Link>
        <h1 className="hidden text-base font-semibold tracking-tight text-slate-900 md:block">
          {title ? t(title) : ''}
        </h1>
      </div>
      <div className="flex items-center gap-2">
        <LanguageSwitcher compact className="hidden sm:inline-flex" />
        <button
          type="button"
          className="grid h-9 w-9 place-items-center rounded-full text-slate-500 hover:bg-slate-100 hover:text-slate-700"
          aria-label={t('common.notifications')}
        >
          <Bell className="h-4 w-4" />
        </button>
        <Link
          href="/settings"
          className="grid h-9 w-9 place-items-center rounded-full text-slate-500 hover:bg-slate-100 hover:text-slate-700"
          aria-label={t('common.settings')}
        >
          <Settings className="h-4 w-4" />
        </Link>
        <div className="ms-1 hidden items-center gap-2 sm:flex">
          <div className="grid h-9 w-9 place-items-center rounded-full bg-[var(--color-primary)] text-xs font-semibold text-white">
            {(profile?.fullName ?? user?.email ?? 'U').slice(0, 1).toUpperCase()}
          </div>
        </div>
      </div>
    </header>
  );
}
