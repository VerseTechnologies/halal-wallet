'use client';

import * as React from 'react';
import { useTranslation } from 'react-i18next';
import { Globe, LogOut, RefreshCcw, Sparkles } from 'lucide-react';
import type { ClassificationStrictness, Locale, SavingsGoal } from '@zubbi/types';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useToast } from '@/components/ui/toast';
import { useAuth } from '@/components/providers/auth-provider';
import { useLocale } from '@/components/providers/locale-provider';
import { listGoals } from '@/lib/api/goals';
import { updateProfile } from '@/lib/api/profile';
import { reclassifyAll } from '@/lib/api/transactions';
import { ApiError } from '@/lib/api/client';
import { cn } from '@/lib/utils';

export default function SettingsPage() {
  const { t } = useTranslation();
  const toast = useToast();
  const { profile, refresh, logout } = useAuth();
  const { locale, setLocale, useArabicNumerals, setUseArabicNumerals } = useLocale();
  const [goals, setGoals] = React.useState<SavingsGoal[]>([]);
  const [busy, setBusy] = React.useState(false);
  const isDev = process.env.NEXT_PUBLIC_ENV === 'development';

  React.useEffect(() => {
    void listGoals()
      .then(setGoals)
      .catch(() => setGoals([]));
  }, []);

  async function onChangeStrictness(v: ClassificationStrictness) {
    try {
      await updateProfile({ classificationStrictness: v });
      await refresh();
      toast.add({ title: t('common.saved'), intent: 'success' });
    } catch (err) {
      toast.add({
        title: t('common.error'),
        description: err instanceof ApiError ? err.message : undefined,
        intent: 'error',
      });
    }
  }

  async function onReclassifyAll() {
    setBusy(true);
    try {
      const res = await reclassifyAll();
      toast.add({
        title: 'Re-classified',
        description: `${res.updated} transactions updated.`,
        intent: 'success',
      });
    } catch (err) {
      toast.add({
        title: t('common.error'),
        description: err instanceof ApiError ? err.message : undefined,
        intent: 'error',
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 md:text-3xl">
          {t('settings.title')}
        </h1>
        {profile ? (
          <p className="mt-1 text-sm text-slate-500">
            {profile.fullName} · {profile.locale.toUpperCase()}
          </p>
        ) : null}
      </div>

      {/* Language */}
      <Card>
        <CardContent className="space-y-4 p-6">
          <div className="flex items-center gap-2">
            <Globe className="h-4 w-4 text-slate-500" />
            <div className="text-sm font-semibold text-slate-900">{t('settings.language')}</div>
          </div>
          <div className="inline-flex gap-1 rounded-full bg-slate-100 p-1">
            {(['en', 'fr', 'ar'] as Locale[]).map((l) => (
              <button
                key={l}
                onClick={() => void setLocale(l)}
                className={cn(
                  'rounded-full px-4 py-1.5 text-sm font-medium transition-colors',
                  locale === l
                    ? 'bg-white text-[var(--color-primary-deep)] shadow-sm'
                    : 'text-slate-600',
                )}
              >
                {l === 'en' ? 'English' : l === 'fr' ? 'Français' : 'العربية'}
              </button>
            ))}
          </div>
          <Row
            title={t('settings.arabicNumerals')}
            control={
              <Toggle on={useArabicNumerals} onToggle={() => setUseArabicNumerals(!useArabicNumerals)} />
            }
          />
        </CardContent>
      </Card>

      {/* Halal strictness */}
      <Card>
        <CardContent className="space-y-4 p-6">
          <div className="text-sm font-semibold text-slate-900">{t('settings.strictness')}</div>
          <Select
            value={profile?.classificationStrictness ?? 'balanced'}
            onValueChange={(v) => void onChangeStrictness(v as ClassificationStrictness)}
          >
            <SelectTrigger className="max-w-sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="strict">{t('onboarding.strict')}</SelectItem>
              <SelectItem value="balanced">{t('onboarding.balanced')}</SelectItem>
              <SelectItem value="track_only">{t('onboarding.trackOnly')}</SelectItem>
            </SelectContent>
          </Select>
          <Row
            title={t('settings.reclassifyAll')}
            subtitle={t('settings.reclassifyAllDesc')}
            control={
              <Button variant="secondary" onClick={() => void onReclassifyAll()} disabled={busy}>
                <RefreshCcw className={cn('h-4 w-4', busy && 'animate-spin')} />
                {t('settings.reclassifyAll')}
              </Button>
            }
          />
        </CardContent>
      </Card>

      {/* Round-up */}
      <Card>
        <CardContent className="space-y-4 p-6">
          <Row
            title={t('settings.roundUp')}
            subtitle={t('settings.roundUpDesc')}
            control={
              <Select
                value={goals.find((g) => g.isDefaultRoundUp)?.id ?? ''}
                onValueChange={() => {
                  /* PATCH /goals/:id { isDefaultRoundUp: true } — left as TODO until UX is finalized */
                  toast.add({
                    title: 'Round-up',
                    description: 'Linked goal will be saved next.',
                    intent: 'success',
                  });
                }}
              >
                <SelectTrigger className="w-48">
                  <SelectValue placeholder={t('settings.defaultGoal')} />
                </SelectTrigger>
                <SelectContent>
                  {goals.map((g) => (
                    <SelectItem key={g.id} value={g.id}>
                      {g.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            }
          />
        </CardContent>
      </Card>

      {/* Demo seed */}
      <Card>
        <CardContent className="space-y-2 p-6">
          <div className="text-sm font-semibold text-slate-900">{t('settings.demoSeed')}</div>
          <Tooltip>
            <TooltipTrigger asChild>
              <span className="inline-block">
                <Button variant="secondary" disabled={!isDev}>
                  <Sparkles className="h-4 w-4" />
                  {t('settings.demoSeed')}
                </Button>
              </span>
            </TooltipTrigger>
            <TooltipContent>{t('settings.demoSeedDisabled')}</TooltipContent>
          </Tooltip>
        </CardContent>
      </Card>

      {/* Logout */}
      <Card>
        <CardContent className="flex items-center justify-between p-6">
          <div>
            <div className="text-sm font-semibold text-slate-900">{t('settings.logout')}</div>
            <div className="text-xs text-slate-500">Sign out of this device.</div>
          </div>
          <Button variant="destructive" onClick={() => void logout()}>
            <LogOut className="h-4 w-4" />
            {t('common.logout')}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

function Row({
  title,
  subtitle,
  control,
}: {
  title: string;
  subtitle?: string;
  control: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <div className="text-sm font-medium text-slate-900">{title}</div>
        {subtitle ? <div className="mt-0.5 max-w-md text-xs text-slate-500">{subtitle}</div> : null}
      </div>
      <div>{control}</div>
    </div>
  );
}

function Toggle({ on, onToggle }: { on: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={onToggle}
      className={cn(
        'relative inline-flex h-6 w-11 items-center rounded-full transition-colors',
        on ? 'bg-[var(--color-primary)]' : 'bg-slate-300',
      )}
    >
      <span
        className={cn(
          'inline-block h-5 w-5 rounded-full bg-white shadow transition-transform',
          on ? 'translate-x-5 rtl:-translate-x-5' : 'translate-x-1 rtl:-translate-x-1',
        )}
      />
    </button>
  );
}
