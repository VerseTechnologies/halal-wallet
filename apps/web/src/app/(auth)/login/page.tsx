'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { Eye, EyeOff } from 'lucide-react';
import { AuthShell } from '@/components/auth/auth-shell';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/components/providers/auth-provider';
import { useToast } from '@/components/ui/toast';
import { login } from '@/lib/api/auth';
import { ApiError } from '@/lib/api/client';

export default function LoginPage() {
  const { t } = useTranslation();
  const router = useRouter();
  const search = useSearchParams();
  const { setSession } = useAuth();
  const toast = useToast();
  const [identifier, setIdentifier] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [showPw, setShowPw] = React.useState(false);
  const [loading, setLoading] = React.useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await login({ identifier, password });
      setSession(res.user, res.profile);
      const next = search.get('next');
      router.push(next ?? (res.profile.onboardingComplete ? '/dashboard' : '/onboarding'));
    } catch (err) {
      toast.add({
        title: t('common.loginFailed'),
        description: err instanceof ApiError ? err.message : undefined,
        intent: 'error',
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      title={t('auth.login')}
      subtitle={t('auth.loginSub')}
      footer={
        <span>
          {t('auth.noAccount')}{' '}
          <Link href="/signup" className="font-medium text-[var(--color-primary-deep)]">
            {t('common.signup')}
          </Link>
        </span>
      }
    >
      <form onSubmit={onSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="identifier">{t('auth.identifier')}</Label>
          <Input
            id="identifier"
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            placeholder="you@example.com / +216 XX XXX XXX"
            required
            autoComplete="username"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="password">{t('auth.password')}</Label>
          <div className="relative">
            <Input
              id="password"
              type={showPw ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete="current-password"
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
        <Button type="submit" size="lg" className="w-full" disabled={loading}>
          {loading ? t('common.loading') : t('common.login')}
        </Button>
      </form>
    </AuthShell>
  );
}
