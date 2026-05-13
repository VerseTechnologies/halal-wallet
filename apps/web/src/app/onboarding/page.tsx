'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { Check, ChevronLeft, ChevronRight } from 'lucide-react';
import { AuthShell } from '@/components/auth/auth-shell';
import { useAuth } from '@/components/providers/auth-provider';
import { useLocale } from '@/components/providers/locale-provider';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';
import { updateProfile } from '@/lib/api/profile';
import { ApiError } from '@/lib/api/client';
import { cn } from '@/lib/utils';

type IncomeRange = 'lt_1000' | '1000_2000' | '2000_4000' | 'gt_4000' | 'unspecified';
type Employment = 'salaried' | 'freelance' | 'both' | 'unspecified';
type Age = '18_24' | '25_32' | '33_40' | '40_plus' | 'unspecified';
type Strictness = 'strict' | 'balanced' | 'track_only';

const TOTAL = 4;

export default function OnboardingPage() {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const { profile, refresh } = useAuth();
  const { locale, setLocale } = useLocale();

  const [step, setStep] = React.useState(1);
  const [income, setIncome] = React.useState<IncomeRange>('unspecified');
  const [employment, setEmployment] = React.useState<Employment>('unspecified');
  const [age, setAge] = React.useState<Age>('unspecified');
  const [goals, setGoals] = React.useState<string[]>([]);
  const [strictness, setStrictness] = React.useState<Strictness>('balanced');
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    if (profile?.onboardingComplete) router.replace('/dashboard');
  }, [profile, router]);

  function toggleGoal(g: string) {
    setGoals((cur) => (cur.includes(g) ? cur.filter((x) => x !== g) : [...cur, g]));
  }

  async function finish() {
    setSaving(true);
    try {
      await updateProfile({
        locale,
        monthlyIncomeRange: income,
        employmentType: employment,
        ageRange: age,
        goals,
        classificationStrictness: strictness,
        onboardingComplete: true,
      });
      await refresh();
      router.push('/dashboard');
    } catch (err) {
      toast.add({
        title: t('common.couldNotSave'),
        description: err instanceof ApiError ? err.message : undefined,
        intent: 'error',
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <AuthShell title={t(`onboarding.step${step}Title`)} subtitle={t(`onboarding.step${step}Sub`)}>
      <div className="mb-6 space-y-2">
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span>{t('onboarding.step', { n: step, total: TOTAL })}</span>
          <span>{Math.round((step / TOTAL) * 100)}%</span>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
          <div
            className="h-full bg-[var(--color-primary)] transition-all"
            style={{ width: `${(step / TOTAL) * 100}%` }}
          />
        </div>
      </div>

      {step === 1 ? (
        <div className="grid gap-3 sm:grid-cols-3">
          {(['en', 'fr', 'ar'] as const).map((l) => (
            <button
              key={l}
              type="button"
              aria-pressed={locale === l}
              onClick={() => void setLocale(l)}
              className={cn(
                'rounded-2xl border p-5 text-center transition-all',
                locale === l
                  ? 'border-[var(--color-primary)] bg-[var(--color-primary-soft)] text-[var(--color-primary-deep)] shadow-sm'
                  : 'border-slate-200 bg-white hover:border-slate-300',
              )}
            >
              <div className="text-lg font-semibold">
                {l === 'en' ? 'English' : l === 'fr' ? 'Français' : 'العربية'}
              </div>
              <div className="mt-1 text-xs text-slate-500">{l.toUpperCase()}</div>
            </button>
          ))}
        </div>
      ) : null}

      {step === 2 ? (
        <div className="space-y-5">
          <RadioGroup
            label={t('onboarding.income')}
            value={income}
            onChange={setIncome as (v: string) => void}
            options={[
              { v: 'lt_1000', label: '< 1 000 DT' },
              { v: '1000_2000', label: '1 000 – 2 000 DT' },
              { v: '2000_4000', label: '2 000 – 4 000 DT' },
              { v: 'gt_4000', label: '> 4 000 DT' },
            ]}
          />
          <RadioGroup
            label={t('onboarding.employment')}
            value={employment}
            onChange={setEmployment as (v: string) => void}
            options={[
              { v: 'salaried', label: t('onboarding.employmentOptions.salaried') },
              { v: 'freelance', label: t('onboarding.employmentOptions.freelance') },
              { v: 'both', label: t('onboarding.employmentOptions.both') },
            ]}
          />
          <RadioGroup
            label={t('onboarding.age')}
            value={age}
            onChange={setAge as (v: string) => void}
            options={[
              { v: '18_24', label: t('onboarding.ageOptions.18_24') },
              { v: '25_32', label: t('onboarding.ageOptions.25_32') },
              { v: '33_40', label: t('onboarding.ageOptions.33_40') },
              { v: '40_plus', label: t('onboarding.ageOptions.40_plus') },
            ]}
          />
        </div>
      ) : null}

      {step === 3 ? (
        <div className="flex flex-wrap gap-2">
          {(
            [
              'apartment',
              'wedding',
              'hajj_umrah',
              'emergency',
              'zakat',
              'stopOverspending',
            ] as const
          ).map((g) => {
            const active = goals.includes(g);
            return (
              <button
                key={g}
                type="button"
                onClick={() => toggleGoal(g)}
                className={cn(
                  'rounded-full border px-3.5 py-2 text-sm transition-all',
                  active
                    ? 'border-[var(--color-primary)] bg-[var(--color-primary-soft)] text-[var(--color-primary-deep)]'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300',
                )}
              >
                {active ? <Check className="me-1 inline h-3.5 w-3.5" /> : null}
                {t(`onboarding.goalOptions.${g}`)}
              </button>
            );
          })}
        </div>
      ) : null}

      {step === 4 ? (
        <div className="grid gap-3">
          {(['strict', 'balanced', 'track_only'] as const).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setStrictness(k)}
              className={cn(
                'rounded-2xl border p-4 text-left transition-all rtl:text-right',
                strictness === k
                  ? 'border-[var(--color-primary)] bg-[var(--color-primary-soft)] shadow-sm'
                  : 'border-slate-200 bg-white hover:border-slate-300',
              )}
            >
              <div className="font-semibold text-slate-900">
                {k === 'strict'
                  ? t('onboarding.strict')
                  : k === 'balanced'
                    ? t('onboarding.balanced')
                    : t('onboarding.trackOnly')}
              </div>
              <div className="text-sm text-slate-500">
                {k === 'strict'
                  ? t('onboarding.strictDesc')
                  : k === 'balanced'
                    ? t('onboarding.balancedDesc')
                    : t('onboarding.trackOnlyDesc')}
              </div>
            </button>
          ))}
        </div>
      ) : null}

      <div className="mt-8 flex items-center justify-between gap-3">
        <Button
          type="button"
          variant="ghost"
          disabled={step === 1}
          onClick={() => setStep((s) => Math.max(1, s - 1))}
        >
          <ChevronLeft className="h-4 w-4 rtl:rotate-180" />
          {t('common.back')}
        </Button>
        <div className="flex items-center gap-2">
          {step > 1 && step < 4 ? (
            <Button
              type="button"
              variant="ghost"
              onClick={() => setStep((s) => Math.min(TOTAL, s + 1))}
            >
              {t('common.skip')}
            </Button>
          ) : null}
          {step < TOTAL ? (
            <Button onClick={() => setStep((s) => Math.min(TOTAL, s + 1))}>
              {t('common.next')}
              <ChevronRight className="h-4 w-4 rtl:rotate-180" />
            </Button>
          ) : (
            <Button onClick={finish} disabled={saving}>
              {saving ? t('common.loading') : t('onboarding.finish')}
            </Button>
          )}
        </div>
      </div>
    </AuthShell>
  );
}

function RadioGroup({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { v: string; label: string }[];
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="space-y-2">
      <div className="text-sm font-medium text-slate-700">{label}</div>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <button
            key={o.v}
            type="button"
            onClick={() => onChange(o.v)}
            className={cn(
              'rounded-full border px-3.5 py-2 text-sm transition-colors',
              value === o.v
                ? 'border-[var(--color-primary)] bg-[var(--color-primary-soft)] text-[var(--color-primary-deep)]'
                : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300',
            )}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}
