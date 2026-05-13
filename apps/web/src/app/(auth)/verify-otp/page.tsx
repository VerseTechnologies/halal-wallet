'use client';

import * as React from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { AuthShell } from '@/components/auth/auth-shell';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/components/providers/auth-provider';
import { useToast } from '@/components/ui/toast';
import { requestOtp, verifyOtp } from '@/lib/api/auth';
import { ApiError } from '@/lib/api/client';

const LENGTH = 6;

export default function VerifyOtpPage() {
  const { t } = useTranslation();
  const router = useRouter();
  const search = useSearchParams();
  const phone = search.get('phone') ?? '';
  const { setSession } = useAuth();
  const toast = useToast();

  const [digits, setDigits] = React.useState<string[]>(Array(LENGTH).fill(''));
  const [seconds, setSeconds] = React.useState(60);
  const [loading, setLoading] = React.useState(false);
  const inputs = React.useRef<(HTMLInputElement | null)[]>([]);

  React.useEffect(() => {
    inputs.current[0]?.focus();
  }, []);

  React.useEffect(() => {
    if (seconds <= 0) return;
    const id = window.setInterval(() => setSeconds((s) => s - 1), 1000);
    return () => window.clearInterval(id);
  }, [seconds]);

  function setDigit(idx: number, value: string) {
    const next = digits.slice();
    next[idx] = value.slice(-1);
    setDigits(next);
    if (value && idx < LENGTH - 1) inputs.current[idx + 1]?.focus();
  }

  function onKeyDown(idx: number, e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Backspace' && !digits[idx] && idx > 0) {
      inputs.current[idx - 1]?.focus();
    }
  }

  function onPaste(e: React.ClipboardEvent<HTMLInputElement>) {
    const text = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, LENGTH);
    if (text.length === LENGTH) {
      e.preventDefault();
      const next = text.split('');
      setDigits(next);
      inputs.current[LENGTH - 1]?.focus();
    }
  }

  async function onResend() {
    if (!phone) return;
    try {
      await requestOtp({ phone });
      setSeconds(60);
      toast.add({ title: t('auth.codeResent'), intent: 'success' });
    } catch (err) {
      toast.add({
        title: t('common.error'),
        description: err instanceof ApiError ? err.message : 'Could not resend',
        intent: 'error',
      });
    }
  }

  async function onVerify(e: React.FormEvent) {
    e.preventDefault();
    const code = digits.join('');
    if (code.length !== LENGTH) return;
    setLoading(true);
    try {
      const res = await verifyOtp({ phone, code });
      setSession(res.user, res.profile);
      router.push(res.profile.onboardingComplete ? '/dashboard' : '/onboarding');
    } catch (err) {
      toast.add({
        title: t('auth.invalidOtp'),
        description: err instanceof ApiError ? err.message : undefined,
        intent: 'error',
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell title={t('auth.verifyOtpTitle')} subtitle={t('auth.verifyOtpSub', { phone })}>
      <form onSubmit={onVerify} className="space-y-6">
        <div className="flex justify-center gap-2 chart-ltr" dir="ltr">
          {digits.map((d, i) => (
            <input
              key={i}
              ref={(el) => {
                inputs.current[i] = el;
              }}
              value={d}
              onChange={(e) => setDigit(i, e.target.value.replace(/\D/g, ''))}
              onKeyDown={(e) => onKeyDown(i, e)}
              onPaste={i === 0 ? onPaste : undefined}
              inputMode="numeric"
              maxLength={1}
              className="h-14 w-12 rounded-xl border border-slate-200 bg-white text-center text-xl font-semibold tracking-widest text-slate-900 shadow-sm focus:border-[var(--color-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--color-ring)]"
            />
          ))}
        </div>

        <div className="text-center text-sm text-slate-500">
          {seconds > 0 ? (
            t('auth.resendIn', { seconds })
          ) : (
            <button
              type="button"
              onClick={onResend}
              className="font-medium text-[var(--color-primary-deep)] hover:underline"
            >
              {t('auth.resend')}
            </button>
          )}
        </div>

        <Button size="lg" className="w-full" disabled={loading} type="submit">
          {loading ? t('common.loading') : t('auth.verify')}
        </Button>
      </form>
    </AuthShell>
  );
}
