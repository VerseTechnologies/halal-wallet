'use client';

import Link from 'next/link';
import { BrandLogo } from '@/components/layout/brand';
import { LanguageSwitcher } from '@/components/layout/language-switcher';

export function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-gradient-to-b from-white via-[#f8fafc] to-[#ecfdf5]">
      <header className="mx-auto flex max-w-5xl items-center justify-between px-5 py-5">
        <Link href="/" className="inline-flex">
          <BrandLogo />
        </Link>
        <LanguageSwitcher compact />
      </header>

      <main className="mx-auto flex max-w-md flex-col items-stretch px-5 pb-16 pt-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-7 shadow-[0_8px_30px_rgba(15,23,42,0.06)]">
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{title}</h1>
          {subtitle ? <p className="mt-1 text-sm text-slate-500">{subtitle}</p> : null}
          <div className="mt-6">{children}</div>
        </div>
        {footer ? <div className="mt-4 text-center text-sm text-slate-500">{footer}</div> : null}
      </main>
    </div>
  );
}
