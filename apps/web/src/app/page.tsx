'use client';

import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { ArrowRight, Calculator, Target, Wallet, ShieldCheck } from 'lucide-react';
import { BrandLogo, BrandMark } from '@/components/layout/brand';
import { LanguageSwitcher } from '@/components/layout/language-switcher';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

export default function LandingPage() {
  const { t } = useTranslation();
  return (
    <div className="min-h-screen bg-gradient-to-b from-white via-[#f8fafc] to-[#ecfdf5]">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:start-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-white focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:shadow"
      >
        {t('common.skipToContent')}
      </a>
      {/* Top bar */}
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
        <BrandLogo />
        <nav className="flex items-center gap-2 sm:gap-3">
          <LanguageSwitcher compact />
          <Link href="/login">
            <Button variant="ghost" size="sm">
              {t('common.login')}
            </Button>
          </Link>
          <Link href="/signup">
            <Button size="sm">{t('common.signup')}</Button>
          </Link>
        </nav>
      </header>

      {/* Hero */}
      <main id="main">
      <section className="relative mx-auto max-w-6xl px-5 pb-12 pt-10 sm:pt-20">
        <div className="grid items-center gap-12 lg:grid-cols-2">
          <div className="relative">
            <div
              aria-hidden
              className="absolute -left-12 -top-10 h-72 w-72 rounded-full bg-[var(--color-primary-soft)] opacity-60 blur-3xl"
            />
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--color-primary-soft)] px-3 py-1 text-xs font-medium text-[var(--color-primary-deep)]">
              <ShieldCheck className="h-3.5 w-3.5" />
              {t('common.appName')} · TND
            </span>
            <h1 className="mt-5 text-balance text-4xl font-semibold leading-tight tracking-tight text-slate-900 sm:text-5xl lg:text-6xl">
              {t('landing.heroTitle')}
            </h1>
            <p className="mt-5 max-w-xl text-balance text-base text-slate-600 sm:text-lg">
              {t('landing.heroSub')}
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link href="/signup">
                <Button size="xl" className="group">
                  {t('common.getStarted')}
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 rtl:rotate-180 rtl:group-hover:-translate-x-0.5" />
                </Button>
              </Link>
              <Link href="/login">
                <Button size="xl" variant="ghost">
                  {t('common.login')}
                </Button>
              </Link>
            </div>

            <ul className="mt-10 grid gap-2 text-sm text-slate-600 sm:grid-cols-2">
              <li className="flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-accent)]" />
                {t('landing.features.flagging')}
              </li>
              <li className="flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-accent)]" />
                {t('landing.features.zakat')}
              </li>
              <li className="flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-accent)]" />
                {t('landing.features.ocr')}
              </li>
              <li className="flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-accent)]" />
                {t('landing.features.trilingual')}
              </li>
            </ul>
          </div>

          {/* Hero card preview */}
          <div className="relative">
            <div
              aria-hidden
              className="absolute -right-10 -top-10 h-72 w-72 rounded-full bg-[var(--color-accent-soft)] opacity-60 blur-3xl"
            />
            <Card className="relative overflow-hidden p-0">
              <div className="bg-[var(--color-primary)] p-6 text-white">
                <div className="flex items-center justify-between text-xs opacity-90">
                  <span>{t('landing.hero.financialHealth')}</span>
                  <span>{t('landing.hero.thisMonth')}</span>
                </div>
                <div className="mt-4 flex items-baseline gap-2">
                  <span className="text-5xl font-semibold tracking-tight">82</span>
                  <span className="text-sm opacity-80">/ 100</span>
                </div>
                <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-white/20">
                  <div className="h-full w-[82%] rounded-full bg-[var(--color-accent)]" />
                </div>
                <div className="mt-4 grid grid-cols-4 gap-2 text-[10px] uppercase tracking-wider opacity-90">
                  <div>{t('landing.hero.budgetChip', { value: 80 })}</div>
                  <div>{t('landing.hero.halalChip', { value: 91 })}</div>
                  <div>{t('landing.hero.saveChip', { value: 74 })}</div>
                  <div>{t('landing.hero.zakatChip', { value: 70 })}</div>
                </div>
              </div>
              <CardContent className="space-y-3 p-6">
                {(
                  [
                    {
                      key: 'carrefour',
                      merchant: t('landing.preview.merchants.carrefour'),
                      amount: t('landing.preview.amounts.carrefour'),
                      status: t('landing.preview.status.halal'),
                      tone: 'halal',
                    },
                    {
                      key: 'interestFee',
                      merchant: t('landing.preview.merchants.interestFee'),
                      amount: t('landing.preview.amounts.interestFee'),
                      status: t('landing.preview.status.haram'),
                      tone: 'haram',
                    },
                    {
                      key: 'steg',
                      merchant: t('landing.preview.merchants.steg'),
                      amount: t('landing.preview.amounts.steg'),
                      status: t('landing.preview.status.halal'),
                      tone: 'halal',
                    },
                    {
                      key: 'restaurantSidi',
                      merchant: t('landing.preview.merchants.restaurantSidi'),
                      amount: t('landing.preview.amounts.restaurantSidi'),
                      status: t('landing.preview.status.doubtful'),
                      tone: 'doubtful',
                    },
                  ] as const
                ).map((tx) => (
                  <div key={tx.key} className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-3">
                      <span className="grid h-9 w-9 place-items-center rounded-full bg-slate-100 text-slate-500">
                        <Wallet className="h-4 w-4" />
                      </span>
                      <div>
                        <div className="font-medium text-slate-900">{tx.merchant}</div>
                        <div className="text-xs text-slate-500">{t('landing.hero.today')}</div>
                      </div>
                    </div>
                    <div className="text-right rtl:text-left">
                      <div className="font-medium text-slate-800">{tx.amount}</div>
                      <span
                        className={
                          tx.tone === 'halal'
                            ? 'rounded-full bg-[var(--color-halal-soft)] px-2 py-0.5 text-[10px] font-medium text-[var(--color-halal)]'
                            : tx.tone === 'haram'
                              ? 'rounded-full bg-[var(--color-haram-soft)] px-2 py-0.5 text-[10px] font-medium text-[var(--color-haram)]'
                              : 'rounded-full bg-[var(--color-doubtful-soft)] px-2 py-0.5 text-[10px] font-medium text-[var(--color-doubtful)]'
                        }
                      >
                        {tx.status}
                      </span>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="mx-auto max-w-6xl px-5 py-16">
        <div className="grid gap-5 md:grid-cols-3">
          <FeatureCard
            icon={<Wallet className="h-5 w-5" />}
            title={t('landing.feature1Title')}
            desc={t('landing.feature1Desc')}
          />
          <FeatureCard
            icon={<Calculator className="h-5 w-5" />}
            title={t('landing.feature2Title')}
            desc={t('landing.feature2Desc')}
            accent
          />
          <FeatureCard
            icon={<Target className="h-5 w-5" />}
            title={t('landing.feature3Title')}
            desc={t('landing.feature3Desc')}
          />
        </div>
      </section>

      {/* CTA strip */}
      <section className="mx-auto max-w-6xl px-5 pb-20">
        <Card className="overflow-hidden bg-[var(--color-primary)] text-white">
          <CardContent className="flex flex-col items-start justify-between gap-6 p-8 md:flex-row md:items-center">
            <div>
              <h3 className="text-2xl font-semibold">{t('landing.heroTitle')}</h3>
              <p className="mt-1 text-white/80">{t('landing.heroSub')}</p>
            </div>
            <Link href="/signup">
              <Button variant="accent" size="lg">
                {t('common.getStarted')}
              </Button>
            </Link>
          </CardContent>
        </Card>
      </section>

      </main>
      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white/70 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-5 py-6 text-sm text-slate-500 md:flex-row">
          <div className="flex items-center gap-2">
            <BrandMark size={20} />
            <span>{t('landing.footer')}</span>
          </div>
          <LanguageSwitcher />
        </div>
      </footer>
    </div>
  );
}

function FeatureCard({
  icon,
  title,
  desc,
  accent = false,
}: {
  icon: React.ReactNode;
  title: string;
  desc: string;
  accent?: boolean;
}) {
  return (
    <Card className="group h-full transition-shadow hover:shadow-lg">
      <CardContent className="space-y-3 p-6">
        <span
          className={
            accent
              ? 'inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
              : 'inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--color-primary-soft)] text-[var(--color-primary-deep)]'
          }
        >
          {icon}
        </span>
        <h3 className="text-lg font-semibold text-slate-900">{title}</h3>
        <p className="text-sm leading-relaxed text-slate-600">{desc}</p>
      </CardContent>
    </Card>
  );
}
