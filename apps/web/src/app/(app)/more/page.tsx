'use client';

import * as React from 'react';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import {
  ChevronRight,
  HelpCircle,
  LogOut,
  Settings,
  Target,
} from 'lucide-react';
import { Card } from '@/components/ui/card';
import { useAuth } from '@/components/providers/auth-provider';

const HELP_URL = 'https://halalwallet.tn/help';

interface InternalRow {
  href: string;
  external?: false;
  label: string;
  icon: typeof Target;
  iconClass: string;
}

interface ExternalRow {
  href: string;
  external: true;
  label: string;
  icon: typeof HelpCircle;
  iconClass: string;
}

type Row = InternalRow | ExternalRow;

export default function MorePage() {
  const { t } = useTranslation();
  const { user, logout } = useAuth();

  const primaryRows: Row[] = [
    {
      href: '/goals',
      label: 'goals.title',
      icon: Target,
      iconClass: 'text-[var(--color-primary)]',
    },
    {
      href: '/settings',
      label: 'settings.title',
      icon: Settings,
      iconClass: 'text-[var(--color-primary)]',
    },
  ];

  const helpRow: Row = {
    href: HELP_URL,
    external: true,
    label: 'nav.help',
    icon: HelpCircle,
    iconClass: 'text-slate-500',
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 md:text-3xl">
          {t('nav.more')}
        </h1>
        {user ? (
          <p className="mt-1 text-sm text-slate-500">{user.email}</p>
        ) : null}
      </div>

      <Card className="overflow-hidden divide-y divide-slate-100">
        {primaryRows.map((row) => (
          <MoreRow key={row.href} row={row} t={t} />
        ))}
      </Card>

      <Card className="overflow-hidden">
        <MoreRow row={helpRow} t={t} />
      </Card>

      <Card className="overflow-hidden">
        <button
          type="button"
          onClick={() => void logout()}
          className="flex w-full items-center gap-3 px-4 py-4 text-start transition-colors active:bg-slate-100 hover:bg-slate-50"
        >
          <LogOut className="h-5 w-5 text-[var(--color-haram)]" />
          <span className="flex-1 text-sm font-semibold text-[var(--color-haram)]">
            {t('settings.logout')}
          </span>
        </button>
      </Card>
    </div>
  );
}

function MoreRow({ row, t }: { row: Row; t: (k: string) => string }) {
  const Icon = row.icon;
  const className =
    'flex items-center gap-3 px-4 py-4 transition-colors active:bg-slate-100 hover:bg-slate-50';
  const content = (
    <>
      <Icon className={`h-5 w-5 ${row.iconClass}`} />
      <span className="flex-1 text-sm font-medium text-slate-800">
        {t(row.label)}
      </span>
      <ChevronRight className="h-4 w-4 text-slate-400 rtl:rotate-180" />
    </>
  );
  if ('external' in row && row.external) {
    return (
      <a
        href={row.href}
        target="_blank"
        rel="noreferrer"
        className={className}
      >
        {content}
      </a>
    );
  }
  return (
    <Link href={row.href} className={className}>
      {content}
    </Link>
  );
}
