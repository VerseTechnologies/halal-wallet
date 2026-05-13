'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { Eye, EyeOff } from 'lucide-react';
import { AuthShell } from '@/components/auth/auth-shell';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/components/ui/toast';
import { useAuth } from '@/components/providers/auth-provider';
import { signup } from '@/lib/api/auth';
import { ApiError } from '@/lib/api/client';

function normalizeTunisianPhone(raw: string): string {
  const digits = raw.replace(/[^\d]/g, '');
  if (digits.startsWith('216') && digits.length === 11) return `+${digits}`;
  if (digits.length === 8) return `+216${digits}`;
  return raw.startsWith('+') ? raw.replace(/\s/g, '') : `+${digits}`;
}

export default function SignupPage() {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const { setSession } = useAuth();

  const [fullName, setFullName] = React.useState('');
  const [email, setEmail] = React.useState('');
  const [phone, setPhone] = React.useState('+216 ');
  const [password, setPassword] = React.useState('');
  const [confirm, setConfirm] = React.useState('');
  const [agree, setAgree] = React.useState(false);
  const [showPw, setShowPw] = React.useState(false);
  const [loading, setLoading] = React.useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (password !== confirm) {
      toast.add({ title: t('common.passwordMismatch'), intent: 'error' });
      return;
    }
    if (!agree) {
      toast.add({ title: t('auth.agreeTerms'), intent: 'warning' });
      return;
    }
    setLoading(true);
    try {
      const cleanPhone = normalizeTunisianPhone(phone);
      const res = await signup({ fullName, email, phone: cleanPhone, password, locale: 'en' });
      setSession(res.user, res.profile);
      router.push(`/verify-otp?phone=${encodeURIComponent(cleanPhone)}`);
    } catch (err) {
      toast.add({
        title: t('common.signupFailed'),
        description: err instanceof ApiError ? err.message : undefined,
        intent: 'error',
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      title={t('auth.signup')}
      subtitle={t('auth.signupSub')}
      footer={
        <span>
          {t('auth.haveAccount')}{' '}
          <Link href="/login" className="font-medium text-[var(--color-primary-deep)]">
            {t('common.login')}
          </Link>
        </span>
      }
    >
      <form onSubmit={onSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="fullName">{t('auth.fullName')}</Label>
          <Input
            id="fullName"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            required
            autoComplete="name"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="email">{t('auth.email')}</Label>
          <Input
            id="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoComplete="email"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="phone">{t('auth.phone')}</Label>
          <Input
            id="phone"
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+216 XX XXX XXX"
            required
            autoComplete="tel"
            dir="ltr"
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="password">{t('auth.password')}</Label>
            <div className="relative">
              <Input
                id="password"
                type={showPw ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={8}
                autoComplete="new-password"
                className="pr-10 rtl:pl-10 rtl:pr-3.5"
              />
              <button
                type="button"
                onClick={() => setShowPw((v) => !v)}
                className="absolute end-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-slate-400 hover:text-slate-700"
                aria-label={showPw ? t('auth.hidePassword') : t('auth.showPassword')}
              >
                {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="confirm">{t('auth.confirmPassword')}</Label>
            <Input
              id="confirm"
              type={showPw ? 'text' : 'password'}
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              required
              minLength={8}
            />
          </div>
        </div>
        <label className="flex items-start gap-2 text-sm text-slate-700">
          <input
            type="checkbox"
            checked={agree}
            onChange={(e) => setAgree(e.target.checked)}
            className="mt-1 h-4 w-4 rounded border-slate-300 text-[var(--color-primary)] focus:ring-[var(--color-ring)]"
          />
          <span>{t('auth.agreeTerms')}</span>
        </label>
        <Button type="submit" size="lg" className="w-full" disabled={loading}>
          {loading ? t('common.loading') : t('common.signup')}
        </Button>
      </form>
    </AuthShell>
  );
}
